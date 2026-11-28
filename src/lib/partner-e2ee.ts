'use client'

/**
 * WebCrypto E2EE (Zero-Knowledge no servidor) para documentos pré-consulta.
 * A chave privada ECDH P-256 é gerada no navegador e persistida como CryptoKey
 * no IndexedDB. Ela não é exportável depois da migração e nunca sai do browser.
 */

const SESSION_KEY_STORAGE = 'braga_partner_e2ee_jwk_v1'
const DEVICE_KEY_DB = 'braga-partner-secure-keys'
const DEVICE_KEY_STORE = 'keys'
const DEVICE_KEY_ID = 'document-device-key-v1'

interface StoredDeviceKey {
  privateKey: CryptoKey
  publicKey: CryptoKey
  publicKeySpkiBase64: string
  fingerprintShort: string
}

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

function openDeviceKeyDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DEVICE_KEY_DB, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(DEVICE_KEY_STORE)) db.createObjectStore(DEVICE_KEY_STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('Falha ao abrir armazenamento seguro.'))
  })
}

async function readDeviceKey(): Promise<StoredDeviceKey | null> {
  const db = await openDeviceKeyDb()
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(DEVICE_KEY_STORE, 'readonly').objectStore(DEVICE_KEY_STORE).get(DEVICE_KEY_ID)
      request.onsuccess = () => resolve((request.result as StoredDeviceKey | undefined) || null)
      request.onerror = () => reject(request.error || new Error('Falha ao ler chave deste navegador.'))
    })
  } finally {
    db.close()
  }
}

async function writeDeviceKey(value: StoredDeviceKey): Promise<void> {
  const db = await openDeviceKeyDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(DEVICE_KEY_STORE, 'readwrite')
      tx.objectStore(DEVICE_KEY_STORE).put(value, DEVICE_KEY_ID)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error || new Error('Falha ao proteger chave neste navegador.'))
      tx.onabort = () => reject(tx.error || new Error('Gravação da chave foi cancelada.'))
    })
  } finally {
    db.close()
  }
}

async function migrateSessionKey(): Promise<StoredDeviceKey | null> {
  const stored = sessionStorage.getItem(SESSION_KEY_STORAGE)
  if (!stored) return null
  try {
    const parsed = JSON.parse(stored) as {
      privateJwk: JsonWebKey
      publicJwk: JsonWebKey
      publicKeySpkiBase64: string
      fingerprintShort: string
    }
    const value: StoredDeviceKey = {
      privateKey: await crypto.subtle.importKey(
        'jwk', parsed.privateJwk, { name: 'ECDH', namedCurve: 'P-256' }, false,
        ['deriveKey', 'deriveBits'],
      ),
      publicKey: await crypto.subtle.importKey(
        'jwk', parsed.publicJwk, { name: 'ECDH', namedCurve: 'P-256' }, true, [],
      ),
      publicKeySpkiBase64: parsed.publicKeySpkiBase64,
      fingerprintShort: parsed.fingerprintShort,
    }
    await writeDeviceKey(value)
    sessionStorage.removeItem(SESSION_KEY_STORAGE)
    return value
  } catch {
    sessionStorage.removeItem(SESSION_KEY_STORAGE)
    return null
  }
}

export async function getOrCreateSessionE2eeKey(): Promise<{
  keyPair: CryptoKeyPair
  publicKeySpkiBase64: string
  fingerprintShort: string
}> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('WebCrypto indisponível neste navegador.')
  }

  if (!window.indexedDB) throw new Error('O armazenamento seguro não está disponível neste navegador.')
  const stored = (await readDeviceKey()) || (await migrateSessionKey())
  if (stored) return {
    keyPair: { privateKey: stored.privateKey, publicKey: stored.publicKey },
    publicKeySpkiBase64: stored.publicKeySpkiBase64,
    fingerprintShort: stored.fingerprintShort,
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
  const privateKey = await crypto.subtle.importKey(
    'jwk', privateJwk, { name: 'ECDH', namedCurve: 'P-256' }, false,
    ['deriveKey', 'deriveBits'],
  )
  const storedKey: StoredDeviceKey = {
    privateKey,
    publicKey: keyPair.publicKey,
    publicKeySpkiBase64,
    fingerprintShort,
  }
  await writeDeviceKey(storedKey)
  return { keyPair: { privateKey, publicKey: keyPair.publicKey }, publicKeySpkiBase64, fingerprintShort }
}

export async function getExistingDeviceE2eeKey(): Promise<{
  keyPair: CryptoKeyPair
  publicKeySpkiBase64: string
  fingerprintShort: string
} | null> {
  if (typeof window === 'undefined' || !window.crypto?.subtle || !window.indexedDB) return null
  const stored = (await readDeviceKey()) || (await migrateSessionKey())
  if (!stored) return null
  return {
    keyPair: { privateKey: stored.privateKey, publicKey: stored.publicKey },
    publicKeySpkiBase64: stored.publicKeySpkiBase64,
    fingerprintShort: stored.fingerprintShort,
  }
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
