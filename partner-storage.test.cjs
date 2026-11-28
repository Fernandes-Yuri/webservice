// Testes locais dos contratos do BYOS Google Drive / cofre Zero-Knowledge.
// Sem rede real: `fetch` e gateway são mocks; nenhum segredo verdadeiro.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const nodeCrypto = require('node:crypto')
const { NextResponse } = require('next/server')
const ts = require('typescript')

process.env.SERVICE_TOKEN = 'servico-ficticio-exclusivo-dos-testes'
delete process.env.GOOGLE_OAUTH_CLIENT_ID
delete process.env.GOOGLE_OAUTH_CLIENT_SECRET
delete process.env.GOOGLE_OAUTH_REDIRECT_URI

const SESSION = {
  userId: 'uid-teste',
  email: 'a@example.test',
  programId: 'programa-1',
  portalSlug: 'clinica',
  sessionVersion: 1,
  mfaVerified: true,
  exp: Math.floor(Date.now() / 1000) + 600,
}

// ---------------------------------------------------------------------------
// Infraestrutura de carregamento de TS (mesmo padrão de portal-auth.test.cjs)
// ---------------------------------------------------------------------------

function load(file, mocks = {}, fetchMock = global.fetch) {
  const filename = path.join(__dirname, file)
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText
  const testModule = { exports: {} }
  const context = {
    module: testModule,
    exports: testModule.exports,
    require: (id) => (id in mocks ? mocks[id] : require(id)),
    process,
    Buffer,
    Date,
    TextEncoder,
    TextDecoder,
    console,
    setTimeout,
    clearTimeout,
    AbortController,
    AbortSignal,
    Headers,
    crypto: require('node:crypto').webcrypto,
    btoa,
    atob,
    Request,
    Response,
    URL,
    URLSearchParams,
    fetch: fetchMock,
    NextResponse,
  }
  vm.runInNewContext(source, context, { filename })
  return testModule.exports
}

