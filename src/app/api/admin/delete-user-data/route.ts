import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { pool, initDatabase } from '@/lib/db'
import { verifyAdminSessionToken } from '@/lib/adminAuth'

/**
 * DELETE CASCADE — LGPD Art. 16 / Direito ao Esquecimento
 *
 * POST /api/admin/delete-user-data
 *
 * Executa exclusão em cascata de todos os dados de saúde de um usuário
 * no banco PostgreSQL próprio.
 *
 * Autorização: Bearer <HMAC-token assinado com ADMIN_SESSION_SECRET>
 */

interface DeleteTokenPayload {
  userId: string
  timestamp: number
  exp: number
}

function getAdminSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET
  if (!secret || secret.length < 32) {
    throw new Error('ADMIN_SESSION_SECRET não configurado ou com entropia insuficiente (mínimo 32 caracteres).')
  }
  return secret
}

async function verifyDeleteToken(authHeader: string | null): Promise<{ valid: boolean; userId?: string }> {
  if (!authHeader?.startsWith('Bearer ')) return { valid: false }
  const token = authHeader.replace('Bearer ', '').trim()
  const parts = token.split('.')
  if (parts.length !== 2) return { valid: false }

  const [payloadBase64, providedSignature] = parts

  try {
    const adminSecret = getAdminSecret()
    const expectedSignature = crypto
      .createHmac('sha256', adminSecret)
      .update(payloadBase64)
      .digest('base64url')

    const bufProvided = Buffer.from(providedSignature)
    const bufExpected = Buffer.from(expectedSignature)

    if (bufProvided.length !== bufExpected.length || !crypto.timingSafeEqual(bufProvided, bufExpected)) {
      return { valid: false }
    }

    const payload: DeleteTokenPayload = JSON.parse(
      Buffer.from(payloadBase64, 'base64url').toString('utf-8')
    )
    if (Date.now() > payload.exp) return { valid: false }
    return { valid: true, userId: payload.userId }
  } catch {
    return { valid: false }
  }
}

export async function POST(req: NextRequest) {
  const startTime = Date.now()
  const deletedTables: string[] = []
  let successCount = 0
  let lastError: string | null = null

  try {
    // 1. Autorização. AUD-WS08: antes só existia o caminho do token HMAC de
    // exclusão — que NENHUMA função no código sabia emitir, tornando o endpoint
    // inalcançável. Agora aceitamos também o token de SESSÃO admin (que a UI
    // já possui); o userId vem do corpo e a sessão precisa ser de admin.
    const authHeader = req.headers.get('authorization')
    let targetUserId: string | undefined

    const session = verifyAdminSessionToken(authHeader)
    if (session.valid) {
      // Admin autenticado: o userId a excluir vem do corpo da requisição.
      let body: { userId?: string }
      try {
        body = await req.json()
      } catch {
        return NextResponse.json({ error: 'Corpo da requisição inválido.' }, { status: 400 })
      }
      if (!body.userId) {
        return NextResponse.json({ error: 'userId é obrigatório.' }, { status: 400 })
      }
      targetUserId = body.userId
    } else {
      // Caminho original: token HMAC de exclusão (gerado por generateDeleteToken).
      const verification = await verifyDeleteToken(authHeader)
      if (!verification.valid || !verification.userId) {
        return NextResponse.json(
          { error: 'Não autorizado. Token HMAC inválido ou ausente.' },
          { status: 401 }
        )
      }
      targetUserId = verification.userId
    }
    const clientIP = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown'

    console.log(`[LGPD-Cascade] Iniciando exclusão para userId=${targetUserId}, ip=${clientIP}`)

    await initDatabase()
    const client = await pool.connect()

    try {
      await client.query('BEGIN')

      // FASE 1: Feedbacks do usuário
      try {
        await client.query(
          `DELETE FROM feedback WHERE user_id = $1`, [targetUserId]
        )
        deletedTables.push('feedback')
        successCount++
      } catch (err) {
        lastError = `feedback: ${err instanceof Error ? err.message : String(err)}`
        console.error('[LGPD-Cascade]', lastError)
      }

      // FASE 2: Tabelas de saúde (cascata pelo userId — todas as tabelas do schema)
      const healthTables = [
        'vital_signs', 'meals', 'water_intakes',
        'medications', 'medication_logs',
        'symptoms', 'fall_risk_assessments', 'health_assessments',
        'daily_metrics', 'milestones', 'detected_conditions',
        'league_memberships', 'social_posts', 'post_reactions',
        'family_bindings',
      ]

      for (const table of healthTables) {
        try {
          const res = await client.query(
            `DELETE FROM ${table} WHERE profile_id = $1 OR user_id = $1 OR patient_id = $1 OR caregiver_id = $1`,
            [targetUserId]
          )
          if ((res.rowCount ?? 0) > 0 || res.rowCount === null) {
            deletedTables.push(table)
          }
        } catch {
          // Tabela pode não existir ainda — não é erro crítico
        }
      }

      // FASE 3: Perfil principal
      try {
        await client.query(`DELETE FROM profiles WHERE id = $1`, [targetUserId])
        deletedTables.push('profiles')
        successCount++
      } catch (err) {
        lastError = `profiles: ${err instanceof Error ? err.message : String(err)}`
        console.error('[LGPD-Cascade]', lastError)
      }

      // FASE 4: Log de auditoria
      try {
        await client.query(
          `INSERT INTO user_deletion_log
             (user_id, deleted_at, ip_address, tables_affected, admin_email)
           VALUES ($1, NOW(), $2, $3, $4)
           ON CONFLICT DO NOTHING`,
          [
            targetUserId, clientIP,
            deletedTables.join(','),
            'system@bragasaude.app',
          ]
        ).catch(() => {
          // Tabela de log pode não existir — não bloqueia
        })
        successCount++
      } catch {
        // não bloqueia
      }

      await client.query('COMMIT')
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }

    const elapsed = Date.now() - startTime
    console.log(
      `[LGPD-Cascade] Concluído para userId=${targetUserId} — ` +
      `${deletedTables.length} tabelas, ${elapsed}ms`
    )

    return NextResponse.json({
      success: true,
      userId: targetUserId,
      deletedTables,
      durationMs: elapsed,
      phasesCompleted: successCount,
      error: lastError,
    })
  } catch (error) {
    console.error('[LGPD-Cascade] Erro inesperado:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Erro interno durante exclusão em cascata.',
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}
