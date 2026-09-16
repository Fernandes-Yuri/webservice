import { NextResponse } from 'next/server'
import { getErrorMessage } from '@/lib/api-utils'
import { verifyAdminSessionToken } from '@/lib/adminAuth'

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get('authorization')
    const { token } = await request.json().catch(() => ({ token: null }))

    // Aceita token pelo cabeçalho de Autorização ou pelo corpo da requisição
    const tokenToVerify = authHeader || (token ? `Bearer ${token}` : null)
    const verification = verifyAdminSessionToken(tokenToVerify)

    if (verification.valid) {
      return NextResponse.json({
        isSuperAdmin: true,
        email: verification.email,
        role: verification.role || 'admin'
      })
    }

    return NextResponse.json({ isSuperAdmin: false }, { status: 401 })
  } catch {
    return NextResponse.json({ isSuperAdmin: false }, { status: 401 })
  }
}

export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get('authorization')
    const verification = verifyAdminSessionToken(authHeader)

    if (verification.valid) {
      return NextResponse.json({
        isSuperAdmin: true,
        email: verification.email,
        role: verification.role || 'admin'
      })
    }

    return NextResponse.json({ isSuperAdmin: false }, { status: 401 })
  } catch {
    return NextResponse.json({ isSuperAdmin: false }, { status: 401 })
  }
}