async function withEnv(vars, fn) {
  const previous = {}
  for (const [key, value] of Object.entries(vars)) {
    previous[key] = process.env[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  try {
    return await fn()
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}

function toBuffer(value) {
  if (Buffer.isBuffer(value)) return value
  if (ArrayBuffer.isView(value)) {
    return Buffer.from(value.buffer, value.byteOffset, value.byteLength)
  }
  if (value instanceof ArrayBuffer) return Buffer.from(value)
  throw new Error('corpo de requisição não é binário')
}

function setCookies(response) {
  const headers = response.headers
  if (typeof headers.getSetCookie === 'function') return headers.getSetCookie()
  const combined = headers.get('set-cookie')
  return combined ? [combined] : []
}

function cookieMap(response) {
  const map = {}
  for (const entry of setCookies(response)) {
    const [pair] = entry.split(';')
    const index = pair.indexOf('=')
    if (index > 0) map[pair.slice(0, index).trim()] = pair.slice(index + 1).trim()
  }
  return map
}

function sha256Base64Url(value) {
  return nodeCrypto.createHash('sha256').update(value).digest('base64url')
}

// ---------------------------------------------------------------------------
// Mock de gateway usado pelos módulos server-side
// ---------------------------------------------------------------------------

function createGateway(handler) {
  const calls = []
  class PartnerGatewayError extends Error {
    constructor(status, message) {
      super(message)
      this.name = 'PartnerGatewayError'
      this.status = status
    }
  }
  const partnerFetch = async (session, requestPath, init) => {
    const call = {
      session,
      path: requestPath,
      method: init?.method || 'GET',
      body: init?.body ? JSON.parse(init.body) : null,
    }
    calls.push(call)
    return handler(call)
  }
  return {
    calls,
    PartnerGatewayError,
    mocks: {
      PartnerGatewayError,
      partnerErrorResponse: (err) =>
        NextResponse.json(
          { detail: err?.message || 'erro' },
          { status: err?.status || 500, headers: { 'Cache-Control': 'no-store' } },
        ),
      partnerFetch,
    },
  }
}

function loadStorage(fetchMock, gateway) {
  const providerModule = load('src/lib/partner-storage-provider.ts', {}, fetchMock)
  const storage = load(
    'src/lib/partner-storage.ts',
    {
      '@/lib/partner-gateway': gateway.mocks,
      '@/lib/partner-storage-provider': providerModule,
    },
    fetchMock,
  )
  return { storage, providerModule }
}

function routeGateway({ partnerFetch } = {}) {
  class PartnerGatewayError extends Error {
    constructor(status, message) {
      super(message)
      this.name = 'PartnerGatewayError'
      this.status = status
    }
  }
  return {
    PartnerGatewayError,
    requirePartnerSession: async (request) => {
      if (request.headers.get('x-sessao') !== 'ok') {
        throw new PartnerGatewayError(401, 'UNAUTHORIZED')
      }
      return SESSION
    },
    partnerErrorResponse: (err) =>
      NextResponse.json(
        { detail: err?.message || 'erro' },
        { status: err?.status || 500, headers: { 'Cache-Control': 'no-store' } },
      ),
    isValidResourceId: (value) => /^[A-Za-z0-9_-]{1,128}$/.test(value),
    partnerFetch:
      partnerFetch ||
      (async () => {
        throw new Error('partnerFetch não deveria ser chamado')
      }),
    partnerFetchRaw: async () => {
      throw new Error('partnerFetchRaw não deveria ser chamado')
    },
  }
}

function authHeaders(extra = {}) {
  return { 'x-sessao': 'ok', ...extra }
}

/** Mock mínimo de `@/lib/partnerAuth` (cookies `__Host-`). */
function partnerAuthMock() {
  function cookieValue(request, name) {
    const header = request.headers.get('cookie') || ''
    for (const part of header.split(';')) {
      const trimmed = part.trim()
      if (trimmed.startsWith(`${name}=`)) return trimmed.slice(name.length + 1)
    }
    return undefined
  }
  return {
    cookieValue,
    setPartnerCookie: (response, name, value, maxAge) => {
      response.cookies.set(name, value, {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
        maxAge,
      })
    },
  }
}

// ---------------------------------------------------------------------------
// GoogleDriveStorageProvider
// ---------------------------------------------------------------------------

test('storage provider reutiliza a pasta existente do paciente', async () => {
  const calls = []
  const providerModule = load('src/lib/partner-storage-provider.ts', {}, async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET' })
    return new Response(
      JSON.stringify({ files: [{ id: 'pasta-existente', name: 'paciente-p1' }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  })
  const provider = providerModule.createStorageProvider({
    accessToken: 'token-ficticio',
    rootFolderId: 'raiz-1',
  })

  const folder = await provider.ensurePatientFolder('p1')
  assert.deepEqual({ ...folder }, { folderId: 'pasta-existente', name: 'paciente-p1' })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].method, 'GET')

  const query = new URL(calls[0].url).searchParams.get('q')
  assert.match(query, /'raiz-1' in parents/)
  assert.match(query, /name='paciente-p1'/)
  assert.match(query, /mimeType='application\/vnd\.google-apps\.folder'/)
  assert.match(query, /trashed=false/)
})

test('storage provider cria a pasta do paciente com parents correto', async () => {
  const calls = []
  const providerModule = load('src/lib/partner-storage-provider.ts', {}, async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET', body: init.body })
    if ((init.method || 'GET') === 'GET') {
      return new Response(JSON.stringify({ files: [] }), { status: 200 })
    }
    return new Response(JSON.stringify({ id: 'pasta-nova', name: 'paciente-p2' }), {
      status: 200,
    })
  })
  const provider = providerModule.createStorageProvider({
    accessToken: 'token-ficticio',
    rootFolderId: 'raiz-1',
  })

  const folder = await provider.ensurePatientFolder('p2')
  assert.equal(folder.folderId, 'pasta-nova')
  assert.equal(calls.length, 2)
  assert.equal(calls[1].method, 'POST')
  assert.deepEqual(JSON.parse(calls[1].body), {
    name: 'paciente-p2',
    mimeType: 'application/vnd.google-apps.folder',
    parents: ['raiz-1'],
  })
})

test('storage provider valida identificadores antes de qualquer rede (anti-SSRF)', async () => {
  let networkCalls = 0
  const providerModule = load('src/lib/partner-storage-provider.ts', {}, async () => {
    networkCalls += 1
    return new Response('{}', { status: 200 })
  })
  const provider = providerModule.createStorageProvider({
    accessToken: 'token-ficticio',
    rootFolderId: 'raiz-1',
  })

  for (const patientId of ['../x', 'p1/../p2', 'p1?x=1', '', 'a'.repeat(129)]) {
    await assert.rejects(
      provider.ensurePatientFolder(patientId),
      (err) => err.code === 'invalid_identifier' && err.status === 422,
    )
  }
  for (const fileId of ['../token', 'a/b', 'a b', '']) {
    await assert.rejects(
      provider.downloadEncryptedDoc(fileId),
      (err) => err.code === 'invalid_identifier' && err.status === 422,
    )
    await assert.rejects(
      provider.deleteEncryptedDoc(fileId),
      (err) => err.code === 'invalid_identifier' && err.status === 422,
    )
  }
  await assert.rejects(
    provider.uploadEncryptedDoc('pasta-1', '../../etc/passwd', new Uint8Array([1])),
    (err) => err.code === 'invalid_identifier',
  )
  assert.equal(networkCalls, 0)
})

test('storage provider faz upload multipart com metadata e bytes do envelope', async () => {
  const calls = []
  const envelope = new Uint8Array([0, 1, 2, 250, 251, 252])
  const providerModule = load('src/lib/partner-storage-provider.ts', {}, async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET', headers: init.headers, body: init.body })
    return new Response(
      JSON.stringify({ id: 'arquivo-1', name: 'doc1.braga.enc', size: '6', modifiedTime: '2026-01-01T00:00:00Z' }),
      { status: 200 },
    )
  })
  const provider = providerModule.createStorageProvider({
    accessToken: 'token-ficticio',
    rootFolderId: 'raiz-1',
  })

  const uploaded = await provider.uploadEncryptedDoc('pasta-1', 'doc1.braga.enc', envelope)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].method, 'POST')
  assert.match(
    calls[0].url,
    /^https:\/\/www\.googleapis\.com\/upload\/drive\/v3\/files\?uploadType=multipart&fields=id,name,size,modifiedTime$/,
  )
  assert.equal(
    calls[0].headers.Authorization,
    'Bearer token-ficticio',
  )
  assert.match(calls[0].headers['Content-Type'], /^multipart\/related; boundary=/)

  const boundary = calls[0].headers['Content-Type'].split('boundary=')[1]
  const raw = toBuffer(calls[0].body)
  const text = raw.toString('latin1')
  const metaHeader = 'Content-Type: application/json; charset=UTF-8\r\n\r\n'
  const metaStart = text.indexOf(metaHeader) + metaHeader.length
  const metaEnd = text.indexOf(`\r\n--${boundary}\r\n`, metaStart)
  const metadata = JSON.parse(text.slice(metaStart, metaEnd))
  assert.deepEqual(metadata, {
    name: 'doc1.braga.enc',
    parents: ['pasta-1'],
    mimeType: 'application/octet-stream',
  })

  const binHeader = 'Content-Type: application/octet-stream\r\n\r\n'
  const binStart = text.indexOf(binHeader) + binHeader.length
  const binEnd = text.indexOf(`\r\n--${boundary}--`, binStart)
  assert.deepEqual(Array.from(raw.subarray(binStart, binEnd)), Array.from(envelope))

  assert.equal(uploaded.fileId, 'arquivo-1')
  assert.equal(uploaded.sizeBytes, 6)
  assert.equal(uploaded.modifiedAt, '2026-01-01T00:00:00Z')
})

