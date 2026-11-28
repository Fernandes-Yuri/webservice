// Testes locais dos contratos do portal, sem credenciais ou serviços reais.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

test('atividade exige filtros válidos e identidade administrativa no proxy', async () => {
  const calls = []
  const mocks = moderationMocks()
  mocks['@/lib/gateway'].moderationFetch = async (email, path) => { calls.push({ email, path }); return { data: [] } }
  const route = load('src/lib/moderation-route.ts', mocks)
  for (const [operation, query] of [['activity', '?minutes=0'], ['activity', '?groupBy=nome'], ['events', '?userId=email@example.test'], ['events', '?ip=unknown']]) {
    assert.equal((await route.moderationRoute(new Request('http://localhost'+query), operation)).status, 422)
  }
  assert.equal(calls.length, 0)
  const response = await route.moderationRoute(new Request('http://localhost?groupBy=uid&minutes=60'), 'activity')
  assert.equal(response.status, 200)
  assert.equal(calls[0].email, 'a@example.test')
  assert.match(calls[0].path, /security-activity/)
  assert.match(calls[0].path, /groupBy=uid/)
})

test('metadados do visitante são assinados sem colocar credenciais na telemetria', async () => {
  const crypto = require('crypto')
  const gateway = load('src/lib/gateway.ts', {}, async (url, init) => {
    const [encoded, signature] = init.headers['X-Security-Context'].split('.')
    assert.equal(signature, crypto.createHmac('sha256', process.env.SERVICE_TOKEN).update(encoded).digest('hex'))
    const context = JSON.parse(Buffer.from(encoded, 'base64url').toString())
    assert.equal(context.ip, '203.0.113.5')
    assert.equal(context.path, '/api/admin/login')
    assert.equal(context.method, 'POST')
    assert.equal(context.email, undefined)
    assert.equal(context.password, undefined)
    return { ok: true, json: async () => ({ success: true, user: { email: 'a@example.test' } }) }
  })
  await gateway.adminLogin('a@example.test', 'senha-ficticia', '203.0.113.5')
})

function moderationMocks(overrides = {}) {
  class ModerationError extends Error { constructor(status, message) { super(message); this.status = status } }
  return {
    '@/lib/partnerAuth': { readPartnerSession: async () => ({ userId: 'uid', email: 'a@example.test', programId: 'pid', portalSlug: 'clinic', sessionVersion: 1, mfaVerified: true }), samePartnerOrigin: () => true },
    '@/lib/adminAuth': { verifyAdminSessionToken: async () => ({ valid: true, email: 'a@example.test', role: 'admin' }) },
    '@/lib/gateway': { ModerationError, moderationFetch: async () => ({ success: true }) },
    '@/lib/rate-limiter': { getClientIp: () => '203.0.113.9', checkRateLimit: () => ({ allowed: true }) },
    ...overrides,
  }
}

test('denúncias validam filtros e paginação antes de consultar o gateway', async () => {
  const calls = []
  const mocks = moderationMocks()
  mocks['@/lib/gateway'].moderationFetch = async (email, path) => { calls.push({ email, path }); return { data: [], has_more: false } }
  const route = load('src/lib/moderation-route.ts', mocks)
  for (const query of ['status=deleted', 'limit=0', 'limit=101', 'offset=-1', 'offset=1.5', 'offset=NaN']) {
    assert.equal((await route.moderationRoute(new Request('http://localhost?' + query), 'reports')).status, 422)
  }
  assert.equal(calls.length, 0)
  const response = await route.moderationRoute(new Request('http://localhost?status=removed&limit=20&offset=40&email=forged'), 'reports')
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(calls, [{ email: 'a@example.test', path: '/api/admin/social-reports?status=removed&limit=20&offset=40' }])
})

test('revisão encaminha apenas a ação permitida e a identidade da sessão', async () => {
  const calls = []
  const id = '00000000-0000-0000-0000-000000000001'
  const mocks = moderationMocks()
  mocks['@/lib/gateway'].moderationFetch = async (email, path, init) => { calls.push({ email, path, body: JSON.parse(init.body) }); return { success: true } }
  const route = load('src/lib/moderation-route.ts', mocks)
  const request = body => new Request('http://localhost', { method: 'POST', body: JSON.stringify(body) })
  for (const [reportId, body] of [[id, { action: 'delete_account' }], ['../delete-user-data', { action: 'dismiss' }], [id, []], [id, null]]) {
    assert.equal((await route.moderationRoute(request(body), 'report-action', reportId)).status, 422)
  }
  assert.equal(calls.length, 0)
  for (const action of ['dismiss', 'remove_post']) {
    assert.equal((await route.moderationRoute(request({ action, reviewed_by: 'forged', post_id: 'other' }), 'report-action', id)).status, 200)
    assert.deepEqual(calls.at(-1), { email: 'a@example.test', path: `/api/admin/social-reports/${id}/action`, body: { action } })
  }
})

test('rotas de denúncias exigem sessão administrativa e preservam falhas do gateway', async () => {
  const mocks = moderationMocks()
  let calls = 0
  mocks['@/lib/gateway'].moderationFetch = async () => { calls++; throw new mocks['@/lib/gateway'].ModerationError(409, 'Denúncia já revisada.') }
  for (const [session, expected] of [[{ valid: false }, 401], [{ valid: true, email: 'viewer@example.test', role: 'viewer' }, 403]]) {
    mocks['@/lib/adminAuth'].verifyAdminSessionToken = async () => session
    const route = load('src/lib/moderation-route.ts', mocks)
    assert.equal((await route.moderationRoute(new Request('http://localhost'), 'reports')).status, expected)
    assert.equal((await route.moderationRoute(new Request('http://localhost', { method: 'POST', body: '{}' }), 'report-action')).status, expected)
  }
  assert.equal(calls, 0)
  mocks['@/lib/adminAuth'].verifyAdminSessionToken = async () => ({ valid: true, email: 'a@example.test', role: 'admin' })
  const response = await load('src/lib/moderation-route.ts', mocks).moderationRoute(new Request('http://localhost'), 'reports')
  assert.equal(response.status, 409)
  assert.equal((await response.json()).detail, 'Denúncia já revisada.')
  assert.equal(response.headers.get('cache-control'), 'no-store')
})

test('handlers do mural resolvem params e usam a operação administrativa correta', async () => {
  const calls = []
  const mocks = { '@/lib/moderation-route': { moderationRoute: async (...args) => { calls.push(args); return Response.json({ success: true }) } } }
  const request = new Request('http://localhost')
  await load('src/app/api/admin/social-reports/route.ts', mocks).GET(request)
  await load('src/app/api/admin/social-reports/[reportId]/action/route.ts', mocks).POST(request, { params: Promise.resolve({ reportId: 'report-id' }) })
  assert.deepEqual(calls.map(call => call.slice(1)), [['reports'], ['report-action', 'report-id']])
})

test('moderação recusa UID inválido, IP inválido e duração fora do contrato', async () => {
  let called = 0
  const mocks = moderationMocks()
  mocks['@/lib/gateway'].moderationFetch = async () => { called++; return {} }
  const route = load('src/lib/moderation-route.ts', mocks)
  for (const [operation, body] of [
    ['restriction', { userId: 'email@example.test', level: 'no-sync', reason: 'Teste' }],
    ['ips', { ip: 'unknown', reason: 'Teste' }],
    ['ips', { ip: '203.0.113.5', reason: 'Teste', minutes: 0 }],
    ['ips', { ip: '203.0.113.5', reason: 'Teste', minutes: 99999 }],
  ]) {
    const response = await route.moderationRoute(new Request('http://localhost/api/admin/test', { method: 'POST', body: JSON.stringify(body) }), operation)
    assert.equal(response.status, 422)
  }
  assert.equal(called, 0)
})

test('exclusão exige UID redigitado e checkbox e encaminha apenas userId', async () => {
  let called = 0
  const mocks = moderationMocks()
  mocks['@/lib/gateway'].moderationFetch = async (email, path, init) => {
    called++; assert.equal(email, 'a@example.test'); assert.equal(path, '/api/admin/delete-user-data')
    assert.deepEqual(JSON.parse(init.body), { userId: 'uid_teste' }); return { deleted: true, storageCleanupPending: true }
  }
  const route = load('src/lib/moderation-route.ts', mocks)
  for (const body of [{ userId: 'uid_teste' }, { userId: 'uid_teste', confirmUid: 'outro', acknowledged: true }]) {
    assert.equal((await route.moderationRoute(new Request('http://localhost', { method: 'POST', body: JSON.stringify(body) }), 'delete')).status, 422)
  }
  const response = await route.moderationRoute(new Request('http://localhost', { method: 'POST', body: JSON.stringify({ userId: 'uid_teste', confirmUid: 'uid_teste', acknowledged: true }) }), 'delete')
  assert.equal(response.status, 200); assert.equal((await response.json()).storageCleanupPending, true); assert.equal(called, 1)
})

test('moderação falha fechada sem token e sem role administrativa', async () => {
  const mocks = moderationMocks()
  const token = process.env.SERVICE_TOKEN
  process.env.SERVICE_TOKEN = ''
  try { assert.equal((await load('src/lib/moderation-route.ts', mocks).moderationRoute(new Request('http://localhost'), 'ips')).status, 503) }
  finally { process.env.SERVICE_TOKEN = token }
  mocks['@/lib/adminAuth'].verifyAdminSessionToken = async () => ({ valid: true, email: 'a@example.test', role: 'viewer' })
  assert.equal((await load('src/lib/moderation-route.ts', mocks).moderationRoute(new Request('http://localhost'), 'ips')).status, 403)
})

test('proxy de moderação assina identidade e preserva detail sem stack', async () => {
  const crypto = require('crypto')
  const gateway = load('src/lib/gateway.ts', {}, async (url, init) => {
    assert.equal(init.headers.Authorization, `Bearer ${process.env.SERVICE_TOKEN}`)
    const [payload, signature] = init.headers['X-Admin-Identity'].split('.')
    assert.equal(signature, crypto.createHmac('sha256', process.env.SERVICE_TOKEN).update(payload).digest('hex'))
    const identity = JSON.parse(Buffer.from(payload, 'base64url').toString())
    assert.equal(identity.path, '/api/admin/blocked-ips/check')
    assert.equal(identity.email, 'a@example.test')
    return Response.json({ detail: 'IP inválido.' }, { status: 422 })
  })
  await assert.rejects(gateway.moderationFetch('a@example.test', '/api/admin/blocked-ips/check?ip=unknown'), error => error.status === 422 && error.message === 'IP inválido.')
})

