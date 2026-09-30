import crypto from 'crypto'
import sharp from 'sharp'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { nativeChallenge } from '@/lib/gateway'
import { CHALLENGE_COOKIE } from '@/lib/native-antibot'
import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  if (!checkRateLimit(`challenge:${getClientIp(request)}`, 15, 60000).allowed) {
    return NextResponse.json({ message: 'Aguarde para gerar outro desafio.' }, { status: 429 })
  }
  const body = await request.json().catch(() => null)
  if (!['login', 'register', 'reset'].includes(body?.purpose)) {
    return NextResponse.json({ message: 'Operação inválida.' }, { status: 400 })
  }
  try {
    const jar = await cookies()
    const current = jar.get(CHALLENGE_COOKIE)?.value
    const cookie = current && /^[a-f0-9]{64}$/.test(current) ? current : crypto.randomBytes(32).toString('hex')
    const binding = crypto.createHash('sha256').update(cookie).digest('hex')
    const id = crypto.randomBytes(16).toString('hex')
    // Faixa 70–239: o fim do slider (260) e o inicio (0) nunca sao resposta
    // valida — com a tolerancia de 92% o erro minimo nas extremidades e 21px.
    const answer = crypto.randomInt(70, 240)
    const y = crypto.randomInt(30, 100)
    // Somente pixels saem do servidor; o destino não é enviado em JSON/SVG.
    const circles = Array.from({ length: 70 }, () => `<circle cx="${crypto.randomInt(320)}" cy="${crypto.randomInt(160)}" r="${crypto.randomInt(8, 40)}" fill="hsl(${crypto.randomInt(360)},45%,55%)" opacity=".65"/>`).join('')
    const base = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160"><rect width="320" height="160" fill="#d9eee7"/>${circles}</svg>`)).png().toBuffer()
    const piece = await sharp(base).extract({ left: answer, top: y, width: 40, height: 40 }).png().toBuffer()
    const hole = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect x="1" y="1" width="38" height="38" fill="#142e2c" fill-opacity=".85" stroke="white" stroke-width="2"/></svg>')
    const background = await sharp(base).composite([{ input: hole, left: answer, top: y }]).png().toBuffer()
    await nativeChallenge('create', { id, binding, purpose: body.purpose, answer })
    const response = NextResponse.json({ id, y, image: `data:image/png;base64,${background.toString('base64')}`, piece: `data:image/png;base64,${piece.toString('base64')}` }, { headers: { 'Cache-Control': 'no-store' } })
    response.cookies.set(CHALLENGE_COOKIE, cookie, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/api/auth', maxAge: 600 })
    return response
  } catch {
    return NextResponse.json({ message: 'Não foi possível gerar a verificação. Tente novamente.' }, { status: 503 })
  }
}