test('storage provider lista arquivos filtrando lixeira', async () => {
  const calls = []
  const providerModule = load('src/lib/partner-storage-provider.ts', {}, async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET' })
    return new Response(
      JSON.stringify({
        files: [
          { id: 'doc-1', name: 'doc-1.braga.enc', size: '10', modifiedTime: '2026-01-02T00:00:00Z', trashed: false },
          { id: 'doc-2', name: 'doc-2.braga.enc', size: '20', modifiedTime: '2026-01-03T00:00:00Z', trashed: true },
        ],
      }),
      { status: 200 },
    )
  })
  const provider = providerModule.createStorageProvider({
    accessToken: 'token-ficticio',
    rootFolderId: 'raiz-1',
  })

  const files = await provider.listPatientDocs('pasta-1')
  assert.deepEqual(Array.from(files, (file) => file.fileId), ['doc-1'])
  const query = new URL(calls[0].url).searchParams.get('q')
  assert.equal(query, "'pasta-1' in parents and trashed=false")
  assert.match(new URL(calls[0].url).searchParams.get('fields'), /trashed/)
})

test('storage provider baixa bytes crus e apaga via DELETE', async () => {
  const calls = []
  const bytes = new Uint8Array([9, 8, 7, 6])
  const providerModule = load('src/lib/partner-storage-provider.ts', {}, async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET' })
    if ((init.method || 'GET') === 'DELETE') return new Response(null, { status: 204 })
    return new Response(bytes, { status: 200 })
  })
  const provider = providerModule.createStorageProvider({
    accessToken: 'token-ficticio',
    rootFolderId: 'raiz-1',
  })

  const downloaded = await provider.downloadEncryptedDoc('arquivo-1')
  assert.deepEqual(Array.from(new Uint8Array(downloaded)), Array.from(bytes))
  assert.equal(
    calls[0].url,
    'https://www.googleapis.com/drive/v3/files/arquivo-1?alt=media',
  )

  await provider.deleteEncryptedDoc('arquivo-1')
  assert.equal(calls[1].method, 'DELETE')
  assert.equal(calls[1].url, 'https://www.googleapis.com/drive/v3/files/arquivo-1')
})