process.env.ADMIN_SESSION_SECRET = 'segredo-ficticio-exclusivo-dos-testes-00000000'
process.env.SERVICE_TOKEN = 'servico-ficticio-exclusivo-dos-testes'

function load(file, mocks = {}, fetchMock = global.fetch) {
  const filename = path.join(__dirname, file)
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText
  const testModule = { exports: {} }
  const context = { module: testModule, exports: testModule.exports, require: id => id in mocks ? mocks[id] : require(id), process, Buffer, Date, TextEncoder, console, setTimeout, clearTimeout, AbortController, AbortSignal, Headers, crypto: require("node:crypto").webcrypto, btoa, atob, Request, Response, URL, URLSearchParams, fetch: fetchMock }
  vm.runInNewContext(source, context, { filename })
  return testModule.exports
}

test('sessões assinadas consultam a versão e falham fechadas', async () => {
  const auth = load('src/lib/adminAuth.ts', { '@/lib/gateway': { adminSessionValid: async (email, version) => email === 'a@example.test' && version === 2 } })
  const valid = auth.generateAdminSessionToken('a@example.test', 'admin', 2)
  assert.equal((await auth.verifyAdminSessionToken(`Bearer ${valid}`)).valid, true)
  const old = auth.generateAdminSessionToken('a@example.test', 'admin', 1)
  assert.equal((await auth.verifyAdminSessionToken(`Bearer ${old}`)).valid, false)
  assert.equal((await auth.verifyAdminSessionToken(`Bearer ${valid}x`)).valid, false)
  const offline = load('src/lib/adminAuth.ts', { '@/lib/gateway': { adminSessionValid: async () => { throw Error('offline') } } })
  assert.equal((await offline.verifyAdminSessionToken(`Bearer ${valid}`)).valid, false)
})

test('antirrobô exige cookie e estrutura válidos e vincula a finalidade', async () => {
  let called = 0
  const mocks = { 'next/headers': { cookies: async () => ({ get: () => ({ value: 'a'.repeat(64) }) }) }, '@/lib/gateway': { nativeChallenge: async (action, payload) => {
    called++; assert.equal(action, 'verify'); assert.equal(payload.purpose, 'reset'); assert.equal(payload.binding.length, 64); return { success: true }
  } } }
  const lib = load('src/lib/native-antibot.ts', mocks)
  assert.equal(await lib.verifyNativeChallenge(null, 'reset'), false)
  assert.equal(await lib.verifyNativeChallenge({ id: 'a'.repeat(32), answer: Infinity }, 'reset'), false)
  assert.equal(await lib.verifyNativeChallenge({ id: 'a'.repeat(32), answer: 100 }, 'reset'), true)
  assert.equal(called, 1)
  mocks['next/headers'] = { cookies: async () => ({ get: () => undefined }) }
  assert.equal(await load('src/lib/native-antibot.ts', mocks).verifyNativeChallenge({ id: 'a'.repeat(32), answer: 100 }, 'reset'), false)
})

test('recuperação nunca chama o gateway sem antirrobô', async () => {
  let changed = false
  const route = load('src/app/api/auth/password-reset/route.ts', {
    '@/lib/gateway': { resetAdminPassword: async () => { changed = true } },
    '@/lib/native-antibot': { verifyNativeChallenge: async () => false, challengeFailure: { success: false } },
    '@/lib/rate-limiter': { getClientIp: () => 'test', checkRateLimit: () => ({ allowed: true }) },
  })
  const response = await route.POST(new Request('http://localhost/api/auth/password-reset', { method: 'POST', body: JSON.stringify({ email: 'a@example.test', password: 'senha-segura', masterTotpCode: '123456' }) }))
  assert.equal(response.status, 403)
  assert.equal(changed, false)
})

test('desafio entrega PNG sem expor coordenada de resposta', async () => {
  let stored
  const route = load('src/app/api/auth/challenge/route.ts', {
    'next/headers': { cookies: async () => ({ get: () => undefined }) },
    '@/lib/gateway': { nativeChallenge: async (action, payload) => { stored = payload; return { success: true } } },
    '@/lib/native-antibot': { CHALLENGE_COOKIE: 'braga_challenge_binding' },
    '@/lib/rate-limiter': { getClientIp: () => 'test', checkRateLimit: () => ({ allowed: true }) },
  })
  const response = await route.POST(new Request('http://localhost/api/auth/challenge', { method: 'POST', body: JSON.stringify({ purpose: 'login' }) }))
  assert.equal(response.status, 200)
  const data = await response.json()
  assert.equal('answer' in data, false)
  assert.equal('binding' in data, false)
  // Faixa 70–239: fim (260) e inicio (0) do slider nunca sao resposta valida.
  assert.ok(stored.answer >= 70 && stored.answer <= 239)
  assert.match(data.image, /^data:image\/png;base64,/)
  assert.match(response.headers.get('set-cookie'), /HttpOnly/i)
  assert.equal(response.headers.get('cache-control'), 'no-store')
})

test('cliente TOTP envia declaração assinada de identidade em header separado', async () => {
  let observed
  const gateway = load('src/lib/gateway.ts', {}, async (url, init) => { observed = { url, init }; return { ok: true, json: async () => ({ success: true, enabled: true, recoveryLeft: 8 }) } })
  await gateway.totpStatus('a@example.test')
  const [encoded, signature] = observed.init.headers['X-Admin-Identity'].split('.')
  const data = JSON.parse(Buffer.from(encoded, 'base64url'))
  assert.equal(data.email, 'a@example.test')
  assert.equal(data.path, '/api/admin/totp/status')
  assert.equal(signature.length, 64)
  assert.equal(observed.init.headers.Authorization, `Bearer ${process.env.SERVICE_TOKEN}`)
})

test('segundo passo do login não cobra um novo desafio antirrobô', async () => {
  let challengeConsulted = false
  const route = load('src/app/api/auth/login-step2/route.ts', {
    '@/lib/api-utils': { getErrorMessage: () => 'erro' },
    '@/lib/adminAuth': { generateAdminSessionToken: () => 'token-ficticio' },
    '@/lib/gateway': { loginStep2: async () => null },
    '@/lib/rate-limiter': { getClientIp: () => 'test', checkRateLimit: () => ({ allowed: true }) },
    '@/lib/native-antibot': { verifyNativeChallenge: async () => { challengeConsulted = true; return false }, challengeFailure: { success: false } },
  })
  const response = await route.POST(new Request('http://localhost/api/auth/login-step2', { method: 'POST', body: JSON.stringify({ email: 'a@example.test', password: 'senha-segura', totpCode: '123456' }) }))
  assert.equal(response.status, 401)
  assert.equal(challengeConsulted, false)
})

test('check do desafio exige cookie de vínculo antes de chamar o gateway', async () => {
  let consulted = false
  const route = load('src/app/api/auth/challenge/check/route.ts', {
    '@/lib/native-antibot': { challengeBinding: async () => null },
    '@/lib/gateway': { nativeChallenge: async () => { consulted = true; return { success: true } } },
    '@/lib/rate-limiter': { getClientIp: () => 'test', checkRateLimit: () => ({ allowed: true }) },
  })
  const response = await route.POST(new Request('http://localhost/api/auth/challenge/check', { method: 'POST', body: JSON.stringify({ id: 'a'.repeat(32), answer: 100, purpose: 'login' }) }))
  assert.equal(response.status, 403)
  assert.equal(consulted, false)
})

test('check do desafio valida a tentativa e devolve a precisão', async () => {
  const mocks = {
    '@/lib/native-antibot': { challengeBinding: async () => 'hash-vinculo' },
    '@/lib/rate-limiter': { getClientIp: () => 'test', checkRateLimit: () => ({ allowed: true }) },
  }
  let observed
  const route = load('src/app/api/auth/challenge/check/route.ts', {
    ...mocks,
    '@/lib/gateway': { nativeChallenge: async (action, payload) => { observed = { action, payload }; return { success: true, precision: 96 } } },
  })
  const response = await route.POST(new Request('http://localhost/api/auth/challenge/check', { method: 'POST', body: JSON.stringify({ id: 'a'.repeat(32), answer: 121, purpose: 'login' }) }))
  assert.equal(response.status, 200)
  const data = await response.json()
  assert.equal(data.success, true)
  assert.equal(data.precision, 96)
  assert.equal(observed.action, 'check')
  assert.equal(observed.payload.answer, 121)
  assert.equal(observed.payload.binding, 'hash-vinculo')

  const invalida = load('src/app/api/auth/challenge/check/route.ts', { ...mocks, '@/lib/gateway': { nativeChallenge: async () => { throw new Error('nao deveria ser chamado') } } })
  for (const tentativa of [
    { id: 'a'.repeat(32), answer: 261, purpose: 'login' },
    { id: 'curto', answer: 100, purpose: 'login' },
    { id: 'a'.repeat(32), answer: 100, purpose: 'outro' },
    null,
  ]) {
    const resposta = await invalida.POST(new Request('http://localhost/api/auth/challenge/check', { method: 'POST', body: JSON.stringify(tentativa) }))
    assert.equal(resposta.status, 400)
  }
})
const trusted = () => ({ getClientIp: () => 'unknown', checkRateLimit: () => ({ allowed: true }) })
const security = () => ({ isIpBlocked: async () => false, recordHit: async () => ({ banned: false }) })

