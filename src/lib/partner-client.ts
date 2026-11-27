'use client'

export async function partnerApiFetch<T = unknown>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',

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