test('storage provider substitui conteúdo de arquivo existente (upsert)', async () => {
  const calls = []
  const providerModule = load('src/lib/partner-storage-provider.ts', {}, async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET', headers: init.headers, body: init.body })
    return new Response(
      JSON.stringify({ id: 'arquivo-1', name: 'manifest.enc.json', size: '4' }),
      { status: 200 },
    )
  })
  const provider = providerModule.createStorageProvider({
    accessToken: 'token-ficticio',
    rootFolderId: 'raiz-1',
  })

  await provider.replaceEncryptedDoc('arquivo-1', new Uint8Array([1, 2, 3, 4]))
  assert.equal(calls.length, 1)
  assert.equal(calls[0].method, 'PATCH')
  assert.equal(
    calls[0].url,
    'https://www.googleapis.com/upload/drive/v3/files/arquivo-1?uploadType=media&fields=id,name,size,modifiedTime',
  )
  assert.equal(calls[0].headers['Content-Type'], 'application/octet-stream')
  assert.deepEqual(Array.from(toBuffer(calls[0].body)), [1, 2, 3, 4])

  await assert.rejects(
    provider.replaceEncryptedDoc('../x', new Uint8Array([1])),
    (err) => err.code === 'invalid_identifier',
  )
  assert.equal(calls.length, 1)
})

test('storage provider não vaza token em mensagem de erro', async () => {
  const providerModule = load('src/lib/partner-storage-provider.ts', {}, async () =>
    new Response(JSON.stringify({ error: 'invalid_token' }), { status: 401 }),
  )
  const provider = providerModule.createStorageProvider({
    accessToken: 'token-ultra-secreto',
    rootFolderId: 'raiz-1',
  })

  await assert.rejects(
    provider.listPatientDocs('pasta-1'),
    (err) =>
      err.code === 'unauthorized' &&
      !err.message.includes('token-ultra-secreto') &&
      !err.message.includes('Bearer'),
  )
})

// ---------------------------------------------------------------------------
// getValidAccessToken
// ---------------------------------------------------------------------------

test('getValidAccessToken renova token expirado e persiste no gateway', async () => {
  await withEnv(
    {
      GOOGLE_OAUTH_CLIENT_ID: 'cliente-teste.apps.googleusercontent.com',
      GOOGLE_OAUTH_CLIENT_SECRET: 'segredo-teste',
    },
    async () => {
      const googleCalls = []
      const fetchMock = async (url, init = {}) => {
        googleCalls.push({ url: String(url), method: init.method || 'GET', body: String(init.body || '') })
        return new Response(
          JSON.stringify({ access_token: 'access-novo', expires_in: 3600, token_type: 'Bearer' }),
          { status: 200 },
        )
      }
      const gateway = createGateway((call) => {
        if (call.path === '/api/internal/partner-web/storage/token' && call.method === 'GET') {
          return {
            refreshToken: 'refresh-1',
            accessToken: 'access-velho',
            tokenExpiresAt: new Date(Date.now() - 60_000).toISOString(),
          }
        }
        if (call.path === '/api/internal/partner-web/storage/token' && call.method === 'PUT') {
          return { ok: true }
        }
        throw new Error(`rota inesperada: ${call.path}`)
      })
      const { storage } = loadStorage(fetchMock, gateway)
      storage.clearAccessTokenCache()

      const token = await storage.getValidAccessToken(SESSION)
      assert.equal(token, 'access-novo')

      assert.equal(googleCalls.length, 1)
      assert.equal(googleCalls[0].url, 'https://oauth2.googleapis.com/token')
      assert.match(googleCalls[0].body, /grant_type=refresh_token/)
      assert.match(googleCalls[0].body, /client_id=cliente-teste\.apps\.googleusercontent\.com/)
      assert.match(googleCalls[0].body, /refresh_token=refresh-1/)

      const persisted = gateway.calls.find((call) => call.method === 'PUT')
      assert.ok(persisted, 'deveria persistir o token renovado via PUT')
      assert.equal(persisted.body.accessToken, 'access-novo')
      const expiry = Date.parse(persisted.body.tokenExpiresAt)
      assert.ok(
        Math.abs(expiry - (Date.now() + 3_600_000)) < 10_000,
        'tokenExpiresAt deve refletir expires_in do Google',
      )

      // Cache em memória: segunda chamada não fala com o gateway nem com o Google.
      const before = gateway.calls.length
      assert.equal(await storage.getValidAccessToken(SESSION), 'access-novo')
      assert.equal(gateway.calls.length, before)
      assert.equal(googleCalls.length, 1)
    },
  )
})

test('getValidAccessToken reaproveita token ainda válido', async () => {
  await withEnv(
    {
      GOOGLE_OAUTH_CLIENT_ID: 'cliente-teste',
      GOOGLE_OAUTH_CLIENT_SECRET: 'segredo-teste',
    },
    async () => {
      let googleCalls = 0
      const fetchMock = async () => {
        googleCalls += 1
        return new Response('{}', { status: 500 })
      }
      const gateway = createGateway((call) => {
        if (call.method === 'GET') {
          return {
            refreshToken: 'refresh-1',
            accessToken: 'access-valido',
            tokenExpiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
          }
        }
        throw new Error('não deveria persistir token válido')
      })
      const { storage } = loadStorage(fetchMock, gateway)
      storage.clearAccessTokenCache()

      assert.equal(await storage.getValidAccessToken(SESSION), 'access-valido')
      assert.equal(googleCalls, 0)
      assert.equal(gateway.calls.every((call) => call.method === 'GET'), true)
    },
  )
})