test('exclusão exige sessão com identidade e delega toda a operação ao gateway', async () => {
  let deleted
  const mocks = moderationMocks()
  mocks['@/lib/adminAuth'].verifyAdminSessionToken = async () => ({ valid: false })
  mocks['@/lib/gateway'].moderationFetch = async (email, path, init) => {
    deleted = [JSON.parse(init.body).userId, email]
    return { success: true, deleted: true, storageCleanupPending: false }
  }
  const request = () => new Request('http://localhost/api/admin/delete-user-data', {method:'POST',body:JSON.stringify({userId:'firebase-uid',confirmUid:'firebase-uid',acknowledged:true})})
  const routeMocks = () => ({ '@/lib/moderation-route': load('src/lib/moderation-route.ts', mocks) })
  assert.equal((await load('src/app/api/admin/delete-user-data/route.ts',routeMocks()).POST(request())).status,401)
  assert.equal(deleted,undefined)
  mocks['@/lib/adminAuth'].verifyAdminSessionToken = async () => ({valid:true,email:'admin@example.test',role:'admin'})
  assert.equal((await load('src/app/api/admin/delete-user-data/route.ts',routeMocks()).POST(request())).status,200)
  assert.deepEqual(deleted,['firebase-uid','admin@example.test'])
  mocks['@/lib/gateway'].moderationFetch = async () => ({success:false,deleted:true,storageCleanupPending:true})
  const response = await load('src/app/api/admin/delete-user-data/route.ts',routeMocks()).POST(request())
  assert.equal(response.status,200)
  assert.equal((await response.json()).storageCleanupPending,true)
})

test('observar um IP não cria ban; excesso mantém defesa local sem ação administrativa anônima',async () => {
  let bans=0
  const lib=load('src/lib/security.ts',{'@/lib/gateway':{
    checkBlockedIp:async () => false,blockIp:async (_ip,_reason,minutes) => {assert.equal(minutes,60);bans++},unblockIp:async () => {},
  }})
  await lib.recordHit('203.0.113.10','/api/auth/login')
  assert.equal(bans,0)
  assert.equal(await lib.isIpBlocked('203.0.113.10'),false)
  for(let i=1;i<121;i++) await lib.recordHit('203.0.113.10','/api/auth/login')
  assert.equal(bans,0)
  assert.equal(await lib.isIpBlocked('203.0.113.10'),true)
})

test('indisponibilidade ou timeout do gateway faz isIpBlocked falhar fechado', async () => {
  let mode = 'offline'
  const lib = load('src/lib/security.ts', {
    '@/lib/gateway': {
      checkBlockedIp: async () => {
        if (mode === 'offline') throw new Error('gateway offline')
        if (mode === 'timeout') {
          const error = new Error('aborted')
          error.name = 'AbortError'
          throw error
        }
        return false
      },
      blockIp: async () => {},
      unblockIp: async () => {},
    },
  })
  const ip = '203.0.113.77'
  assert.equal(await lib.isIpBlocked(ip), true)
  mode = 'timeout'
  assert.equal(await lib.isIpBlocked(ip), true)
  // IPs não identificáveis nunca são baníveis, mesmo com o gateway fora.
  assert.equal(await lib.isIpBlocked('unknown'), false)
  assert.equal(await lib.isIpBlocked('127.0.0.1'), false)
  // A falha não entra no cache: com o gateway de volta o IP é reavaliado.
  mode = 'online'
  assert.equal(await lib.isIpBlocked(ip), false)
})

test('login não consulta credenciais quando a checagem de IP falha', async () => {
  let adminLoginCalled = false
  const security = load('src/lib/security.ts', {
    '@/lib/gateway': {
      checkBlockedIp: async () => { throw new Error('gateway indisponível') },
      blockIp: async () => {},
      unblockIp: async () => {},
    },
  })
  const route = load('src/app/api/auth/login-step1/route.ts', {
    '@/lib/api-utils': { getErrorMessage: () => 'erro' },
    '@/lib/adminAuth': { generateAdminSessionToken: () => 'token-ficticio' },
    '@/lib/gateway': { adminLogin: async () => { adminLoginCalled = true; return null } },
    '@/lib/rate-limiter': { getClientIp: () => '203.0.113.88', checkRateLimit: () => ({ allowed: true }) },
    '@/lib/native-antibot': { verifyNativeChallenge: async () => true, challengeFailure: { success: false } },
    '@/lib/security': security,
  })
  const response = await route.POST(new Request('http://localhost/api/auth/login-step1', {
    method: 'POST',
    body: JSON.stringify({ email: 'a@example.test', password: 'senha-ficticia', antiBot: { id: 'a'.repeat(32), answer: 1 } }),
  }))
  assert.equal(response.status, 403)
  assert.equal(adminLoginCalled, false)
})

test('headers de IP só são usados com prova do proxy configurado',() => {
  process.env.PORTAL_TRUSTED_IP_HEADER='cf-connecting-ip'
  process.env.PORTAL_PROXY_PROOF='prova-ficticia-de-proxy-exclusiva-000000000'
  const lib=load('src/lib/rate-limiter.ts')
  const request=proof => new Request('http://localhost',{headers:{'cf-connecting-ip':'203.0.113.5',...(proof?{'x-portal-proxy-proof':proof}:{})}})
  assert.equal(lib.getClientIp(request()),'unknown')
  assert.equal(lib.getClientIp(request('forjada')),'unknown')
  assert.equal(lib.getClientIp(request(process.env.PORTAL_PROXY_PROOF)),'203.0.113.5')
  delete process.env.PORTAL_TRUSTED_IP_HEADER
  delete process.env.PORTAL_PROXY_PROOF
})

test('cliente de feedback encaminha token Firebase e só confirma o id persistido',async () => {
  let observed
  const payload={id:'e4fbbbf7-501f-4aeb-965e-554c47ce1de0',userId:'usuario',category:'bug',message:'relato'}
  const client=load('src/lib/gateway.ts',{},async (url,init) => {
    observed={url,init};return {ok:true,json:async () => ({status:'success',persisted:true,id:payload.id})}
  })
  assert.equal((await client.createFeedback(payload,'firebase-ficticio')).id,payload.id)
  assert.equal(observed.init.headers.Authorization,'Bearer firebase-ficticio')
  assert.match(observed.url,/\/api\/sync\/feedback$/)
  const offline=load('src/lib/gateway.ts',{},async () => ({ok:true,json:async () => ({status:'offline_mode'})}))
  await assert.rejects(offline.createFeedback(payload,'firebase-ficticio'),/persistência/)
})

test('criação de feedback sem token não chega ao gateway',async () => {
  let calls=0
  const route=load('src/app/api/feedback/route.ts',{
    '@/lib/api-utils':{getErrorMessage:error => String(error)}, '@/lib/gateway':{createFeedback:async () => {calls++}},
    '@/lib/feedback':{},'@/lib/adminAuth':{},'@/lib/rate-limiter':trusted(),'@/lib/security':security(),
  })
  const response=await route.POST(new Request('http://localhost/api/feedback',{method:'POST',body:JSON.stringify({category:'bug',message:'relato'})}))
  assert.equal(response.status,401)
  assert.equal(calls,0)
})

test('prioridade alta conserva filtros de categoria, status e busca',async () => {
  let observed
  const item={id:'1',category:'bug',message:'queda',title:null,status:'novo',createdAt:new Date().toISOString(),isHighPriority:true}
  const route=load('src/app/api/feedback/route.ts',{
    '@/lib/api-utils':{getErrorMessage:error => String(error)},'@/lib/gateway':{},
    '@/lib/feedback':{readFeedbacks:async filters => {observed=filters;return [item]}},
    '@/lib/adminAuth':{verifyAdminSessionToken:async () => ({valid:true})},'@/lib/rate-limiter':trusted(),'@/lib/security':security(),
  })
  const response=await route.GET(new Request('http://localhost/api/feedback?priority=high&category=bug&status=novo&search=queda'))
  assert.equal(response.status,200)
  assert.equal(observed.category,'bug')
  assert.equal(observed.status,'novo')
  assert.equal(observed.search,'queda')
  assert.equal((await response.json()).pagination.total,1)
})

test('ações de bloqueio utilizam rotas canônicas do gateway',async () => {
  const calls=[]
  const client=load('src/lib/gateway.ts',{},async (url,init) => {calls.push({url,init});return {ok:true,json:async () => ({success:true,blocked:false})}})
  await client.blockIp('203.0.113.5','teste',60,'admin@example.test')
  await client.unblockIp('203.0.113.5','admin@example.test')
  await client.checkBlockedIp('203.0.113.5')
  assert.match(calls[0].url,/\/api\/admin\/blocked-ips$/)
  assert.equal(JSON.parse(calls[0].init.body).minutes,60)
  assert.match(calls[1].url,/\/api\/admin\/blocked-ips\/203.0.113.5$/)
  assert.equal(calls[1].init.method,'DELETE')
  assert.match(calls[2].url,/\/api\/admin\/blocked-ips\/check\?ip=/)
})

test('editorial exige sessão e limita os caminhos à API editorial', async () => {
  let calls = 0
  const mocks = moderationMocks()
  mocks['@/lib/gateway'].moderationFetch = async () => { calls++; return {} }
  const route = load('src/app/api/admin/editorial/[[...path]]/route.ts', mocks)
  for (const path of [['..', 'delete-user-data'], ['articles', 'outro-id'], ['other']]) {
    const response = await route.GET(new Request('http://localhost'), { params: Promise.resolve({ path }) })
    assert.equal(response.status, 404)
  }
  assert.equal(calls, 0)
  mocks['@/lib/adminAuth'].verifyAdminSessionToken = async () => ({ valid: false })
  const denied = load('src/app/api/admin/editorial/[[...path]]/route.ts', mocks)
  assert.equal((await denied.GET(new Request('http://localhost'), { params: Promise.resolve({ path: ['articles'] }) })).status, 401)
})

test('editorial encaminha identidade da sessão e preserva recusa de publicação', async () => {
  const mocks = moderationMocks()
  mocks['@/lib/gateway'].moderationFetch = async (email, path, init) => {
    assert.equal(email, 'a@example.test')
    assert.equal(path, '/api/admin/editorial/articles/00000000-0000-0000-0000-000000000000')
    assert.deepEqual(JSON.parse(init.body), { version: 2, action: 'publish' })
    throw new mocks['@/lib/gateway'].ModerationError(403, 'Somente publicadores podem publicar.')
  }
  const route = load('src/app/api/admin/editorial/[[...path]]/route.ts', mocks)
  const response = await route.POST(new Request('http://localhost', { method: 'POST', body: JSON.stringify({ version: 2, action: 'publish' }) }), { params: Promise.resolve({ path: ['articles', '00000000-0000-0000-0000-000000000000'] }) })
  assert.equal(response.status, 403)
  assert.equal((await response.json()).message, 'Somente publicadores podem publicar.')
})

