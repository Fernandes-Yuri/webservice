'use client'

export async function partnerApiFetch<T = unknown>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const token =
    typeof window !== 'undefined'
      ? sessionStorage.getItem('braga_admin_token')
      : null

  if (!token) {
    throw new Error('Sessão administrativa expirada. Faça login novamente.')
  }

  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
  })

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const detail =
      data && typeof data === 'object' && 'detail' in data && typeof data.detail === 'string'
        ? data.detail
        : `Erro ${res.status}`
    throw new Error(detail)
  }
  return data as T
}