test('getValidAccessToken falha claro quando o Drive não está conectado', async () => {
  let googleCalls = 0
  const fetchMock = async () => {
    googleCalls += 1
    throw new Error('não deveria chamar o Google')
  }
  const gateway = createGateway(() => {
    throw new gateway.PartnerGatewayError(404, 'storage não conectado')
  })
  const { storage } = loadStorage(fetchMock, gateway)
  storage.clearAccessTokenCache()

  await assert.rejects(
    storage.getValidAccessToken(SESSION),
    (err) =>
      err instanceof storage.StorageNotConnectedError &&
      /não está conectado/i.test(err.message),
  )
  assert.equal(googleCalls, 0)
})

// ---------------------------------------------------------------------------
// Rotas OAuth: connect / callback
// ---------------------------------------------------------------------------

test('connect responde 503 sem credenciais Google configuradas', async () => {
  await withEnv(
    { GOOGLE_OAUTH_CLIENT_ID: undefined, GOOGLE_OAUTH_CLIENT_SECRET: undefined },
    async () => {
      const gateway = createGateway(() => {
        throw new Error('gateway não deveria ser chamado')
      })
      const { storage, providerModule } = loadStorage(global.fetch, gateway)
      const route = load(
        'src/app/api/parceiro/storage/connect/route.ts',
        {
          '@/lib/partner-gateway': routeGateway(),
          '@/lib/partnerAuth': partnerAuthMock(),
          '@/lib/partner-storage': storage,
          '@/lib/partner-storage-provider': providerModule,
        },
        global.fetch,
      )

      const response = await route.GET(
        new Request('https://clinica.bragasaude.online/api/parceiro/storage/connect', {
          headers: authHeaders(),
        }),
      )
      assert.equal(response.status, 503)
      assert.equal((await response.json()).detail.includes('GOOGLE_OAUTH_CLIENT_ID'), true)
      assert.equal(response.headers.get('cache-control'), 'no-store')
    },
  )
})

