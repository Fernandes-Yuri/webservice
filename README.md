# Braga Saúde — Webservice (Portal de Operações)

> Painel administrativo interno do Braga Saúde. **Serviço sob demanda**: não
> fica online o tempo todo — o fundador sobe localmente (ou no App Hosting)
> só para consultar reclamações, sugestões e métricas. Consome o banco
> PostgreSQL diretamente.
>
> Decisão do fundador (20/09/2026): como ainda não há volume de
> reclamações/sugestões, manter este serviço offline é o custo correto.

## 🏗️ Tech Stack

- **Next.js 16** (App Router, `src/app/`, output `standalone` para Docker)
- **Tailwind CSS** (estilização)
- **PostgreSQL** direto via `node-postgres` (`src/lib/db.ts`) — NÃO passa pelo
  gateway
- **Cloudflare Turnstile** + **TOTP 2FA** no login do operador

## 🚀 Quick Start

```bash
cd webservice
npm install
cp .env.local.example .env.local   # e preencha (ver abaixo)
npm run dev                         # http://localhost:3000
```

## ⚙️ Configuração

Veja `.env.local.example` (desenvolvimento) e `.env.production.example`
(produção). Obrigatórias:

```env
DATABASE_URL=postgresql://user:password@host:5432/bragasaude?sslmode=require
ADMIN_SESSION_SECRET=               # >= 32 chars; openssl rand -base64 48
ADMIN_TOTP_SECRET=                  # 2FA do operador
ADMIN_EMAIL=                        # seed do primeiro superadmin
ADMIN_PASSWORD=
# Turnstile: OU as duas preenchidas, OU as duas vazias (desliga).
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
```

> ⚠️ `ADMIN_SESSION_SECRET` faltando = hard-fail: toda rota autenticada
> retorna 500. Site-key preenchida sem a secret = configuração quebrada:
> TODO login toma 403 (fail-closed).

## 📁 Estrutura

```
webservice/
├── src/
│   ├── app/
│   │   ├── (protected)/dashboard/  # painel (gate client + middleware)
│   │   ├── sign-in/                # login com Turnstile + TOTP
│   │   ├── api/
│   │   │   ├── auth/               # login-step1, register, session
│   │   │   ├── feedback/           # POST (app), GET (lista), PATCH, export
│   │   │   └── admin/              # delete-user-data (LGPD), blocked-ips
│   │   └── layout.tsx / page.tsx
│   ├── components/                 # FeedbackManager, TurnstileWidget, UI
│   └── lib/                        # db, adminAuth (HMAC), security, totp…
├── middleware.ts                   # rate limit + blocklist + matcher
├── next.config.ts                  # headers de segurança (CSP, HSTS…)
├── Dockerfile                      # multi-stage standalone
└── apphosting.yaml                 # Firebase App Hosting (secrets SM)
```

## 🔌 Funcionalidades reais

- **Painel de feedback**: lista paginada com filtros (categoria/status/
  prioridade/busca), KPIs, detecção de surto (>= 3 relatos da mesma
  categoria em 24h) e export CSV.
- **Triagem**: mudança de status (novo → investigando → resolvido →
  arquivado) com marcação de alta prioridade por termo crítico
  ("socorro", "tela preta", "desmaiou"…).
- **Exclusão LGPD** (`POST /api/admin/delete-user-data`): cascata
  transacional de todos os dados de saúde de um usuário + log de auditoria.
- **Bloqueio de IPs**: blocklist persistida no PG + auto-ban por flood,
  gerida pelo painel (`/api/admin/blocked-ips`).
- **Login endurecido**: Turnstile, TOTP 2FA, sessão HMAC timing-safe,
  rate limit por IP e propagação de logout entre abas (BroadcastChannel).

## 🛡️ Segurança

SQL 100% parametrizado · bcrypt custo 12 · HMAC com `timingSafeEqual` ·
CSP (sem `unsafe-eval`) · headers HSTS/X-Frame/CORP · rate limit por rota ·
CSV com escape de injeção de fórmula (`=`, `+`, `-`, `@`).