test('limites globais validam faixas, autenticam operador e encaminham apenas campos permitidos', async () => {
  const calls = []
  const mocks = moderationMocks()
  mocks['@/lib/gateway'].moderationFetch = async (email, path, init) => {
    calls.push({ email, path, method: init?.method, body: init?.body ? JSON.parse(init.body) : null })
    return { success: true, limits: { defaultClinicSeatLimit: 15, b2cAiDailyQuota: 25 } }
  }
  const route = load('src/lib/b2b-limits-route.ts', mocks)

  const getRes = await route.b2bLimitsRoute(new Request('http://localhost/api/admin/limits'), 'limits')
  assert.equal(getRes.status, 200)
  assert.equal(getRes.headers.get('cache-control'), 'no-store')
  assert.deepEqual(calls[0], { email: 'a@example.test', path: '/api/admin/limits', method: 'GET', body: null })

  for (const invalid of [
    { defaultClinicSeatLimit: 0, b2cAiDailyQuota: 25, b2bAiMonthlyPilotQuota: 30, b2bAiDailyThreadLimit: 15 },
    { defaultClinicSeatLimit: 10, b2cAiDailyQuota: -1, b2bAiMonthlyPilotQuota: 30, b2bAiDailyThreadLimit: 15 },
    { defaultClinicSeatLimit: 10, b2cAiDailyQuota: 25, b2bAiMonthlyPilotQuota: 30, b2bAiDailyThreadLimit: 0 },
  ]) {
    const res = await route.b2bLimitsRoute(
      new Request('http://localhost/api/admin/limits', { method: 'PATCH', body: JSON.stringify(invalid) }),
      'limits',
    )
    assert.equal(res.status, 422)
  }
  assert.equal(calls.length, 1)

  const patchRes = await route.b2bLimitsRoute(
    new Request('http://localhost/api/admin/limits', {
      method: 'PATCH',
      body: JSON.stringify({
        defaultClinicSeatLimit: 15,
        b2cAiDailyQuota: 20,
        b2bAiMonthlyPilotQuota: 40,
        b2bAiDailyThreadLimit: 12,
        reason: 'Ajuste teste aberto',
        forgedField: 'ignored',
      }),
    }),
    'limits',
  )
  assert.equal(patchRes.status, 200)
  assert.deepEqual(calls[1], {
    email: 'a@example.test',
    path: '/api/admin/limits',
    method: 'PATCH',
    body: {
      defaultClinicSeatLimit: 15,
      b2cAiDailyQuota: 20,
      b2bAiMonthlyPilotQuota: 40,
      b2bAiDailyThreadLimit: 12,
      reason: 'Ajuste teste aberto',
    },
  })
})

test('gestão de clínicas B2B valida UUID/ação, impõe reviewer da sessão e aceita update_limits', async () => {
  const calls = []
  const programId = '00000000-0000-0000-0000-000000000042'
  const mocks = moderationMocks()
  mocks['@/lib/gateway'].moderationFetch = async (email, path, init) => {
    calls.push({ email, path, method: init?.method, body: init?.body ? JSON.parse(init.body) : null })
    return { success: true, programs: [] }
  }
  const route = load('src/lib/b2b-limits-route.ts', mocks)

  assert.equal((await route.b2bLimitsRoute(new Request('http://localhost?status=INVALID'), 'programs')).status, 422)
  const listRes = await route.b2bLimitsRoute(new Request('http://localhost?status=approved&limit=25&offset=0'), 'programs')
  assert.equal(listRes.status, 200)
  assert.equal(calls[0].path, '/api/admin/b2b/programs?limit=25&offset=0&status=APPROVED')

  for (const [id, body] of [
    ['../evil', { action: 'update_limits', seatLimit: 20 }],
    [programId, { action: 'update_limits' }],
    [programId, { action: 'suspend', note: 'curt' }],
    [programId, { action: 'update_limits', seatLimit: 0 }],
  ]) {
    const res = await route.b2bLimitsRoute(
      new Request('http://localhost', { method: 'POST', body: JSON.stringify(body) }),
      'program-review',
      id,
    )
    assert.equal(res.status, 422)
  }

  const updateRes = await route.b2bLimitsRoute(
    new Request('http://localhost', {
      method: 'POST',
      body: JSON.stringify({
        action: 'update_limits',
        reviewer: 'forged@evil.test',
        seatLimit: 30,
        invitePaused: true,
        aiPaused: false,
        aiMonthlyQuotaOverride: null,
      }),
    }),
    'program-review',
    programId,
  )
  assert.equal(updateRes.status, 200)
  assert.deepEqual(calls.at(-1), {
    email: 'a@example.test',
    path: `/api/admin/b2b/programs/${programId}/review`,
    method: 'POST',
    body: {
      action: 'update_limits',
      reviewer: 'a@example.test',
      seatLimit: 30,
      invitePaused: true,
      aiPaused: false,
      clearAiMonthlyQuotaOverride: true,
    },
  })
})

test('handlers de limites e clínicas encaminham corretamente e falham fechados sem role admin', async () => {
  const calls = []
  const mocks = { '@/lib/b2b-limits-route': { b2bLimitsRoute: async (...args) => { calls.push(args.slice(1)); return Response.json({ success: true }) } } }
  const req = new Request('http://localhost')
  await load('src/app/api/admin/limits/route.ts', mocks).GET(req)
  await load('src/app/api/admin/limits/route.ts', mocks).PATCH(req)
  await load('src/app/api/admin/b2b/programs/route.ts', mocks).GET(req)
  await load('src/app/api/admin/b2b/programs/[programId]/review/route.ts', mocks).POST(req, { params: Promise.resolve({ programId: 'pid-1' }) })
  assert.deepEqual(calls, [['limits'], ['limits'], ['programs'], ['program-review', 'pid-1']])

  const deniedMocks = moderationMocks({
    '@/lib/adminAuth': { verifyAdminSessionToken: async () => ({ valid: true, email: 'v@example.test', role: 'viewer' }) },
  })
  const deniedRoute = load('src/lib/b2b-limits-route.ts', deniedMocks)
  assert.equal((await deniedRoute.b2bLimitsRoute(new Request('http://localhost'), 'limits')).status, 403)
})

test('rotas /api/parceiro/* falham fechadas sem sessão do parceiro ou SERVICE_TOKEN', async () => {
  const prevToken = process.env.SERVICE_TOKEN
  process.env.SERVICE_TOKEN = 'partner-test-secret'
  try {
    for (const [session, expected] of [
      [null, 401],
      [{ mfaVerified: false }, 403],
    ]) {
      const mocks = moderationMocks({
        '@/lib/partnerAuth': { readPartnerSession: async () => session, samePartnerOrigin: () => true },
      })
      const pgw = load('src/lib/partner-gateway.ts', mocks)
      const route = load('src/app/api/parceiro/program/route.ts', { '@/lib/partner-gateway': pgw })
      const res = await route.GET(new Request('http://localhost/api/parceiro/program'))
      assert.equal(res.status, expected)
      assert.equal(res.headers.get('cache-control'), 'no-store')
    }

    process.env.SERVICE_TOKEN = ''
    const pgwNoSecret = load('src/lib/partner-gateway.ts', moderationMocks())
    const routeNoSecret = load('src/app/api/parceiro/program/route.ts', { '@/lib/partner-gateway': pgwNoSecret })
    assert.equal((await routeNoSecret.GET(new Request('http://localhost'))).status, 503)
  } finally {
    process.env.SERVICE_TOKEN = prevToken
  }
})

test('rota /api/parceiro/program/logo exige sessão do parceiro e SERVICE_TOKEN', async () => {
  const prevToken = process.env.SERVICE_TOKEN
  process.env.SERVICE_TOKEN = 'partner-test-secret'
  try {
    for (const [session, expected] of [
      [null, 401],
      [{ mfaVerified: false }, 403],
    ]) {
      const mocks = moderationMocks({
        '@/lib/partnerAuth': { readPartnerSession: async () => session, samePartnerOrigin: () => true },
      })
      const pgw = load('src/lib/partner-gateway.ts', mocks)
      const route = load('src/app/api/parceiro/program/logo/route.ts', {
        '@/lib/partner-gateway': pgw,
      })
      const res = await route.GET(new Request('http://localhost/api/parceiro/program/logo'))
      assert.equal(res.status, expected)
      assert.equal(res.headers.get('cache-control'), 'no-store')
    }

    process.env.SERVICE_TOKEN = ''
    const pgwNoSecret = load('src/lib/partner-gateway.ts', moderationMocks())
    const routeNoSecret = load('src/app/api/parceiro/program/logo/route.ts', {
      '@/lib/partner-gateway': pgwNoSecret,
    })
    assert.equal((await routeNoSecret.GET(new Request('http://localhost'))).status, 503)
  } finally {
    process.env.SERVICE_TOKEN = prevToken
  }
})

test('partnerFetch bloqueia rotas admin e assina X-Partner-Identity no escopo do parceiro', async () => {
  const crypto = require('crypto')
  const prevToken = process.env.SERVICE_TOKEN
  process.env.SERVICE_TOKEN = 'partner-test-secret'
  const called = []
  try {
    const pgw = load(
      'src/lib/partner-gateway.ts',
      moderationMocks(),
      async (url, init) => {
        called.push({ url, headers: init.headers })
        return { ok: true, json: async () => ({ participants: [] }) }
      },
    )
    await assert.rejects(
      () => pgw.partnerFetch({ email: 'a@example.test', mfaVerified: true }, '/api/admin/b2b/programs'),
      (err) => err.status === 403,
    )
    assert.equal(called.length, 0)

    await pgw.partnerFetch({ email: 'a@example.test', mfaVerified: true }, '/api/internal/partner-web/participants?limit=10')
    assert.equal(called.length, 1)
    assert.match(called[0].url, /\/api\/internal\/partner-web\/participants\?limit=10$/)
    const [encoded, sig] = called[0].headers['X-Partner-Identity'].split('.')
    assert.equal(sig, crypto.createHmac('sha256', 'partner-test-secret').update(encoded).digest('hex'))
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString())
    assert.equal(payload.path, '/api/internal/partner-web/participants')
    assert.equal(payload.email, 'a@example.test')

    const msgRoute = load('src/app/api/parceiro/participants/[patientId]/messages/route.ts', {
      '@/lib/partner-gateway': pgw,
    })
    const badRes = await msgRoute.GET(new Request('http://localhost'), {
      params: Promise.resolve({ patientId: '../admin' }),
    })
    assert.equal(badRes.status, 422)
  } finally {
    process.env.SERVICE_TOKEN = prevToken
  }
})

