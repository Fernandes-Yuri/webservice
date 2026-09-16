export function getErrorMessage(error: unknown): string {
  if (process.env.NODE_ENV === 'production') {
    console.error('[API Error]', error)
    return 'Ocorreu um erro interno no servidor. Tente novamente mais tarde.'
  }
  if (error instanceof Error) return error.message
  return String(error)
}