import crypto from 'crypto'
import { cookies } from 'next/headers'
import { nativeChallenge } from '@/lib/gateway'

export type ChallengePurpose = 'login' | 'register' | 'reset'
export const CHALLENGE_COOKIE = 'braga_challenge_binding'

export async function challengeBinding(): Promise<string | null> {
  const value = (await cookies()).get(CHALLENGE_COOKIE)?.value
  if (!value || !/^[a-f0-9]{64}$/.test(value)) return null
  return crypto.createHash('sha256').update(value).digest('hex')
}

export async function verifyNativeChallenge(value: unknown, purpose: ChallengePurpose): Promise<boolean> {
  if (!value || typeof value !== 'object') return false
  const { id, answer } = value as { id?: unknown; answer?: unknown }
  if (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id) || typeof answer !== 'number' || !Number.isInteger(answer) || answer < 0 || answer > 260) return false
  const binding = await challengeBinding()
  if (!binding) return false
  try {
    return (await nativeChallenge('verify', { id, binding, purpose, answer })).success === true
  } catch {
    return false
  }
}

export const challengeFailure = { success: false, message: 'Verificação antirrobô inválida ou expirada. Resolva um novo desafio.' }