test('connect redireciona ao Google com escopo mínimo, state e PKCE S256', async () => {
  await withEnv(
    {
      GOOGLE_OAUTH_CLIENT_ID: 'cliente-teste.apps.googleusercontent.com',
      GOOGLE_OAUTH_CLIENT_SECRET: 'segredo-teste',
      GOOGLE_OAUTH_REDIRECT_URI: undefined,
    },
    async () => {
      const gateway = createGateway(() => {
        throw new Error('gateway não deveria ser chamado')
      })
      const { storage, providerModule } = loadStorage(global.fetch, gateway)
      const route = load(
        'src/app/api/parceiro/storage/connect/route.ts',
        {
          '@/lib/partner-gateway': routeGateway(),
          '@/lib/partnerAuth': partnerAuthMock(),
          '@/lib/partner-storage': storage,
          '@/lib/partner-storage-provider': providerModule,
        },
        global.fetch,
      )

      const response = await route.GET(
        new Request('https://clinica.bragasaude.online/api/parceiro/storage/connect', {
          headers: authHeaders(),
        }),
      )
      assert.equal(response.status, 302)
      assert.equal(response.headers.get('cache-control'), 'no-store')

      const location = new URL(response.headers.get('location'))
      assert.equal(location.origin + location.pathname, 'https://accounts.google.com/o/oauth2/v2/auth')
      assert.equal(location.searchParams.get('client_id'), 'cliente-teste.apps.googleusercontent.com')
      assert.equal(
        location.searchParams.get('redirect_uri'),
        'https://clinica.bragasaude.online/api/parceiro/storage/callback',
      )
      assert.equal(location.searchParams.get('response_type'), 'code')
      assert.equal(location.searchParams.get('scope'), 'https://www.googleapis.com/auth/drive.file')
      assert.doesNotMatch(location.searchParams.get('scope'), /email|openid/)
      assert.equal(location.searchParams.get('access_type'), 'offline')
      assert.equal(location.searchParams.get('prompt'), 'consent')
      assert.equal(location.searchParams.get('code_challenge_method'), 'S256')

      const state = location.searchParams.get('state')
      assert.match(state, /^[A-Za-z0-9_-]{1,256}\.[a-f0-9]{64}$/)
      assert.equal(storage.verifyStorageOAuthState(state), true)
      assert.equal(storage.verifyStorageOAuthState(state.slice(0, -1) + 'f'), false)

      const cookies = cookieMap(response)
      const stateCookie = cookies['__Host-braga_storage_state']
      const verifierCookie = cookies['__Host-braga_storage_verifier']
      assert.equal(stateCookie, state)
      assert.ok(verifierCookie && verifierCookie.length >= 32)
      assert.equal(
        location.searchParams.get('code_challenge'),
        sha256Base64Url(verifierCookie),
      )

      const rawSetCookie = setCookies(response).join('\n')
      assert.match(rawSetCookie, /HttpOnly/i)
      assert.match(rawSetCookie, /Secure/i)
      assert.match(rawSetCookie, /SameSite=lax/i)
      assert.match(rawSetCookie, /Path=\//)
      assert.match(rawSetCookie, /Max-Age=600/)
    },
  )
})

test('callback rejeita state inválido sem tocar o gateway', async () => {
  await withEnv(
    {
      GOOGLE_OAUTH_CLIENT_ID: 'cliente-teste',
      GOOGLE_OAUTH_CLIENT_SECRET: 'segredo-teste',
    },
    async () => {
      let gatewayCalls = 0
      const gateway = createGateway(() => {
        gatewayCalls += 1
        return { storage: null }
      })
      const { storage, providerModule } = loadStorage(global.fetch, gateway)
      const route = load(
        'src/app/api/parceiro/storage/callback/route.ts',
        {
          '@/lib/partner-gateway': routeGateway(),
          '@/lib/partnerAuth': partnerAuthMock(),
          '@/lib/partner-storage': storage,
          '@/lib/partner-storage-provider': providerModule,
        },
        global.fetch,
      )

      const request = new Request(
        'https://clinica.bragasaude.online/api/parceiro/storage/callback?code=code-teste&state=state-forjado',
        {
          headers: authHeaders({
            cookie:
              '__Host-braga_storage_state=state-forjado; __Host-braga_storage_verifier=verifier-forjado',
          }),
        },
      )
      const response = await route.GET(request)
      assert.equal(response.status, 302)
      const target = new URL(response.headers.get('location'))
      assert.equal(target.pathname, '/parceiro/estudio')
      assert.equal(target.searchParams.get('storage'), 'error')
      assert.equal(target.searchParams.get('reason'), 'state_invalido')
      assert.equal(gatewayCalls, 0)
      assert.match(setCookies(response).join('\n'), /Max-Age=0/)
    },
  )
})

test('callback troca código, cria pasta raiz e salva config sem devolver tokens', async () => {
  await withEnv(
    {
      GOOGLE_OAUTH_CLIENT_ID: 'cliente-teste',
      GOOGLE_OAUTH_CLIENT_SECRET: 'segredo-teste',
    },
    async () => {
      const googleCalls = []
      const fetchMock = async (url, init = {}) => {
        const requestUrl = String(url)
        const method = init.method || 'GET'
        googleCalls.push({ url: requestUrl, method, body: String(init.body || '') })
        if (requestUrl === 'https://oauth2.googleapis.com/token') {
          return new Response(
            JSON.stringify({
              access_token: 'access-teste',
              refresh_token: 'refresh-teste',
              expires_in: 3600,
              token_type: 'Bearer',
            }),
            { status: 200 },
          )
        }
        if (requestUrl.startsWith('https://www.googleapis.com/drive/v3/files?') && method === 'GET') {
          return new Response(JSON.stringify({ files: [] }), { status: 200 })
        }
        if (requestUrl.startsWith('https://www.googleapis.com/drive/v3/files?') && method === 'POST') {
          return new Response(
            JSON.stringify({ id: 'raiz-nova', name: 'BragaSaude-Documentos' }),
            { status: 200 },
          )
        }
        throw new Error(`fetch inesperado: ${requestUrl}`)
      }

      const gateway = createGateway((call) => {
        if (
          call.path === '/api/internal/partner-web/storage' &&
          call.method === 'PUT'
        ) {
          return {
            storage: {
              provider: 'GOOGLE_DRIVE',
              status: 'CONNECTED',
              accountEmail: null,
              rootFolderId: call.body.rootFolderId,
              rootFolderName: call.body.rootFolderName,
              connectedAt: new Date().toISOString(),
              lastError: null,
            },
          }
        }
        throw new Error(`rota inesperada: ${call.path} ${call.method}`)
      })
      const { storage, providerModule } = loadStorage(fetchMock, gateway)
      const route = load(
        'src/app/api/parceiro/storage/callback/route.ts',
        {
          '@/lib/partner-gateway': routeGateway(),
          '@/lib/partnerAuth': partnerAuthMock(),
          '@/lib/partner-storage': storage,
          '@/lib/partner-storage-provider': providerModule,
        },
        fetchMock,
      )

      const state = storage.createStorageOAuthState()
      const verifier = nodeCrypto.randomBytes(32).toString('base64url')
      const request = new Request(
        `https://clinica.bragasaude.online/api/parceiro/storage/callback?code=code-teste&state=${encodeURIComponent(state)}`,
        {
          headers: authHeaders({
            cookie: `__Host-braga_storage_state=${state}; __Host-braga_storage_verifier=${verifier}`,
          }),
        },
      )

      const response = await route.GET(request)
      assert.equal(response.status, 302)
      const location = response.headers.get('location') || ''
      const target = new URL(location)
      assert.equal(target.pathname, '/parceiro/estudio')
      assert.equal(target.searchParams.get('storage'), 'connected')
      assert.doesNotMatch(location, /access-teste|refresh-teste/)
      assert.match(setCookies(response).join('\n'), /Max-Age=0/)

      // Troca de código com PKCE e redirect_uri corretos.
      const tokenCall = googleCalls.find((call) => call.url === 'https://oauth2.googleapis.com/token')
      assert.ok(tokenCall)
      assert.match(tokenCall.body, /grant_type=authorization_code/)
      assert.match(tokenCall.body, /code=code-teste/)
      assert.match(tokenCall.body, new RegExp(`code_verifier=${verifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`))
      assert.match(
        tokenCall.body,
        /redirect_uri=https%3A%2F%2Fclinica\.bragasaude\.online%2Fapi%2Fparceiro%2Fstorage%2Fcallback/,
      )

      // Pasta raiz garantida e config persistida (servidor→gateway).
      const persisted = gateway.calls.find((call) => call.method === 'PUT')
      assert.ok(persisted)
      assert.equal(persisted.body.provider, 'GOOGLE_DRIVE')
      assert.equal(persisted.body.rootFolderId, 'raiz-nova')
      assert.equal(persisted.body.rootFolderName, 'BragaSaude-Documentos')
      assert.equal(persisted.body.accessToken, 'access-teste')
      assert.equal(persisted.body.refreshToken, 'refresh-teste')
      assert.ok(Number.isFinite(Date.parse(persisted.body.tokenExpiresAt)))
    },
  )
})

// ---------------------------------------------------------------------------
// Rotas de documentos por paciente
// ---------------------------------------------------------------------------

function docsRouteMocks(overrides = {}) {
  const calls = []
  const storage = {
    openStorage: async () => {
      calls.push('openStorage')
      throw new Error('storage não deveria abrir')
    },
    storageErrorResponse: (err) =>
      NextResponse.json(
        { detail: err?.message || 'erro' },
        { status: err?.status || 500, headers: { 'Cache-Control': 'no-store' } },
      ),
    ...overrides.storage,
  }
  const provider = {
    MANIFEST_FILE_NAME: 'manifest.enc.json',
    docStorageFileName: (docId) => `${docId}.braga.enc`,
    ...overrides.provider,
  }
  return { storage, provider, calls }
}

test('docs/[patientId] valida patientId e exige sessão antes do storage', async () => {
  const { storage, provider, calls } = docsRouteMocks()
  const route = load(
    'src/app/api/parceiro/storage/docs/[patientId]/route.ts',
    {
      '@/lib/partner-gateway': routeGateway(),
      '@/lib/partner-storage': storage,
      '@/lib/partner-storage-provider': provider,
    },
  )

  // Sem sessão → 401.
  const unauthenticated = await route.GET(
    new Request('https://clinica.bragasaude.online/api/parceiro/storage/docs/p1'),
    { params: Promise.resolve({ patientId: 'p1' }) },
  )
  assert.equal(unauthenticated.status, 401)

  // patientId de path traversal → 422 sem abrir o storage.
  for (const patientId of ['../x', 'p1/../p2', 'p 1', '']) {
    const response = await route.GET(
      new Request('https://clinica.bragasaude.online/api/parceiro/storage/docs/x', {
        headers: authHeaders(),
      }),
      { params: Promise.resolve({ patientId }) },
    )
    assert.equal(response.status, 422)
  }
  assert.equal(calls.length, 0)

  // POST também valida o corpo antes de abrir o storage.
  const badBody = await route.POST(
    new Request('https://clinica.bragasaude.online/api/parceiro/storage/docs/p1', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ docId: '../x', envelopeB64: 'AAAA' }),
    }),
    { params: Promise.resolve({ patientId: 'p1' }) },
  )
  assert.equal(badBody.status, 422)
  assert.equal(calls.length, 0)
})

