/**
 * GET  /api/parceiro/storage/docs/[patientId]
 * POST /api/parceiro/storage/docs/[patientId]
 *
 * GET  — garante a pasta `paciente-<patientId>` no Drive, lista os arquivos
 *        (somente metadados) e devolve o envelope cifrado do manifesto
 *        (`manifest.enc.json`) em base64; `null` quando ainda não existe.
 * POST — sobe um envelope cifrado `.braga.enc` já produzido no navegador.
 *        O servidor nunca decifra nada: só transporta ciphertext.
 *
 * Para o manifesto o cliente envia `docId: "manifest"` e
 * `fileName: "manifest.enc.json"` (nome fixo reservado); o upload usa esse
 * nome exato. Para documentos, o nome no Drive é sempre `<docId>.braga.enc`.
 */

import { NextResponse } from 'next/server'
import {
  isValidResourceId,
  requirePartnerSession,
} from '@/lib/partner-gateway'
import { openStorage, storageErrorResponse } from '@/lib/partner-storage'
import {
  MANIFEST_FILE_NAME,
  docStorageFileName,
} from '@/lib/partner-storage-provider'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** ~28 MiB de base64 (≈21 MiB de envelope). Envelopes maiores não são aceitos. */
const MAX_ENVELOPE_BASE64_CHARS = 28 * 1024 * 1024
/** Manifesto é JSON pequeno; recusa arquivos absurdos antes de baixar. */
const MAX_MANIFEST_BYTES = 8 * 1024 * 1024
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/

interface RouteContext {
  params: Promise<{ patientId: string }>
}

function invalidIdResponse(detail: string): NextResponse {
  return NextResponse.json(
    { detail },
    { status: 422, headers: { 'Cache-Control': 'no-store' } },
  )
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const session = await requirePartnerSession(request)
    const { patientId } = await context.params
    if (!isValidResourceId(patientId)) {
      return invalidIdResponse('Identificador de paciente inválido.')
    }

    const { provider } = await openStorage(session)
    const folder = await provider.ensurePatientFolder(patientId)
    const files = await provider.listPatientDocs(folder.folderId)

    let manifestEnvelopeB64: string | null = null
    const manifestFile = files.find((file) => file.name === MANIFEST_FILE_NAME)
    if (manifestFile) {
      if (manifestFile.sizeBytes > MAX_MANIFEST_BYTES) {
        return NextResponse.json(
          { detail: 'Manifesto cifrado do paciente excede o tamanho permitido.' },
          { status: 502, headers: { 'Cache-Control': 'no-store' } },
        )
      }
      const manifestBytes = await provider.downloadEncryptedDoc(manifestFile.fileId)
      if (manifestBytes.byteLength > MAX_MANIFEST_BYTES) {
        return NextResponse.json(
          { detail: 'Manifesto cifrado do paciente excede o tamanho permitido.' },
          { status: 502, headers: { 'Cache-Control': 'no-store' } },
        )
      }
      manifestEnvelopeB64 = Buffer.from(manifestBytes).toString('base64')
    }

    return NextResponse.json(
      {
        folderId: folder.folderId,
        files: files.map((file) => ({
          fileId: file.fileId,
          name: file.name,
          sizeBytes: file.sizeBytes,
          modifiedAt: file.modifiedAt,
        })),
        manifestEnvelopeB64,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (err) {
    return storageErrorResponse(err)
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const session = await requirePartnerSession(request)
    const { patientId } = await context.params
    if (!isValidResourceId(patientId)) {
      return invalidIdResponse('Identificador de paciente inválido.')
    }

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return invalidIdResponse('Corpo JSON inválido.')
    }
    const record = body as Record<string, unknown>

    const docId = typeof record.docId === 'string' ? record.docId : ''
    if (!isValidResourceId(docId)) {
      return invalidIdResponse('Identificador de documento inválido.')
    }

    const fileName = record.fileName
    if (fileName !== undefined && (typeof fileName !== 'string' || fileName.length > 200)) {
      return invalidIdResponse('Nome de arquivo inválido.')
    }

    const envelopeB64 = typeof record.envelopeB64 === 'string' ? record.envelopeB64 : ''
    if (!envelopeB64) {
      return invalidIdResponse('Envelope cifrado ausente.')
    }
    if (envelopeB64.length > MAX_ENVELOPE_BASE64_CHARS) {
      return NextResponse.json(
        { detail: 'Envelope cifrado excede o tamanho máximo permitido (28 MiB).' },
        { status: 413, headers: { 'Cache-Control': 'no-store' } },
      )
    }
    if (envelopeB64.length % 4 !== 0 || !BASE64_PATTERN.test(envelopeB64)) {
      return invalidIdResponse('Envelope cifrado não está em base64 válido.')
    }

    const envelopeBytes = Buffer.from(envelopeB64, 'base64')
    if (envelopeBytes.byteLength === 0) {
      return invalidIdResponse('Envelope cifrado vazio.')
    }

    // Nome no Drive: fixo para documentos; literal reservado ao manifesto,
    // aceito apenas com o docId reservado `manifest` (evita sobrescrever o
    // manifesto com um documento comum).
    const isManifestUpload = docId === 'manifest' && fileName === MANIFEST_FILE_NAME
    const storageName = isManifestUpload ? MANIFEST_FILE_NAME : docStorageFileName(docId)

    const { provider } = await openStorage(session)
    const folder = await provider.ensurePatientFolder(patientId)
    const bytes = new Uint8Array(envelopeBytes)

    // Upsert por nome: o mesmo documento/manifesto regravado atualiza o
    // arquivo existente em vez de criar duplicatas no Drive.
    const existing = (await provider.listPatientDocs(folder.folderId)).find(
      (file) => file.name === storageName,
    )
    let fileId: string
    let uploadedName: string
    if (existing) {
      await provider.replaceEncryptedDoc(existing.fileId, bytes)
      fileId = existing.fileId
      uploadedName = existing.name
    } else {
      const uploaded = await provider.uploadEncryptedDoc(
        folder.folderId,
        storageName,
        bytes,
      )
      fileId = uploaded.fileId
      uploadedName = uploaded.name
    }

    return NextResponse.json(
      { fileId, name: uploadedName },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (err) {
    return storageErrorResponse(err)
  }
}
