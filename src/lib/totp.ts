import crypto from 'crypto'

const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

/**
 * Decodifica uma string Base32 em um Buffer.
 */
function base32Decode(base32: string): Buffer {
  const cleaned = base32.replace(/[\s=-]/g, '').toUpperCase()
  let bits = 0
  let value = 0
  const output: number[] = []

  for (let i = 0; i < cleaned.length; i++) {
    const val = BASE32_CHARS.indexOf(cleaned[i])
    if (val === -1) continue
    value = (value << 5) | val
    bits += 5
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }

  return Buffer.from(output)
}

/**
 * Gera uma chave secreta Base32 segura de 32 caracteres para o Google Authenticator.
 */
export function generateBase32Secret(length = 32): string {
  const randomBytes = crypto.randomBytes(length)
  let result = ''
  for (let i = 0; i < length; i++) {
    result += BASE32_CHARS[randomBytes[i] % 32]
  }
  return result
}

/**
 * Calcula o código TOTP de 6 dígitos para uma chave e timestamp (RFC 6238 / HMAC-SHA1).
 */
export function generateTOTP(secret: string, timeStepSec = 30, epochSec = Math.floor(Date.now() / 1000)): string {
  const key = base32Decode(secret)
  const counter = Math.floor(epochSec / timeStepSec)
  
  const buffer = Buffer.alloc(8)
  buffer.writeBigInt64BE(BigInt(counter), 0)

  const hmac = crypto.createHmac('sha1', key)
  hmac.update(buffer)
  const digest = hmac.digest()

  const offset = digest[digest.length - 1] & 0xf
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff)

  const otp = binary % 1000000
  return otp.toString().padStart(6, '0')
}

/**
 * Valida se o código de 6 dígitos fornecido confere com o segredo (com tolerância de +/- 1 janela de 30s).
 */
export function verifyTOTP(token: string, secret: string, window = 1): boolean {
  if (!token || token.length !== 6) return false
  const nowSec = Math.floor(Date.now() / 1000)

  for (let errorWindow = -window; errorWindow <= window; errorWindow++) {
    const calculated = generateTOTP(secret, 30, nowSec + errorWindow * 30)
    if (calculated === token) {
      return true
    }
  }
  return false
}

/**
 * Retorna o URI padrão para adicionar no Google Authenticator.
 */
export function getTOTPUri(email: string, secret: string, issuer = 'BragaSaude'): string {
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(email)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`
}