test('docs/[patientId]/[docId] valida ambos os ids e exige sessão', async () => {
  const { storage, provider, calls } = docsRouteMocks()
  const route = load(
    'src/app/api/parceiro/storage/docs/[patientId]/[docId]/route.ts',
    {
      '@/lib/partner-gateway': routeGateway(),
      '@/lib/partner-storage': storage,
      '@/lib/partner-storage-provider': provider,
    },
  )

  const unauthenticated = await route.GET(
    new Request('https://clinica.bragasaude.online/api/parceiro/storage/docs/p1/d1'),
    { params: Promise.resolve({ patientId: 'p1', docId: 'd1' }) },
  )
  assert.equal(unauthenticated.status, 401)

  for (const params of [
    { patientId: '../x', docId: 'd1' },
    { patientId: 'p1', docId: '../x' },
    { patientId: 'p1', docId: 'd 1' },
  ]) {
    const response = await route.GET(
      new Request('https://clinica.bragasaude.online/api/parceiro/storage/docs/x/y', {
        headers: authHeaders(),
      }),
      { params: Promise.resolve(params) },
    )
    assert.equal(response.status, 422)
  }
  assert.equal(calls.length, 0)
})

// ---------------------------------------------------------------------------
// Configuração do cofre (proxy /api/parceiro/vault)
// ---------------------------------------------------------------------------