test('rotas de vídeo LiveKit, documentos E2EE e lembretes validam sessão e parâmetros', async () => {
  const prevToken = process.env.SERVICE_TOKEN
  process.env.SERVICE_TOKEN = 'partner-test-secret'
  const called = []
  try {
    const pgw = load(
      'src/lib/partner-gateway.ts',
      moderationMocks(),
      async (url) => {
        called.push(url)
        return { ok: true, json: async () => ({ ok: true }) }
      },
    )

    const remRoute = load('src/app/api/parceiro/reminders/route.ts', { '@/lib/partner-gateway': pgw })
    assert.equal((await remRoute.GET(new Request('http://localhost'))).status, 200)
    assert.match(called.at(-1), /\/api\/internal\/partner-web\/reminders$/)

    const docRoute = load('src/app/api/parceiro/documents/[docId]/download-url/route.ts', {
      '@/lib/partner-gateway': pgw,
    })
    assert.equal(
      (await docRoute.GET(new Request('http://localhost'), { params: Promise.resolve({ docId: '../x' }) })).status,
      422,
    )

    const callJoinRoute = load('src/app/api/parceiro/calls/[callId]/join/route.ts', {
      '@/lib/partner-gateway': pgw,
    })
    assert.equal(
      (await callJoinRoute.POST(new Request('http://localhost', { method: 'POST', body: '{}' }), {
        params: Promise.resolve({ callId: 'call-123' }),
      })).status,
      200,
    )
    assert.match(called.at(-1), /\/api\/internal\/partner-web\/calls\/call-123\/join$/)
  } finally {
    process.env.SERVICE_TOKEN = prevToken
  }
})

test('rotas de agendamentos do parceiro validam appointmentId e frontend segue DTO camelCase', async () => {
  const prevToken = process.env.SERVICE_TOKEN
  process.env.SERVICE_TOKEN = 'partner-test-secret'
  const called = []
  try {
    const pgw = load(
      'src/lib/partner-gateway.ts',
      moderationMocks(),
      async (url, init) => {
        called.push({ url, method: init.method, body: init.body ? JSON.parse(init.body) : null })
        return { ok: true, json: async () => ({ appointments: [] }) }
      },
    )

    const listRoute = load('src/app/api/parceiro/appointments/route.ts', {
      '@/lib/partner-gateway': pgw,
    })
    assert.equal(
      (await listRoute.GET(new Request('http://localhost/api/parceiro/appointments?status=CONFIRMED'))).status,
      200,
    )
    assert.match(called.at(-1).url, /\/api\/internal\/partner-web\/appointments\?status=CONFIRMED$/)

    assert.equal(
      (
        await listRoute.POST(
          new Request('http://localhost/api/parceiro/appointments', {
            method: 'POST',
            body: JSON.stringify(['invalido']),
          }),
        )
      ).status,
      422,
    )

    const createPayload = {
      patientUserId: 'patient-1',
      modality: 'REMOTE',
      requestedSlotText: 'Atendimento imediato',
      confirmImmediately: true,
    }
    const createRes = await listRoute.POST(
      new Request('http://localhost/api/parceiro/appointments', {
        method: 'POST',
        body: JSON.stringify(createPayload),
      }),
    )
    assert.equal(createRes.status, 201)
    assert.equal(createRes.headers.get('cache-control'), 'no-store')
    assert.match(called.at(-1).url, /\/api\/internal\/partner-web\/appointments$/)
    assert.equal(called.at(-1).method, 'POST')
    assert.deepEqual(called.at(-1).body, createPayload)

    const patchRoute = load('src/app/api/parceiro/appointments/[appointmentId]/route.ts', {
      '@/lib/partner-gateway': pgw,
    })
    assert.equal(
      (
        await patchRoute.PATCH(
          new Request('http://localhost', { method: 'PATCH', body: JSON.stringify({ status: 'COMPLETED' }) }),
          { params: Promise.resolve({ appointmentId: '../evil' }) },
        )
      ).status,
      422,
    )
    assert.equal(
      (
        await patchRoute.PATCH(
          new Request('http://localhost', { method: 'PATCH', body: JSON.stringify({ status: 'COMPLETED' }) }),
          { params: Promise.resolve({ appointmentId: 'appt-123' }) },
        )
      ).status,
      200,
    )
    assert.match(called.at(-1).url, /\/api\/internal\/partner-web\/appointments\/appt-123$/)
    assert.deepEqual(called.at(-1).body, { status: 'COMPLETED' })

    const agendaSrc = fs.readFileSync(
      path.join(__dirname, 'src/app/(parceiro)/parceiro/agenda/page.tsx'),
      'utf8',
    )
    assert.match(agendaSrc, /\bappointmentId\b/)
    assert.match(agendaSrc, /\bpatientName\b/)
    assert.match(agendaSrc, /\brequestedSlotText\b/)
    assert.match(agendaSrc, /\bscheduledAt\b/)
    assert.match(agendaSrc, /\bpatientNote\b/)
    assert.match(agendaSrc, /\bpartnerNote\b/)
    assert.doesNotMatch(agendaSrc, /\bappt\.id\b/)
    assert.doesNotMatch(agendaSrc, /\bpatientDisplayName\b/)

    const videoSrc = fs.readFileSync(
      path.join(__dirname, 'src/app/(parceiro)/parceiro/video/[appointmentId]/page.tsx'),
      'utf8',
    )
    assert.match(videoSrc, /\bextractVideoSession\b/)
    assert.match(videoSrc, /\/api\/parceiro\/calls\/active/)
    assert.doesNotMatch(videoSrc, /const session = res\.call\b/)
  } finally {
    process.env.SERVICE_TOKEN = prevToken
  }
})

const partnerAuth = () => load('src/lib/partnerAuth.ts')
function tenantRequest(pathname = '/parceiro', token = '', host = 'clinic.bragasaude.online', method = 'GET', challenge = '') {
  const url = 'https://' + host + pathname
  const cookies = ['__Host-braga_partner_session=' + token]
  if (challenge) cookies.push('__Host-braga_partner_challenge=' + challenge)
  const req = new Request(url, { method, headers: { host, origin: 'https://' + host, cookie: cookies.join('; ') } })
  req.nextUrl = new URL(url)
  return req
}
const identity = (mfaVerified, mfaStatus) => ({ userId: 'uid', email: 'owner@example.test', programId: 'pid', portalSlug: 'clinic', sessionVersion: 1, mfaVerified, ...(mfaStatus ? { mfaStatus } : {}), exp: Math.floor(Date.now()/1000)+300 })
test('cookie assinado rejeita adulteração, expiração e cross-tenant', async () => {
  const auth = partnerAuth()
  const token = await auth.signPartnerSession(identity(true))
  assert.equal((await auth.readPartnerSession(tenantRequest('/parceiro', token))).mfaVerified, true)
  for (const req of [tenantRequest('/parceiro', token+'x'), tenantRequest('/parceiro', token, 'other.bragasaude.online'), tenantRequest('/parceiro', await auth.signPartnerSession({ ...identity(true), exp: 1 }))]) assert.equal(await auth.readPartnerSession(req), null)
})
test('middleware isola hosts, sobrescreve slug e aplica hard gate a páginas e APIs', async () => {
  const auth = partnerAuth()
  const middleware = load('src/middleware.ts', { './lib/partnerAuth': auth, './lib/rate-limiter': { getClientIp: () => 'test', isBlocked: () => false, checkRateLimit: () => ({ allowed: true }) } }).middleware
  const pending = await auth.signPartnerSession(identity(false, 'SETUP'))
  const challenge = await auth.signPartnerSession(identity(false, 'CHALLENGE'))
  const verified = await auth.signPartnerSession(identity(true))
  for (const path of ['/dashboard', '/admin/users', '/api/admin/login']) assert.equal((await middleware(tenantRequest(path))).status, 404)
  assert.equal((await middleware(tenantRequest('/parceiro', '', 'admin.bragasaude.online'))).status, 404)
  assert.equal((await middleware(tenantRequest('/dashboard', '', 'admin.bragasaude.online'))).status, 200)
  const denied = await middleware(tenantRequest('/api/parceiro/program', pending))
  assert.equal(denied.status, 403); assert.equal((await denied.json()).detail, 'MFA_REQUIRED')
  assert.match((await middleware(tenantRequest('/entrar', pending, 'clinic.bragasaude.online', 'GET', 'fake'))).headers.get('location'), /ativar-2fa$/)
  assert.equal((await middleware(tenantRequest('/entrar', challenge, 'clinic.bragasaude.online', 'GET', 'fake'))).status, 200)
  assert.match((await middleware(tenantRequest('/ativar-2fa', challenge, 'clinic.bragasaude.online', 'GET', 'fake'))).headers.get('location'), /entrar$/)
  const expired = await middleware(tenantRequest('/ativar-2fa', pending))
  assert.match(expired.headers.get('location'), /entrar$/)
  assert.match(expired.headers.get('set-cookie'), /__Host-braga_partner_session=;/)
  assert.match(expired.headers.get('set-cookie'), /__Host-braga_partner_challenge=;/)
  for (const path of ['/api/parceiro/mfa/confirm', '/api/parceiro/logout']) assert.equal((await middleware(tenantRequest(path, pending))).status, 200)
  const req = tenantRequest('/api/parceiro/program', verified); req.headers.set('x-partner-slug', 'forged')
  const allowed = await middleware(req)
  assert.equal(allowed.status, 200); assert.equal(allowed.headers.get('x-middleware-request-x-partner-slug'), 'clinic')
  assert.equal((await middleware(tenantRequest('/api/parceiro/program', verified, 'other.bragasaude.online'))).status, 401)
})
test('apenas confirmação válida promove cookie MFA; falhas e origem externa não promovem', async () => {
  const auth = partnerAuth()
  let upstreamOK = false
  let calls = 0
  const handler = load('src/app/api/parceiro/mfa/[action]/route.ts', {
    '@/lib/partnerAuth': auth,
    '@/lib/rate-limiter': { getClientIp: () => 'test', checkRateLimit: () => ({ allowed: true }) },
  }, async () => { calls++; return Response.json(upstreamOK ? { ...identity(true), sessionVersion: 2 } : {}, { status: upstreamOK ? 200 : 401 }) }).POST
  const pending = await auth.signPartnerSession(identity(false))
  const req = (code, saved=true) => new Request('https://clinic.bragasaude.online/api/parceiro/mfa/confirm', { method: 'POST', headers: { host: 'clinic.bragasaude.online', origin: 'https://clinic.bragasaude.online', cookie: '__Host-braga_partner_session='+pending+'; __Host-braga_partner_challenge=fake' }, body: JSON.stringify({ code, saved }) })
  const ctx = { params: Promise.resolve({ action: 'confirm' }) }
  assert.equal((await handler(req('123456', false), ctx)).status, 422)
  assert.equal((await handler(req('abcdef'), ctx)).status, 422)
  assert.equal(calls, 0)
  const failed = await handler(req('123456'), ctx); assert.equal(failed.status, 401); assert.equal(failed.headers.get('set-cookie'), null)
  assert.match((await failed.json()).detail, /Código inválido ou já utilizado/)
  upstreamOK = true
  const response = await handler(req('123456'), ctx)
  assert.equal(response.status, 200)
  const cookie = response.headers.get('set-cookie')
  assert.match(cookie, /HttpOnly/); assert.match(cookie, /Secure/); assert.match(cookie, /SameSite=lax/i); assert.doesNotMatch(cookie, /Domain=/)
  const token = cookie.match(/__Host-braga_partner_session=([^;]+)/)[1]
  assert.equal((await auth.readPartnerSession(tenantRequest('/parceiro', token))).mfaVerified, true)
  const external = req('123456'); external.headers.set('origin', 'https://other.bragasaude.online')
  assert.equal((await handler(external, ctx)).status, 403)
})

