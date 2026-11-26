'use client'

/**
 * WebCrypto E2EE (Zero-Knowledge no servidor) para documentos pré-consulta.
 * A chave privada ECDH P-256 é gerada no navegador e mantida exclusivamente
 * em sessionStorage durante a sessão ativa do operador.
 */

const SESSION_KEY_STORAGE = 'braga_partner_e2ee_jwk_v1'

export interface EphemeralE2eeKeyState {
  publicKeySpkiBase64: string
  fingerprintShort: string
}

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

function base64ToUint8Array(b64: string): Uint8Array {
  const clean = b64.replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '')
  const binary = atob(clean)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i)
  }
  return out
}

export async function getOrCreateSessionE2eeKey(): Promise<{
  keyPair: CryptoKeyPair
  publicKeySpkiBase64: string
  fingerprintShort: string
}> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('WebCrypto indisponível neste navegador.')
  }

  const stored = sessionStorage.getItem(SESSION_KEY_STORAGE)
  if (stored) {
    try {
      const parsed = JSON.parse(stored) as {
        privateJwk: JsonWebKey
        publicJwk: JsonWebKey
        publicKeySpkiBase64: string
        fingerprintShort: string
      }
      const privateKey = await crypto.subtle.importKey(
        'jwk',
        parsed.privateJwk,
        { name: 'ECDH', namedCurve: 'P-256' },
        true,
        ['deriveKey', 'deriveBits'],
      )
      const publicKey = await crypto.subtle.importKey(
        'jwk',
        parsed.publicJwk,
        { name: 'ECDH', namedCurve: 'P-256' },
        true,
        [],
      )
      return {
        keyPair: { privateKey, publicKey },
        publicKeySpkiBase64: parsed.publicKeySpkiBase64,
        fingerprintShort: parsed.fingerprintShort,
      }
    } catch {
      sessionStorage.removeItem(SESSION_KEY_STORAGE)
    }
  }

  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey', 'deriveBits'],
  )
  const spki = await crypto.subtle.exportKey('spki', keyPair.publicKey)
  const publicKeySpkiBase64 = arrayBufferToBase64(spki)
  const digest = await crypto.subtle.digest('SHA-256', spki)
  const fingerprintShort = Array.from(new Uint8Array(digest))
    .slice(0, 6)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')

  const privateJwk = await crypto.subtle.exportKey('jwk', keyPair.privateKey)
  const publicJwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey)

  sessionStorage.setItem(
    SESSION_KEY_STORAGE,
    JSON.stringify({ privateJwk, publicJwk, publicKeySpkiBase64, fingerprintShort }),
  )

  return { keyPair, publicKeySpkiBase64, fingerprintShort }
}

export async function decryptRelayPayload(params: {
  privateKey: CryptoKey
  senderPublicKeyB64: string
  wrappedDekJson: string
  ciphertextBytes: ArrayBuffer
}): Promise<ArrayBuffer> {
  const senderSpki = base64ToUint8Array(params.senderPublicKeyB64)
  const senderKey = await crypto.subtle.importKey(
    'spki',
    senderSpki.buffer as ArrayBuffer,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  )

  const sharedBits = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: senderKey },
    params.privateKey,
    256,
  )

  const wrapped = JSON.parse(params.wrappedDekJson) as {
    iv?: string
    ciphertext?: string
    dekIv?: string
    salt?: string
    fileIv?: string
  }

  const kek = await crypto.subtle.importKey(
    'raw',
    sharedBits,
    { name: 'AES-GCM' },
    false,
    ['decrypt'],
  )

  if (!wrapped.iv || !wrapped.ciphertext) {
    throw new Error('Envelope E2EE sem iv/ciphertext compatível.')
  }

  const rawDek = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToUint8Array(wrapped.iv) as BufferSource },
    kek,
    base64ToUint8Array(wrapped.ciphertext) as BufferSource,
  )

  const dek = await crypto.subtle.importKey(
    'raw',
    rawDek,
    { name: 'AES-GCM' },
    false,
    ['decrypt'],
  )

  const fileIvB64 = wrapped.fileIv || wrapped.dekIv
  if (!fileIvB64) {
    // Caso o ciphertext inclua o IV de 12 bytes no prefixo
    const allBytes = new Uint8Array(params.ciphertextBytes)
    const iv = allBytes.slice(0, 12)
    const body = allBytes.slice(12)
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv }, dek, body)
  }

  return crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToUint8Array(fileIvB64) as BufferSource },
    dek,
    params.ciphertextBytes,
  )
}
