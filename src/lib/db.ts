import { Pool } from 'pg'

/**
 * Pool de conexão PostgreSQL — banco próprio Braga Saúde.
 * A variável DATABASE_URL deve ser configurada no .env ou docker-compose.
 * Formato: postgresql://bragasaude_user:senha@host:5432/bragasaude
 */
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
})

/**
 * Inicializa as tabelas necessárias se ainda não existirem.
 * Executado uma vez ao iniciar o servidor.
 */
export async function initDatabase() {
  const client = await pool.connect()
  try {
    await client.query(`
      /* D-WS1/T-13: a tabela 'feedback' local é obsoleta; a escrita migrou
       * para o gateway via POST /api/sync/feedback (createFeedback em gateway.ts).
       * O CREATE IF NOT EXISTS permanece aqui apenas para não quebrar a chamada
       * a initDatabase() que ainda existe em outros pontos do codebase.
       * A tabela não é mais usada pela escrita do POST /api/feedback.
       *
      CREATE TABLE IF NOT EXISTS feedback (
        id               VARCHAR(64)   PRIMARY KEY,
        user_id          VARCHAR(128),
        user_email       VARCHAR(255),
        user_name        VARCHAR(255),
        category         VARCHAR(50)   NOT NULL,
        title            VARCHAR(500),
        message          TEXT          NOT NULL,
        input_method     VARCHAR(30),
        app_version      VARCHAR(20),
        device_info      TEXT,
        screenshot_base64 TEXT,
        screenshot_url   TEXT,
        status           VARCHAR(50)   NOT NULL DEFAULT 'novo',
        is_high_priority BOOLEAN       DEFAULT FALSE,
        risk_reason      VARCHAR(500),
        created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        updated_at       TIMESTAMPTZ
      );
      */

      CREATE TABLE IF NOT EXISTS admin_users (
        id               VARCHAR(64)   PRIMARY KEY,
        email            VARCHAR(255)  UNIQUE NOT NULL,
        password_hash    VARCHAR(255)  NOT NULL,
        name             VARCHAR(255),
        role             VARCHAR(50)   NOT NULL DEFAULT 'admin',
        created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        last_login_at    TIMESTAMPTZ
      );

      -- D-WS4: 2FA por conta (TOTP proprio de cada admin + codigos de
      -- recuperacao de uso unico). Idempotente, segue o padrao IF NOT EXISTS.
      ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS totp_secret         VARCHAR(255);
      ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS totp_enabled        BOOLEAN     NOT NULL DEFAULT FALSE;
      ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS totp_recovery_codes TEXT[]      NOT NULL DEFAULT '{}';
    `)
    console.log('[DB] Tabela "admin_users" verificada/criada com sucesso.')
  } finally {
    client.release()
  }
}