test('login deriva tenant do host, guarda desafio em HttpOnly e não autentica antes do segundo fator', async () => {
  const auth = partnerAuth()
  const calls = []
  let upstreamStatus = 'MFA_SETUP_REQUIRED'
  const handler = load('src/app/api/parceiro/mfa/[action]/route.ts', {
    '@/lib/partnerAuth': auth,
    '@/lib/rate-limiter': { getClientIp: () => 'test', checkRateLimit: () => ({ allowed: true }) },
  }, async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) })
    return Response.json({ ...identity(false), status: upstreamStatus, challengeToken: 'test-challenge' })
  }).POST
  const response = await handler(new Request('https://clinic.bragasaude.online/api/parceiro/mfa/login-step1', {
    method: 'POST', headers: { host: 'clinic.bragasaude.online', origin: 'https://clinic.bragasaude.online' },
    body: JSON.stringify({ email: 'owner@example.test', password: 'fictional-password', portalSlug: 'other', mfaVerified: true }),
  }), { params: Promise.resolve({ action: 'login-step1' }) })
  assert.equal(response.status, 200)
  assert.equal(calls[0].body.portalSlug, 'clinic'); assert.equal(calls[0].body.mfaVerified, undefined)
  assert.equal((await response.json()).challengeToken, undefined)
  const cookie = response.headers.get('set-cookie')
  assert.match(cookie, /__Host-braga_partner_challenge=test-challenge/)
  const token = cookie.match(/__Host-braga_partner_session=([^;]+)/)[1]
  const session = await auth.readPartnerSession(tenantRequest('/parceiro', token))
  assert.equal(session.mfaVerified, false)
  assert.equal(session.mfaStatus, 'SETUP')
  const bridge = load('src/lib/partner-gateway.ts', { ...moderationMocks(), '@/lib/partnerAuth': auth })
  await assert.rejects(() => bridge.requirePartnerSession(tenantRequest('/api/parceiro/program', token)), e => e.status === 403 && e.message === 'MFA_REQUIRED')

  upstreamStatus = 'MFA_CHALLENGE_REQUIRED'
  const challengeResponse = await handler(new Request('https://clinic.bragasaude.online/api/parceiro/mfa/login-step1', {
    method: 'POST', headers: { host: 'clinic.bragasaude.online', origin: 'https://clinic.bragasaude.online' },
    body: JSON.stringify({ email: 'owner@example.test', password: 'fictional-password' }),
  }), { params: Promise.resolve({ action: 'login-step1' }) })
  const challengeCookie = challengeResponse.headers.get('set-cookie')
  const challengeToken = challengeCookie.match(/__Host-braga_partner_session=([^;]+)/)[1]
  assert.equal((await auth.readPartnerSession(tenantRequest('/entrar', challengeToken))).mfaStatus, 'CHALLENGE')
})

test('challenge expirado limpa cookies pendentes e orienta novo login', async () => {
  const auth = partnerAuth()
  const pending = await auth.signPartnerSession(identity(false, 'CHALLENGE'))
  const handler = load('src/app/api/parceiro/mfa/[action]/route.ts', {
    '@/lib/partnerAuth': auth,
    '@/lib/rate-limiter': { getClientIp: () => 'test', checkRateLimit: () => ({ allowed: true }) },
  }, async () => Response.json({ detail: 'internal detail' }, { status: 403 })).POST
  const response = await handler(new Request('https://clinic.bragasaude.online/api/parceiro/mfa/login-step2', {
    method: 'POST',
    headers: { host: 'clinic.bragasaude.online', origin: 'https://clinic.bragasaude.online', cookie: `__Host-braga_partner_session=${pending}; __Host-braga_partner_challenge=expired` },
    body: JSON.stringify({ code: '123456' }),
  }), { params: Promise.resolve({ action: 'login-step2' }) })
  assert.equal(response.status, 403)
  assert.equal((await response.json()).detail, 'Sessão de verificação expirada. Entre novamente com e-mail e senha.')
  const cookie = response.headers.get('set-cookie')
  assert.match(cookie, /__Host-braga_partner_session=;/)
  assert.match(cookie, /__Host-braga_partner_challenge=;/)
  assert.doesNotMatch(cookie, /internal detail/)
})

test('setup já ativo muda a sessão para challenge e rate limit traz orientação clara', async () => {
  const auth = partnerAuth()
  const pending = await auth.signPartnerSession(identity(false, 'SETUP'))
  const request = () => new Request('https://clinic.bragasaude.online/api/parceiro/mfa/setup', {
    method: 'POST',
    headers: { host: 'clinic.bragasaude.online', origin: 'https://clinic.bragasaude.online', cookie: `__Host-braga_partner_session=${pending}; __Host-braga_partner_challenge=active` },
    body: '{}',
  })
  const mocks = {
    '@/lib/partnerAuth': auth,
    '@/lib/rate-limiter': { getClientIp: () => 'test', checkRateLimit: () => ({ allowed: true }) },
  }
  const conflictHandler = load('src/app/api/parceiro/mfa/[action]/route.ts', mocks, async () => Response.json({}, { status: 409 })).POST
  const conflict = await conflictHandler(request(), { params: Promise.resolve({ action: 'setup' }) })
  assert.equal(conflict.status, 409)
  assert.match((await conflict.json()).detail, /já está ativada/)
  const token = conflict.headers.get('set-cookie').match(/__Host-braga_partner_session=([^;]+)/)[1]
  assert.equal((await auth.readPartnerSession(tenantRequest('/entrar', token))).mfaStatus, 'CHALLENGE')

  let called = false
  const limitedHandler = load('src/app/api/parceiro/mfa/[action]/route.ts', {
    ...mocks,
    '@/lib/rate-limiter': { getClientIp: () => 'test', checkRateLimit: () => ({ allowed: false }) },
  }, async () => { called = true; return Response.json({}) }).POST
  const limited = await limitedHandler(request(), { params: Promise.resolve({ action: 'setup' }) })
  assert.equal(limited.status, 429)
  assert.equal((await limited.json()).detail, 'Muitas tentativas. Aguarde alguns minutos e tente novamente.')
  assert.equal(called, false)
})

