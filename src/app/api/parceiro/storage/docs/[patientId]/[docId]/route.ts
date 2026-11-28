/**
 * GET    /api/parceiro/storage/docs/[patientId]/[docId]
 * DELETE /api/parceiro/storage/docs/[patientId]/[docId]
 *
 * GET    — devolve o envelope cifrado `.braga.enc` cru (octet-stream, no-store)
 *          para o navegador decifrar localmente. O servidor nunca decifra.
 * DELETE — remove o envelope do Drive. 404 quando o documento não existe.
 *
 * Nada aqui toca plaintext, KEK ou DEK.
 */

import { NextResponse } from 'next/server'
import {
  isValidResourceId,
  requirePartnerSession,
} from '@/lib/partner-gateway'
import { openStorage, storageErrorResponse } from '@/lib/partner-storage'
import { docStorageFileName } from '@/lib/partner-storage-provider'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

interface RouteContext {
  params: Promise<{ patientId: string; docId: string }>
}

function notFoundResponse(detail = 'Documento não encontrado no armazenamento.'): NextResponse {
  return NextResponse.json(
    { detail },
    { status: 404, headers: { 'Cache-Control': 'no-store' } },
  )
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
    const { patientId, docId } = await context.params
    if (!isValidResourceId(patientId)) {
      return invalidIdResponse('Identificador de paciente inválido.')
    }
    if (!isValidResourceId(docId)) {
      return invalidIdResponse('Identificador de documento inválido.')
    }

    const { provider } = await openStorage(session)
    const folder = await provider.ensurePatientFolder(patientId)
    const storageName = docStorageFileName(docId)
    const files = await provider.listPatientDocs(folder.folderId)
    const target = files.find((file) => file.name === storageName)
    if (!target) return notFoundResponse()

    const envelope = await provider.downloadEncryptedDoc(target.fileId)

    return new NextResponse(new Uint8Array(envelope), {
      status: 200,
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
        'Content-Disposition': `attachment; filename="${storageName}"`,
      },
    })
  } catch (err) {
    return storageErrorResponse(err)
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const session = await requirePartnerSession(request)
    const { patientId, docId } = await context.params
    if (!isValidResourceId(patientId)) {
      return invalidIdResponse('Identificador de paciente inválido.')
    }
    if (!isValidResourceId(docId)) {
      return invalidIdResponse('Identificador de documento inválido.')
    }

    const { provider } = await openStorage(session)
    const folder = await provider.ensurePatientFolder(patientId)
    const storageName = docStorageFileName(docId)
    const files = await provider.listPatientDocs(folder.folderId)
    const target = files.find((file) => file.name === storageName)
    if (!target) return notFoundResponse()

    await provider.deleteEncryptedDoc(target.fileId)

    return NextResponse.json(
      { ok: true, fileId: target.fileId },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (err) {
    return storageErrorResponse(err)
  }
}
