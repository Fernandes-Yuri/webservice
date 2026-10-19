import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Metadado público de deploy, fornecido pelo Render em runtime:
// https://render.com/docs/environment-variables#render_git_commit
export function GET() {
  const value = process.env.RENDER_GIT_COMMIT ?? ''
  const revision = /^[a-f0-9]{40}$/i.test(value) ? value : null
  return NextResponse.json(
    { revision },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
