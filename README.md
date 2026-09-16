# Braga Saúde — Webservice (Admin)

> Painel administrativo e serviços web auxiliares do Braga Saúde.  
> Next.js + API Routes + integração com o gateway.

## 🏗️ Tech Stack

- **Next.js** (React, API Routes)
- **Tailwind CSS** (estilização)
- **PostgreSQL** (via gateway API)

## 🚀 Quick Start

```bash
cd webservice
npm install
npm run dev      # http://localhost:3001
```

## ⚙️ Configuração

Copie `.env.example` para `.env` e configure:

```env
NEXT_PUBLIC_API_URL=https://bragasaude.online
DATABASE_URL=postgresql://user:password@host:5432/bragasaude
```

## 📁 Estrutura

```
webservice/
├── src/
│   ├── pages/           # Next.js pages + API routes
│   ├── components/      # React components
│   └── lib/             # Utilitários, DB helpers
├── public/
└── next.config.js
```

## 🔌 Funcionalidades

- **Dashboard admin** (métricas, usuários)
- **Gerenciamento de conteúdo** (catálogo de alimentos, referências clínicas)
- **API auxiliares** (proxies, webhooks)

## 📚 Documentação Relacionada

- `41_GUIA_MIGRACAO_AWS_CONCLUIDA.md` — Infraestrutura AWS