test('logo público usa o host, mantém headers de imagem e isola clínicas', async () => {
  const auth = partnerAuth()
  const middleware = load('src/middleware.ts', {
    './lib/partnerAuth': auth,
    './lib/rate-limiter': { getClientIp: () => 'test', isBlocked: () => false, checkRateLimit: () => ({ allowed: true }) },
  }).middleware
  const calls = []
  const previousBase = process.env.GATEWAY_BASE_URL
  process.env.GATEWAY_BASE_URL = 'https://gateway.example.test/'
  try {
    const publicPartner = load('src/lib/public-partner.ts', { '@/lib/partnerAuth': auth }, async url => {
      calls.push(url)
      if (url.endsWith('/missing/logo')) return new Response(null, { status: 404 })
      if (url.endsWith('/invalid/logo')) return new Response('<html>erro</html>', { headers: { 'Content-Type': 'text/html' } })
      const tenantByte = url.endsWith('/clinic/logo') ? 1 : 2
      return new Response(Uint8Array.of(137, 80, 78, 71, tenantByte), {
        headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=300' },
      })
    })
    const logoRoute = load('src/app/api/public/parceiro/logo/route.ts', { '@/lib/public-partner': publicPartner })
    const pathname = '/api/public/parceiro/logo'
    for (const [slug, forged, token, expectedByte] of [
      ['clinic', 'other', '', 1],
      ['other', 'clinic', await auth.signPartnerSession(identity(true)), 2],
    ]) {
      const req = tenantRequest(pathname + '?slug=' + forged, token, slug + '.bragasaude.online')
      req.headers.set('x-partner-slug', forged)
      const result = await middleware(req)
      assert.equal(result.status, 200)
      req.headers.set('x-partner-slug', result.headers.get('x-middleware-request-x-partner-slug'))
      const response = await logoRoute.GET(req)
      assert.equal(response.status, 200)
      assert.equal(response.headers.get('content-type'), 'image/png')
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
      assert.equal(response.headers.get('cache-control'), 'public, max-age=300')
      assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [137, 80, 78, 71, expectedByte])
      assert.equal(calls.at(-1), `https://gateway.example.test/api/public/b2b/portal-tenant/${slug}/logo`)
    }
    const forged = tenantRequest(pathname)
    forged.headers.set('x-partner-slug', 'other')
    assert.equal((await logoRoute.GET(forged)).status, 404)
    assert.equal((await middleware(tenantRequest(pathname, '', 'admin.bragasaude.online'))).status, 404)
    assert.equal((await middleware(tenantRequest(pathname, '', 'example.test'))).status, 404)
    assert.equal(calls.length, 2)

    for (const [slug, status] of [['missing', 404], ['invalid', 502]]) {
      const req = tenantRequest(pathname, '', slug + '.bragasaude.online')
      req.headers.set('x-partner-slug', slug)
      const response = await logoRoute.GET(req)
      assert.equal(response.status, status)
      assert.equal(response.headers.get('cache-control'), 'no-store')
      assert.equal(await response.text(), '')
    }
  } finally {
    if (previousBase === undefined) delete process.env.GATEWAY_BASE_URL
    else process.env.GATEWAY_BASE_URL = previousBase
  }
})

