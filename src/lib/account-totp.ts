import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import { generateBase32Secret, verifyTOTP } from '@/lib/totp'

/**
 * D-WS4 — 2FA por conta.
 *
 * Modelagem:
 *  - TOTP mestre (env ADMIN_TOTP_SECRET): autoriza o CADASTRO de um admin
 *    novo (api/auth/register). Inalterado pelo D-WS4.
 *  - TOTP da conta (admin_users.totp_secret): pertence a cada admin; fica
 *    ativo so apos confirmar um codigo (totp_enabled). A partir dai o
 *    login exige dois passos (senha -> TOTP da conta).
 *  - Codigo de recuperacao: alternativo de uso unico para nao ficar
 *    trancado caso perca o aparelho com o autenticador.
 */

const RECOVERY_COUNT = 8
// Sem caracteres ambiguos (sem I, O, 0, 1) para digitacao a mao.
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** Segredo Base32 de 32 chars do proprio admin (Google Authenticator). */
export function generateAccountSecret(): string {
  return generateBase32Secret(32)
}

/** Codigos no formato XXXX-XXXX-XXXX (8 unidades). */
export function generateRecoveryCodes(count = RECOVERY_COUNT): string[] {
  const out: string[] = []
  for (let i = 0; i < count; i++) {
    const part = (): string => {
      const bytes = crypto.randomBytes(4)
      let s = ''
      for (let j = 0; j < 4; j++) {
        s += RECOVERY_ALPHABET[bytes[j] % RECOVERY_ALPHABET.length]
      }
      return s
    }
    out.push(`${part()}-${part()}-${part()}`)
  }
  return out
}

/** Guarda apenas hashes (bcrypt) — nunca o codigo em texto. */
export async function hashRecoveryCodes(codes: string[]): Promise<string[]> {
  return Promise.all(codes.map((c) => bcrypt.hash(c, 10)))
}

/**
 * Indice do codigo que bater, ou -1. Comparacao bcrypt por codigo.
 * Uso unico: quem chama deve remover o indice do array no DB.
 */
export async function findRecoveryCodeIndex(code: string, hashes: string[]): Promise<number> {
  const normalized = code.trim().toUpperCase()
  for (let i = 0; i < hashes.length; i++) {
    const ok = await bcrypt.compare(normalized, hashes[i])
    if (ok) return i
  }
  return -1
}

/** Validacao de formato (feedback rapido; a verdade e o bcrypt no DB). */
export function looksLikeRecoveryCode(code: string): boolean {
  return /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code.trim().toUpperCase())
}

export { verifyTOTP }