const VALID_VAULT_CONFIG = {
  kdfAlgorithm: 'PBKDF2-SHA256',
  kdfSaltB64: Buffer.alloc(16, 1).toString('base64'),
  kdfIterations: 600_000,
  recoverySaltB64: Buffer.alloc(16, 2).toString('base64'),
  wrappedKekRecoveryB64: Buffer.alloc(48, 3).toString('base64'),
  kekCheckB64: Buffer.alloc(32, 4).toString('base64'),
  schemaVersion: 1,
}

function loadVaultRoute(partnerFetch) {
  return load(
    'src/app/api/parceiro/vault/route.ts',
    { '@/lib/partner-gateway': routeGateway({ partnerFetch }) },
  )
}

test('vault PUT valida iterations, schema e campos extras', async () => {
  const forwarded = []
  const route = loadVaultRoute(async (session, requestPath, init) => {
    forwarded.push({ path: requestPath, method: init?.method, body: JSON.parse(init.body) })
    return { vault: JSON.parse(init.body) }
  })

  const put = (body) =>
    route.PUT(
      new Request('https://clinica.bragasaude.online/api/parceiro/vault', {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(body),
      }),
    )

  for (const invalid of [
    { ...VALID_VAULT_CONFIG, kdfIterations: 50_000 },
    { ...VALID_VAULT_CONFIG, kdfIterations: 2_000_001 },
    { ...VALID_VAULT_CONFIG, kdfIterations: '600000' },
    { ...VALID_VAULT_CONFIG, schemaVersion: 2 },
    { ...VALID_VAULT_CONFIG, schemaVersion: '1' },
    { ...VALID_VAULT_CONFIG, kdfSaltB64: 'não-é-base64!' },
    { ...VALID_VAULT_CONFIG, kdfSaltB64: '' },
    { ...VALID_VAULT_CONFIG, kekCheckB64: undefined },
    { ...VALID_VAULT_CONFIG, extra: 'inexistente' },
    { ...VALID_VAULT_CONFIG, passphrase: 'vazou-plaintext' },
    { ...VALID_VAULT_CONFIG, kek: 'vazou-kek' },
  ]) {
    const response = await put(invalid)
    assert.equal(response.status, 422, JSON.stringify(invalid))
    assert.equal(response.headers.get('cache-control'), 'no-store')
  }
  assert.equal(forwarded.length, 0)

  const ok = await put(VALID_VAULT_CONFIG)
  assert.equal(ok.status, 200)
  assert.equal(forwarded.length, 1)
  assert.equal(forwarded[0].path, '/api/internal/partner-web/vault')
  assert.equal(forwarded[0].method, 'PUT')
  assert.deepEqual(Object.keys(forwarded[0].body).sort(), Object.keys(VALID_VAULT_CONFIG).sort())
  assert.equal(forwarded[0].body.kdfIterations, 600_000)
})

test('vault GET/DELETE proxiam o gateway com no-store', async () => {
  const calls = []
  const route = loadVaultRoute(async (session, requestPath, init) => {
    calls.push({ path: requestPath, method: init?.method })
    if (init?.method === 'GET') return { vault: VALID_VAULT_CONFIG }
    return { vault: null }
  })

  const getResponse = await route.GET(
    new Request('https://clinica.bragasaude.online/api/parceiro/vault', {
      headers: authHeaders(),
    }),
  )
  assert.equal(getResponse.status, 200)
  assert.equal(getResponse.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await getResponse.json(), { vault: VALID_VAULT_CONFIG })

  const deleteResponse = await route.DELETE(
    new Request('https://clinica.bragasaude.online/api/parceiro/vault', {
      method: 'DELETE',
      headers: authHeaders(),
    }),
  )
  assert.equal(deleteResponse.status, 200)
  assert.deepEqual(await deleteResponse.json(), { vault: null })
  assert.deepEqual(calls, [
    { path: '/api/internal/partner-web/vault', method: 'GET' },
    { path: '/api/internal/partner-web/vault', method: 'DELETE' },
  ])

  // Sem sessão → 401 e nenhuma chamada ao gateway.
  const before = calls.length
  const unauthenticated = await route.GET(
    new Request('https://clinica.bragasaude.online/api/parceiro/vault'),
  )
  assert.equal(unauthenticated.status, 401)
  assert.equal(calls.length, before)
})
