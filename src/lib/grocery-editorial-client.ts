export class EditorialRequestError extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}
export async function editorialRequest<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const session = sessionStorage.getItem('braga_admin_token')
  const response = await fetch(path, {
    method, cache: 'no-store', headers: { Authorization: session ? `Bearer ${session}` : '',
      ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const result = await response.json()
  if (!response.ok || !result.success) throw new EditorialRequestError(result.message || 'Não foi possível concluir a operação.', response.status)
  return result.data as T
}