test('login, ativação e navegação renderizam a marca real do programa', async () => {
  const { createElement } = require('react')
  const { renderToStaticMarkup } = require('react-dom/server')
  const auth = partnerAuth()
  const brand = { programName: 'Horizonte Cuida', primaryColor: '#2563EB', portalSlug: 'horizonte-cuida' }
  const request = tenantRequest('/entrar', '', 'horizonte-cuida.bragasaude.online')
  request.headers.set('x-partner-slug', brand.portalSlug)
  const navigation = {
    useRouter: () => ({}),
    usePathname: () => '/parceiro',
    useSearchParams: () => new URLSearchParams(),
  }
  const styles = { '@/lib/partner-brand': load('src/lib/partner-brand.ts') }
  // Módulo completo (Nav importa `{ usePartnerBrand }`) e default (layout).
  const providerModule = load('src/components/PartnerBrandProvider.tsx', styles)
  const provider = providerModule.default
  const components = {
    ...styles,
    'next/navigation': navigation,
    '@/components/PartnerBrandMark': load('src/components/PartnerBrandMark.tsx', styles).default,
    '@/components/PartnerBrandProvider': providerModule,
  }
  const publicPartner = load('src/lib/public-partner.ts', { '@/lib/partnerAuth': auth }, async url => {
    assert.match(url, /\/api\/public\/b2b\/portal-tenant\/horizonte-cuida$/)
    return Response.json({ ...brand, hasLogo: true })
  })
  const loginPage = load('src/components/PartnerLoginPage.tsx', {
    'next/headers': { headers: async () => request.headers },
    '@/lib/public-partner': publicPartner,
    '@/lib/partnerAuth': { readPartnerSession: async () => null },
    '@/components/PartnerLogin': load('src/components/PartnerLogin.tsx', components).default,
  }).default
  for (const [file, heading] of [
    ['entrar', /Entrar no Portal do Parceiro/],
    ['ativar-2fa', /Ative a autenticação em duas etapas/],
  ]) {
    const pageModule = load(`src/app/${file}/page.tsx`, {
      '@/components/PartnerLoginPage': loginPage,
      'next/headers': { headers: async () => request.headers },
      '@/lib/public-partner': publicPartner,
    })
    const html = renderToStaticMarkup(await loginPage(pageModule.default().props))
    assert.match(html, heading)
    assert.match(html, /<h1[^>]*>Horizonte Cuida<\/h1>/)
    assert.match(html, /Portal do Parceiro · Acesso protegido por 2FA/)
    assert.match(html, /h-24 w-24 rounded-2xl/)
    assert.match(html, /<img src="\/api\/public\/parceiro\/logo"/)
    assert.match(html, /<button[^>]*background-color:#2563EB;color:#FFFFFF/)
    // Aba do navegador exibe a clínica, nunca o nome genérico da plataforma.
    const metadata = await pageModule.generateMetadata()
    assert.equal(metadata.title, 'Horizonte Cuida — Portal do Parceiro')
  }

  const challengeLoginPage = load('src/components/PartnerLoginPage.tsx', {
    'next/headers': { headers: async () => request.headers },
    '@/lib/public-partner': publicPartner,
    '@/lib/partnerAuth': { readPartnerSession: async () => ({ ...identity(false, 'CHALLENGE'), portalSlug: brand.portalSlug }) },
    '@/components/PartnerLogin': load('src/components/PartnerLogin.tsx', components).default,
  }).default
  const challengeHtml = renderToStaticMarkup(await challengeLoginPage({}))
  assert.match(challengeHtml, /Código do autenticador ou de recuperação/)
  assert.doesNotMatch(challengeHtml, /name="password"/)

  const nav = load('src/components/PartnerNav.tsx', components).default
  const session = { ...identity(true), portalSlug: brand.portalSlug }
  let currentProgram = { ...brand, logoUrl: 'stored-logo' }
  const layoutModule = load('src/app/(parceiro)/layout.tsx', {
    'next/headers': { headers: async () => request.headers },
    '@/lib/partnerAuth': { readPartnerSession: async () => session },
    '@/lib/partner-gateway': { partnerFetch: async (actualSession, endpoint, options) => {
      assert.equal(actualSession, session)
      assert.equal(endpoint, '/api/internal/partner-web/program')
      assert.equal(options.cache, 'no-store')
      return { program: currentProgram }
    } },
    '@/components/PartnerNav': nav,
    '@/components/PartnerBrandProvider': provider,
    '@/components/PartnerVideoCallProvider': ({ children }) => children,
  })
  const layout = layoutModule.default
  const first = await layout({ children: 'Conteúdo' })
  const html = renderToStaticMarkup(first)
  assert.match(html, /<h1[^>]*>Horizonte Cuida<\/h1>/)
  assert.match(html, /h-14 w-14 rounded-xl/)
  assert.match(html, /horizonte-cuida\.bragasaude\.online/)
  assert.match(html, /<img src="\/api\/parceiro\/program\/logo\?v=/)
  assert.match(html, /aria-current="page"/)
  // Item ativo da sidebar usa a marca da clínica via CSS vars (reativo).
  assert.match(html, /bg-\[var\(--partner-primary\)\]/)
  assert.match(html, /text-\[var\(--partner-primary-fg\)\]/)
  // Identidade white-label: tokens injetados pelo provider no container raiz.
  assert.match(html, /data-partner-brand/)
  assert.match(html, /--partner-primary:#2563EB/)
  assert.match(html, /--partner-primary-fg:#FFFFFF/)
  assert.match(html, /--partner-primary-hover:color-mix\(in srgb, var\(--partner-primary\)/)
  // Título da aba derivado do nome real da clínica (metadata do layout).
  assert.equal((await layoutModule.generateMetadata()).title, 'Horizonte Cuida — Portal do Parceiro')
  currentProgram = { ...currentProgram, programName: 'Horizonte Saúde', primaryColor: '#FDE047', logoUrl: 'updated-logo' }
  const refreshed = renderToStaticMarkup(await layout({ children: 'Conteúdo' }))
  assert.match(refreshed, /Horizonte Saúde/)
  assert.match(refreshed, /--partner-primary:#FDE047/)
  assert.match(refreshed, /--partner-primary-fg:#000000/)
  assert.equal((await layoutModule.generateMetadata()).title, 'Horizonte Saúde — Portal do Parceiro')
  assert.notEqual(refreshed.match(/logo\?v=[^"]+/)[0], html.match(/logo\?v=[^"]+/)[0])
  assert.match(renderToStaticMarkup(createElement(components['@/components/PartnerBrandMark'], brand)), />HC<\/span>/)
})

// ============================================================================
// Correção CORS do download E2EE: proxy same-origin do ciphertext.
// O navegador nunca fala com a URL pré-assinada do R2; o servidor busca os
// bytes e devolve apenas o ciphertext (Zero-Knowledge preservado).
// ============================================================================

const CIPHERTEXT_DOC_ID = 'doc_123abc'
const CIPHERTEXT_PRESIGNED_URL =
  'https://conta-ficticia.r2.cloudflarestorage.com/braga-relay/doc_123.enc?X-Amz-Signature=segredo-ficticio'
const CIPHERTEXT_BYTES = Buffer.from([0, 1, 2, 3, 250, 251, 252, 253])

function ciphertextGatewayBase() {
  return process.env.GATEWAY_BASE_URL || 'https://api.bragasaude.online'
}

function ciphertextSession(mfaVerified = true) {
  return {
    userId: 'uid_parceiro',
    email: 'a@example.test',
    programId: 'pid',
    portalSlug: 'clinica',
    sessionVersion: 1,
    mfaVerified,
  }
}

function ciphertextMocks(session) {
  return {
    '@/lib/partnerAuth': { readPartnerSession: async () => session, samePartnerOrigin: () => true },
    '@/lib/rate-limiter': { getClientIp: () => '203.0.113.9', checkRateLimit: () => ({ allowed: true }) },
  }
}

function loadCiphertextRoute({ session = ciphertextSession(), fetchMock = ciphertextNoNetwork() } = {}) {
  const pgw = load('src/lib/partner-gateway.ts', ciphertextMocks(session), fetchMock)
  const route = load(
    'src/app/api/parceiro/documents/[docId]/ciphertext/route.ts',
    { '@/lib/partner-gateway': pgw },
    fetchMock,
  )
  return { pgw, route }
}

function callCiphertextRoute(route, docId) {
  return route.GET(
    new Request(`http://localhost/api/parceiro/documents/${encodeURIComponent(docId)}/ciphertext`),
    { params: Promise.resolve({ docId }) },
  )
}

function ciphertextNoNetwork() {
  return async (url) => {
    throw new Error(`rede inesperada: ${url}`)
  }
}

/** Responde só o download-url do gateway; qualquer acesso ao storage explode. */
function ciphertextGatewayStub(handler) {
  return async (url, init = {}) => {
    const target = String(url)
    if (target.startsWith(`${ciphertextGatewayBase()}/api/internal/partner-web/`)) {
      return handler(target, init)
    }
    throw new Error(`storage não deveria ser chamado em caso inválido: ${target}`)
  }
}

/** Mock de fetch do caminho feliz: gateway + storage, contabilizando chamadas. */
function ciphertextHappyFetch(calls, downloadUrl = CIPHERTEXT_PRESIGNED_URL) {
  return async (url, init = {}) => {
    const target = String(url)
    calls.push({ url: target, init })
    if (target.startsWith(`${ciphertextGatewayBase()}/api/internal/partner-web/`)) {
      return Response.json({
        docId: CIPHERTEXT_DOC_ID,
        downloadUrl,
        senderPublicKey: 'chave-publica-ficticia',
        wrappedDekJson: '{"iv":"ficticio"}',
        ciphertextSizeBytes: CIPHERTEXT_BYTES.length,
      })
    }
    return new Response(CIPHERTEXT_BYTES, {
      status: 200,
      headers: {
        'content-type': 'application/pdf',
        'content-length': String(CIPHERTEXT_BYTES.length),
      },
    })
  }
}

test('ciphertext falha fechado sem sessão, sem MFA e sem token', async () => {
  let calls = 0
  const fetchMock = async (url) => {
    calls++
    throw new Error(`rede inesperada: ${url}`)
  }

  const semSessao = loadCiphertextRoute({ session: null, fetchMock })
  assert.equal((await callCiphertextRoute(semSessao.route, CIPHERTEXT_DOC_ID)).status, 401)

  const semMfa = loadCiphertextRoute({ session: ciphertextSession(false), fetchMock })
  assert.equal((await callCiphertextRoute(semMfa.route, CIPHERTEXT_DOC_ID)).status, 403)

  const token = process.env.SERVICE_TOKEN
  process.env.SERVICE_TOKEN = ''
  try {
    const semToken = loadCiphertextRoute({ session: null, fetchMock })
    assert.equal((await callCiphertextRoute(semToken.route, CIPHERTEXT_DOC_ID)).status, 503)
  } finally {
    process.env.SERVICE_TOKEN = token
  }

  assert.equal(calls, 0)
})

test('docId inválido responde 422 sem consultar gateway nem storage', async () => {
  let calls = 0
  const { route } = loadCiphertextRoute({
    fetchMock: async (url) => {
      calls++
      throw new Error(`rede inesperada: ${url}`)
    },
  })

  for (const docId of ['../x', '', 'a'.repeat(129)]) {
    const response = await callCiphertextRoute(route, docId)
    assert.equal(response.status, 422)
    assert.equal(response.headers.get('cache-control'), 'no-store')
  }
  assert.equal(calls, 0)
})

test('caminho feliz: gateway, busca server-side e bytes idênticos sem vazar URL', async () => {
  const calls = []
  const fetchMock = async (url, init = {}) => {
    const target = String(url)
    if (target.startsWith(`${ciphertextGatewayBase()}/api/internal/partner-web/`)) {
      assert.equal(
        target,
        `${ciphertextGatewayBase()}/api/internal/partner-web/documents/${CIPHERTEXT_DOC_ID}/download-url`,
      )
      assert.equal(init.method, 'GET')
      assert.equal(init.headers.Authorization, `Bearer ${process.env.SERVICE_TOKEN}`)
      assert.match(init.headers['X-Partner-Identity'], /^[A-Za-z0-9_-]+\.[0-9a-f]{64}$/)
    }
    return ciphertextHappyFetch(calls)(url, init)
  }

  const { route } = loadCiphertextRoute({ fetchMock })
  const response = await callCiphertextRoute(route, CIPHERTEXT_DOC_ID)

  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-type'), 'application/octet-stream')
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(response.headers.get('content-length'), String(CIPHERTEXT_BYTES.length))
  assert.equal(
    response.headers.get('content-disposition'),
    `attachment; filename="${CIPHERTEXT_DOC_ID}.enc"`,
  )

  const body = Buffer.from(await response.arrayBuffer())
  assert.deepEqual(body, CIPHERTEXT_BYTES)
  assert.equal(calls.length, 2)
  assert.equal(calls[0].init.redirect, undefined)
  assert.equal(calls[1].url, CIPHERTEXT_PRESIGNED_URL)
  assert.equal(calls[1].init.cache, 'no-store')
  assert.equal(calls[1].init.redirect, 'error')
  assert.ok(calls[1].init.signal instanceof AbortSignal)

  const headersDump = [...response.headers.entries()]
    .map(([key, value]) => `${key}: ${value}`)
    .join('\n')
  const bodyText = body.toString('latin1')
  for (const leaked of [CIPHERTEXT_PRESIGNED_URL, 'X-Amz-Signature', 'cloudflarestorage.com']) {
    assert.equal(headersDump.includes(leaked), false, `header vazou ${leaked}`)
    assert.equal(bodyText.includes(leaked), false, `corpo vazou ${leaked}`)
  }
})

test('guarda SSRF rejeita http, loopback, host privado, porta e host público não listado', async () => {
  const cases = [
    'http://conta-ficticia.r2.cloudflarestorage.com/doc.enc',
    'http://127.0.0.1/doc.enc',
    'https://localhost/doc.enc',
    'https://127.0.0.1/doc.enc',
    'https://169.254.169.254/doc.enc',
    'https://[::1]/doc.enc',
    'https://[fc00::1]/doc.enc',
    'https://[fe80::1]/doc.enc',
    'https://evil.example.com/doc.enc',
    'https://conta-ficticia.r2.cloudflarestorage.com:8443/doc.enc',
    'https://usuario:senha@conta-ficticia.r2.cloudflarestorage.com/doc.enc',
  ]

  for (const downloadUrl of cases) {
    const { route } = loadCiphertextRoute({
      fetchMock: ciphertextGatewayStub(() => Response.json({ downloadUrl })),
    })
    const response = await callCiphertextRoute(route, CIPHERTEXT_DOC_ID)
    assert.equal(response.status, 502, `deveria rejeitar ${downloadUrl}`)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await response.json(), {
      detail: 'Falha ao obter ciphertext do Blind Relay.',
    })
  }
})

test('allowlist operacional aceita host customizado listado via env', async () => {
  const customUrl = 'https://s3.clinica.example.test/relay/doc.enc?exp=1&sig=abc'
  const fetchMock = ciphertextHappyFetch([], customUrl)
  const previous = process.env.PARTNER_CIPHERTEXT_ALLOWED_HOSTS
  process.env.PARTNER_CIPHERTEXT_ALLOWED_HOSTS = ' S3.Clinica.Example.Test , outro.exemplo.test '
  try {
    const { route } = loadCiphertextRoute({ fetchMock })
    const response = await callCiphertextRoute(route, CIPHERTEXT_DOC_ID)
    assert.equal(response.status, 200)
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), CIPHERTEXT_BYTES)
  } finally {
    if (previous === undefined) delete process.env.PARTNER_CIPHERTEXT_ALLOWED_HOSTS
    else process.env.PARTNER_CIPHERTEXT_ALLOWED_HOSTS = previous
  }
})

test('falha do storage (não-2xx e exceção) vira 502 sem detalhes internos', async () => {
  const notOk = loadCiphertextRoute({
    fetchMock: async (url) => {
      const target = String(url)
      if (target.startsWith(`${ciphertextGatewayBase()}/api/internal/partner-web/`)) {
        return Response.json({ downloadUrl: CIPHERTEXT_PRESIGNED_URL })
      }
      return new Response('forbidden', { status: 403 })
    },
  })
  const notOkResponse = await callCiphertextRoute(notOk.route, CIPHERTEXT_DOC_ID)
  assert.equal(notOkResponse.status, 502)
  assert.deepEqual(await notOkResponse.json(), {
    detail: 'Falha ao obter ciphertext do Blind Relay.',
  })

  const offline = loadCiphertextRoute({
    fetchMock: async (url) => {
      const target = String(url)
      if (target.startsWith(`${ciphertextGatewayBase()}/api/internal/partner-web/`)) {
        return Response.json({ downloadUrl: CIPHERTEXT_PRESIGNED_URL })
      }
      throw new Error('timeout fictício do storage')
    },
  })
  const offlineResponse = await callCiphertextRoute(offline.route, CIPHERTEXT_DOC_ID)
  assert.equal(offlineResponse.status, 502)
  assert.deepEqual(await offlineResponse.json(), {
    detail: 'Falha ao obter ciphertext do Blind Relay.',
  })
})

test('404 do gateway é preservado e não vira 502', async () => {
  const { route } = loadCiphertextRoute({
    fetchMock: ciphertextGatewayStub(() =>
      Response.json({ detail: 'Documento não encontrado.' }, { status: 404 }),
    ),
  })
  const response = await callCiphertextRoute(route, CIPHERTEXT_DOC_ID)
  assert.equal(response.status, 404)
  assert.deepEqual(await response.json(), { detail: 'Documento não encontrado.' })
})

test('content-length acima do limite responde 413', async () => {
  const { route } = loadCiphertextRoute({
    fetchMock: async (url) => {
      const target = String(url)
      if (target.startsWith(`${ciphertextGatewayBase()}/api/internal/partner-web/`)) {
        return Response.json({ downloadUrl: CIPHERTEXT_PRESIGNED_URL })
      }
      return new Response(CIPHERTEXT_BYTES, {
        status: 200,
        headers: { 'content-length': String(24 * 1024 * 1024 + 1) },
      })
    },
  })
  const response = await callCiphertextRoute(route, CIPHERTEXT_DOC_ID)
  assert.equal(response.status, 413)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await response.json(), { detail: 'Documento excede o limite de 24 MiB.' })
})
