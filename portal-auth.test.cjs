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
    '@/lib/adminAuth': { verifyAdminSessionToken: async () => ({ valid: true, email: 'a@example.test', role: 'admin' }) },
    '@/lib/gateway': { ModerationError, moderationFetch: async () => ({ success: true }) },
    '@/lib/rate-limiter': { getClientIp: () => '203.0.113.9', checkRateLimit: () => ({ allowed: true }) },
    ...overrides,
  }
}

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
  const context = { module: testModule, exports: testModule.exports, require: id => id in mocks ? mocks[id] : require(id), process, Buffer, Date, TextEncoder, console, setTimeout, clearTimeout, AbortController, Request, Response, URL, URLSearchParams, fetch: fetchMock }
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

test('preços rejeitam entrada parcial e aceitam valor decimal', async () => {
  let saved
  const route = load('src/app/api/admin/grocery-prices/route.ts', {
    '@/lib/adminAuth': { verifyAdminSessionToken: async () => ({ valid: true }) },
    '@/lib/gateway': { setGroceryPriceManual: async (slug, price) => { saved = { slug, price }; return { success: true } } },
    '@/lib/grocery-gateway-error': load('src/lib/grocery-gateway-error.ts'),
  })
  for (const value of ['8abc', '8.50', -1, 1.234, 100000000]) {
    const response = await route.PUT(new Request('http://localhost/api/admin/grocery-prices', { method: 'PUT', body: JSON.stringify({ slug: 'arroz', price: value }) }))
    assert.equal(response.status, 400)
  }
  const semSlug = await route.PUT(new Request('http://localhost/api/admin/grocery-prices', { method: 'PUT', body: JSON.stringify({ price: 8.5 }) }))
  assert.equal(semSlug.status, 400)
  const response = await route.PUT(new Request('http://localhost/api/admin/grocery-prices', { method: 'PUT', body: JSON.stringify({ slug: 'arroz', price: 8.5 }) }))
  assert.equal(response.status, 200)
  assert.deepEqual(saved, { slug: 'arroz', price: 8.5 })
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

// ---- Painel de preços e catálogo de alimentos ------------------------------

function groceryMocks(overrides = {}) {
  return {
    '@/lib/adminAuth': { verifyAdminSessionToken: async () => ({ valid: true }) },
    '@/lib/gateway': {},
    '@/lib/grocery-gateway-error': load('src/lib/grocery-gateway-error.ts'),
    ...overrides,
  }
}

test('falha do gateway separa status e mensagem amigável', () => {
  const { gatewayFailure } = load('src/lib/grocery-gateway-error.ts')
  const failure = gatewayFailure(new Error('Gateway 409 em /api/x: {"detail":"Ingrediente com 3 contribuições"}'))
  assert.equal(failure.status, 409)
  assert.equal(failure.message, 'Ingrediente com 3 contribuições')
  assert.equal(gatewayFailure(new Error('sem status')).status, 502)
})

test('preço manual valida slug e valor e propaga a recusa do gateway', async () => {
  const calls = []
  const mocks = groceryMocks({
    '@/lib/gateway': { setGroceryPriceManual: async (slug, price) => {
      calls.push({ slug, price })
      if (slug === 'bloqueado') throw new Error('Gateway 409 em /api/y: {"detail":"Item desativado"}')
      return { success: true }
    } },
  })
  const route = load('src/app/api/admin/grocery-prices/route.ts', mocks)
  const put = (slug, price) => route.PUT(new Request('http://localhost', { method: 'PUT', body: JSON.stringify({ slug, price }) }))
  assert.equal((await put('pao', 0)).status, 400)
  assert.equal((await put('', 8.5)).status, 400)
  assert.equal((await put('pao', 8.555)).status, 400)
  assert.equal((await put('pao', 8.5)).status, 200)
  assert.deepEqual(calls[0], { slug: 'pao', price: 8.5 })
  const refused = await put('bloqueado', 1)
  assert.equal(refused.status, 409)
  assert.equal((await refused.json()).message, 'Item desativado')
})

test('CRUD de ingredientes valida corpo e devolve avisos do gateway', async () => {
  const calls = []
  const mocks = groceryMocks({
    '@/lib/gateway': {
      updateGroceryIngredient: async (slug, payload) => { calls.push(['patch', slug, payload]); return { success: true, item: { slug, name: 'X', unit: 'kg', active: false, revision: 9, details: {}, avisos: ['Unidade alterada de kg para un'] } } },
      deleteGroceryIngredient: async (slug) => { calls.push(['delete', slug]); return { success: true, item: { slug, name: 'X', unit: 'kg', active: false, revision: 10, details: {} } } },
    },
  })
  const route = load('src/app/api/admin/grocery-ingredients/[slug]/route.ts', mocks)
  const params = { params: Promise.resolve({ slug: 'pao' }) }
  const empty = await route.PATCH(new Request('http://localhost', { method: 'PATCH', body: JSON.stringify({}) }), params)
  assert.equal(empty.status, 422)
  const ok = await route.PATCH(new Request('http://localhost', { method: 'PATCH', body: JSON.stringify({ active: false }) }), params)
  assert.equal((await ok.json()).item.avisos[0], 'Unidade alterada de kg para un')
  const removed = await route.DELETE(new Request('http://localhost', { method: 'DELETE' }), params)
  assert.equal(removed.status, 200)
  assert.deepEqual(calls.map((c) => c[0]), ['patch', 'delete'])
})

test('criação de alimento exige sessão e repassa o payload', async () => {
  let valid = false
  const sent = []
  const mocks = groceryMocks({
    '@/lib/adminAuth': { verifyAdminSessionToken: async () => ({ valid }) },
    '@/lib/gateway': { createGroceryIngredient: async (payload) => { sent.push(payload); return { success: true, item: { slug: 'iogurte-de-coco', name: payload.name, unit: payload.unit, active: true, revision: 9, details: {} } } } },
  })
  const route = load('src/app/api/admin/grocery-ingredients/route.ts', mocks)
  const payload = { name: 'Iogurte de Coco', unit: 'un', grams_per_unit: 170 }
  const denied = await route.POST(new Request('http://localhost', { method: 'POST', body: JSON.stringify(payload) }))
  assert.equal(denied.status, 401)
  valid = true
  const ok = await route.POST(new Request('http://localhost', { method: 'POST', body: JSON.stringify(payload) }))
  assert.equal(ok.status, 200)
  assert.equal((await ok.json()).item.slug, 'iogurte-de-coco')
  assert.deepEqual(sent[0], payload)
  assert.equal((await route.POST(new Request('http://localhost', { method: 'POST', body: '[]' }))).status, 422)
})

// ---- Preço por embalagem comercial -----------------------------------------

function priceRoute(sent) {
  return load('src/app/api/admin/grocery-prices/route.ts', groceryMocks({
    '@/lib/gateway': { setGroceryPriceManual: async (slug, price, sale) => { sent.push({ slug, price, sale }); return { success: true } } },
  }))
}

function priceRequest(body) {
  return new Request('http://localhost/api/admin/grocery-prices', { method: 'PUT', body: JSON.stringify(body) })
}

// assert é o strict do Node, e deepStrictEqual compara protótipos: o objeto
// sale nasce dentro do vm.runInNewContext do load(), com outro realm. Por
// isso comparamos campo a campo em vez do objeto inteiro.
test('preço por embalagem repassa preço, tamanho e unidade ao gateway', async () => {
  const sent = []
  const route = priceRoute(sent)
  const response = await route.PUT(priceRequest({
    slug: 'queijo-mussarela', price: 43.0, sale_price: 12.9, sale_size: 300, sale_unit: 'g',
  }))
  assert.equal(response.status, 200)
  assert.equal(sent.length, 1)
  assert.equal(sent[0].slug, 'queijo-mussarela')
  assert.equal(sent[0].price, 43.0)
  assert.equal(sent[0].sale.sale_price, 12.9)
  assert.equal(sent[0].sale.sale_size, 300)
  assert.equal(sent[0].sale.sale_unit, 'g')
})

test('preço sem embalagem segue enviando só o valor normalizado', async () => {
  const sent = []
  const route = priceRoute(sent)
  const response = await route.PUT(priceRequest({ slug: 'pao-frances', price: 8.5 }))
  assert.equal(response.status, 200)
  assert.deepEqual(sent[0], { slug: 'pao-frances', price: 8.5, sale: null })
})

test('embalagem incompleta ou malformada é barrada antes do gateway', async () => {
  const sent = []
  const route = priceRoute(sent)
  const cases = [
    { slug: 'queijo-mussarela', price: 43, sale_price: 12.9 },
    { slug: 'queijo-mussarela', price: 43, sale_price: 12.9, sale_size: 300 },
    { slug: 'queijo-mussarela', price: 43, sale_size: 300, sale_unit: 'g' },
    { slug: 'queijo-mussarela', price: 43, sale_price: 12.9, sale_unit: 'g' },
    { slug: 'queijo-mussarela', price: 43, sale_price: 12.9, sale_size: 300, sale_unit: 'stone' },
    { slug: 'queijo-mussarela', price: 43, sale_price: 0, sale_size: 300, sale_unit: 'g' },
    { slug: 'queijo-mussarela', price: 43, sale_price: 12.9, sale_size: -300, sale_unit: 'g' },
  ]
  for (const body of cases) {
    const response = await route.PUT(priceRequest(body))
    assert.equal(response.status, 400, `payload ${JSON.stringify(body)} deveria ser recusado`)
  }
  assert.equal(sent.length, 0)
})

test('dúzia, mililitro e unidade chegam intactos ao gateway', async () => {
  const sent = []
  const route = priceRoute(sent)
  await route.PUT(priceRequest({ slug: 'ovo-caipira', price: 1, sale_price: 12, sale_size: 1, sale_unit: 'dz' }))
  await route.PUT(priceRequest({ slug: 'leite', price: 5.5, sale_price: 5.5, sale_size: 1000, sale_unit: 'ml' }))
  await route.PUT(priceRequest({ slug: 'pao-frances', price: 0.85, sale_price: 10.2, sale_size: 12, sale_unit: 'un' }))
  assert.deepEqual(sent.map((s) => s.sale.sale_unit), ['dz', 'ml', 'un'])
})

test('edição repassa step e minimum sem perder os campos', async () => {
  let sent
  const route = load('src/app/api/admin/grocery-ingredients/[slug]/route.ts', groceryMocks({
    '@/lib/gateway': { updateGroceryIngredient: async (slug, body) => { sent = body; return { item: { slug } } } },
  }))
  const response = await route.PATCH(new Request('http://localhost', { method: 'PATCH', body: JSON.stringify({ step: 150, minimum: 300 }) }), { params: Promise.resolve({ slug: 'queijo' }) })
  assert.equal(response.status, 200)
  assert.equal(sent.step, 150)
  assert.equal(sent.minimum, 300)
})

test('central de compras exige sessão para leitura, edição e comparação', async () => {
  let called = 0
  const route = load('src/lib/grocery-retail-route.ts', {
    '@/lib/adminAuth': { verifyAdminSessionToken: async () => ({ valid: false }) },
    '@/lib/gateway': { groceryRetailGateway: async () => { called++; return {} } },
    '@/lib/grocery-gateway-error': { gatewayFailure: () => ({ status: 502, message: 'Falha' }) },
  })
  for (const action of ['list', 'save']) {
    const response = await route.groceryRetailRoute(new Request('http://localhost/api/admin/grocery-retail'), action)
    assert.equal(response.status, 401)
  }
  assert.equal(called, 0)
})

test('central valida operações e preserva embalagem, imagem e cotações no proxy', async () => {
  const calls = []
  const route = load('src/lib/grocery-retail-route.ts', {
    '@/lib/adminAuth': { verifyAdminSessionToken: async () => ({ valid: true }) },
    '@/lib/gateway': { groceryRetailGateway: async (action, payload) => { calls.push({ action, payload }); return { cards: [] } } },
    '@/lib/grocery-gateway-error': { gatewayFailure: () => ({ status: 502, message: 'Falha' }) },
  })
  const make = body => new Request('http://localhost/api/admin/grocery-retail', { method: 'PUT', body: JSON.stringify(body) })
  for (const body of [null, [], { kind: 'arbitrary-path', payload: {} }, { kind: 'card', payload: [] }]) {
    assert.equal((await route.groceryRetailRoute(make(body), 'save')).status, 422)
  }
  assert.equal(calls.length, 0)
  const body = { kind: 'card_with_ingredient', payload: { card: { id: 'manteiga-200g', linked_ingredient_slug: 'manteiga' }, ingredient: { slug: 'manteiga', changes: { minimum: 100, step: 50 } } } }
  const response = await route.groceryRetailRoute(make(body), 'save')
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0])), { action: 'save', payload: body })

})

test('central apresenta erro de validação do gateway e limita tamanho da edição', async () => {
  const route = load('src/lib/grocery-retail-route.ts', {
    '@/lib/adminAuth': { verifyAdminSessionToken: async () => ({ valid: true }) },
    '@/lib/gateway': { groceryRetailGateway: async () => { throw new Error('Recusado') } },
    '@/lib/grocery-gateway-error': { gatewayFailure: () => ({ status: 422, message: 'Embalagem incompatível' }) },
  })
  const response = await route.groceryRetailRoute(new Request('http://localhost'), 'list')
  assert.equal(response.status, 422)
  assert.equal((await response.json()).message, 'Embalagem incompatível')
  const oversized = new Request('http://localhost', { method: 'PUT', body: JSON.stringify({ kind: 'card', payload: { name: 'x'.repeat(128 * 1024) } }) })
  assert.equal((await route.groceryRetailRoute(oversized, 'save')).status, 413)
})

test('ofertas por embalagem são comparáveis por kg, litro e unidade', () => {
  const { ingredientUnitPrice } = load('src/lib/grocery-ingredient-prices.ts', {})
  assert.equal(ingredientUnitPrice('8', { package_net_value: '500', package_unit: 'g' }), 16)
  assert.equal(ingredientUnitPrice(8, { package_net_value: 500, package_unit: 'ml' }), 16)
  assert.equal(ingredientUnitPrice(12, { package_net_value: 6, package_unit: 'un' }), 2)
  assert.equal(ingredientUnitPrice(24.90, { package_net_value: 5000, package_unit: 'g' }), 4.98)
  for (const size of [0, -1, 'inválido']) {
    assert.equal(ingredientUnitPrice(8, { package_net_value: size, package_unit: 'g' }), null)
  }
  assert.equal(ingredientUnitPrice('inválido', { package_net_value: 500, package_unit: 'g' }), null)
})

test('catálogo reúne a base e os produtos sem duplicar vínculos nem inferir por nome', () => {
  const { buildCatalog } = load('src/lib/grocery-catalog.ts', {})
  const ingredients = [{ slug: 'arroz', name: 'Arroz', group: 'Grãos', active: true }, { slug: 'feijao', name: 'Feijão', group: '', active: true }]
  const cards = [
    { id: 'arroz1', name: 'Arroz 1 kg', category: 'Cereais', linked_ingredient_slug: 'arroz', active: true },
    { id: 'arroz5', name: 'Arroz 5 kg', category: 'Cereais', linked_ingredient_slug: 'arroz', active: true },
    { id: 'feijao-sem-vinculo', name: 'Feijão', linked_ingredient_slug: null, active: true },
    { id: 'vinculo-antigo', name: 'Produto legado', linked_ingredient_slug: 'ausente', active: false },
  ]
  const result = buildCatalog(ingredients, cards)
  assert.equal(result.length, 4)
  assert.equal(result[0].cards.length, 2)
  assert.equal(result[0].category, 'Cereais')
  assert.equal(result[1].cards.length, 0)
  assert.equal(result[1].category, 'Sem categoria')
  assert.equal(result[2].ingredient, null)
  assert.equal(result[3].cards[0].id, 'vinculo-antigo')
  assert.equal(new Set(result.map(e => e.key)).size, result.length)
  assert.equal(result.flatMap(e => e.cards).length, cards.length)
})

test('catálogo ordena do cadastro mais antigo ao recém atualizado', () => {
  const { buildCatalog } = load('src/lib/grocery-catalog.ts', {})
  const entries = buildCatalog([
    { slug: 'arroz', name: 'Arroz', group: 'Grãos', active: true, updated_at: '2026-01-03T00:00:00Z' },
    { slug: 'feijao', name: 'Feijão', group: 'Grãos', active: true, updated_at: '2026-01-01T00:00:00Z' },
  ], [
    { id: 'arroz-1', name: 'Arroz 1kg', linked_ingredient_slug: 'arroz', active: true, updated_at: '2026-01-05T00:00:00Z' },
    { id: 'feijao-1', name: 'Feijão 1kg', linked_ingredient_slug: 'feijao', active: true, updated_at: '2026-01-02T00:00:00Z' },
  ])
  assert.deepEqual(Array.from(entries, entry => entry.name), ['Feijão', 'Arroz'])
})

test('embalagens têm quantidade e unidade explícitas inclusive para cadastros antigos', () => {
  const { packageLabel } = load('src/lib/grocery-catalog.ts', {})
  assert.equal(packageLabel({ package_net_value: '1000', package_unit: 'g' }), '1 kg')
  assert.equal(packageLabel({ package_net_value: '5000', package_unit: 'g' }), '5 kg')
  assert.equal(packageLabel({ package_net_value: 500, package_unit: 'g' }), '500 g')
  assert.equal(packageLabel({ package_net_value: 1500, package_unit: 'ml' }), '1,5 L')
  assert.equal(packageLabel({ package_net_value: 1, package_unit: 'un' }), '1 unidade')
  assert.equal(packageLabel({ package_net_value: 12, package_unit: 'un' }), '12 unidades')
  assert.equal(packageLabel({ package_net_value: 0, package_unit: 'g' }), 'Definir embalagem')
})

test('ofertas conservam preço e URL por mercado sem substituir embalagem semanal por maior', () => {
  const { productOffers, usableOffer } = load('src/lib/grocery-catalog.ts', {})
  const markets = [{ id: 'a', name: 'Mercado A', active: true }, { id: 'b', name: 'Mercado B', active: true }, { id: 'c', name: 'Inativo', active: false }]
  const quotes = [
    { card_id: 'arroz1', market_id: 'a', price: '4.79', product_store_url: 'https://a.test/arroz1', confirmed: true },
    { card_id: 'arroz1', market_id: 'b', price: '4.29', product_store_url: 'https://b.test/arroz1', confirmed: true },
    { card_id: 'arroz5', market_id: 'a', price: '1', product_store_url: 'https://a.test/arroz5', confirmed: true },
    { card_id: 'arroz1', market_id: 'c', price: '1', product_store_url: 'https://c.test/arroz1', confirmed: true },
    { card_id: 'arroz1', market_id: 'desconhecido', price: '1', confirmed: true },
  ]
  const result = productOffers('arroz1', quotes, markets)
  assert.equal(result.length, 2)
  assert.equal(result[0].market.id, 'b')
  assert.equal(result[0].price, '4.29')
  assert.equal(result[0].product_store_url, 'https://b.test/arroz1')
  assert.equal(usableOffer(result[0]), true)
  assert.equal(usableOffer({ ...result[0], confirmed: false }), false)
  assert.equal(usableOffer({ ...result[0], product_store_url: null }), false)
  assert.equal(usableOffer({ ...result[0], price: 0 }), false)
  const afterWithdrawal = productOffers('arroz1', quotes.filter(q => q.market_id !== 'b'), markets)
  assert.equal(afterWithdrawal[0].market.id, 'a')
  assert.equal(afterWithdrawal[0].price, '4.79')
})

function transferFixture() {
  const card = { id:'rice1', name:'Arroz "Tipo 1"; cru', category:'Grãos', image_url:'https://example.test/arroz.jpg', package_display:'Pacote 1 kg', package_net_value:'1000.00', package_unit:'g', kcal_per_package:'3580', carbs_g:'780', protein_g:'70', fat_g:'10', price_avg:'4.29', nutrition_facts:[{key:'calories',label:'Calorias',unit:'kcal',value:3580},{key:'carbohydrates',label:'Carboidratos',unit:'g',value:780},{key:'protein',label:'Proteínas',unit:'g',value:70},{key:'fat',label:'Gorduras',unit:'g',value:10},{key:'sodium',label:'Sódio',unit:'mg',value:120}], linked_ingredient_slug:'arroz', clinical_tags:['isDiabetesSafe','isHypertensionSafe'], active:true, markets:[] }
  const market = { id:'market1', name:'Mercado A', active:true }
  const catalog = { cards:[card], markets:[market,{id:'market2',name:'Mercado B',active:true}], ingredients:[{slug:'arroz',name:'Arroz',unit:'kg'}] }
  const quote = {card_id:'rice1',market_id:'market1',price:'4.29',product_store_url:'https://example.test/rice1',researched_at:'2020-01-01T12:00:00Z',confirmed:true,conditions:'Clube; "promoção"\nAté sexta',minimum_quantity:1,membership_required:false}
  const edition = {edition:{id:'week1',revision:1}, quotes:[quote], packs:[]}
  return {card,catalog,quote,edition}
}
function transferLib() { return load('src/lib/grocery-transfer.ts', { './grocery-nutrition-reference': load('src/lib/grocery-nutrition-reference.ts', {}) }) }

test('CSV novo permite exportar e reimportar catálogo e ofertas sem mudanças nem perda nutricional', () => {
  const lib=transferLib(), {catalog,edition}=transferFixture()
  for (const [kind,csv] of [['catalog',lib.exportCatalog(catalog.cards)],['offers',lib.exportOffers(edition)]]) {
    const plan=lib.planTransfer(kind,csv,catalog,edition)
    assert.equal(plan.errors.length,0,JSON.stringify(plan.errors))
    assert.equal(plan.rows[0].action,'unchanged')
  }
  const csv=lib.exportCatalog(catalog.cards)
  assert.ok(csv.includes('nutrientes_json'))
  assert.ok(csv.includes('"1000 g"'))
  assert.ok(csv.includes('Sódio'))
  assert.ok(csv.includes('preco_estimado'))
  assert.ok(csv.includes('"4,29"'))
  assert.ok(csv.includes('"Arroz ""Tipo 1""; cru"'))
  assert.ok(!csv.includes('clinical_tags'))
  const changed=lib.writeCsv(lib.V2_CATALOG_COLUMNS,[{versao_modelo:'2',produto_id:'rice1',nutrientes_json:JSON.stringify([...catalog.cards[0].nutrition_facts,{key:'potassium',label:'Potássio',unit:'mg',value:250}])}])
  const imported=lib.planTransfer('catalog',changed,catalog,null)
  assert.equal(imported.errors.length,0)
  assert.equal(imported.rows[0].action,'update')
  assert.equal(imported.rows[0].payload.nutrition_facts.at(-1).label,'Potássio')
  assert.equal(imported.rows[0].payload.price_avg,4.29)
})

test('CSV para preencher lista produtos e ingredientes ainda sem embalagem, preservando os dados já cadastrados', () => {
  const lib=transferLib(),{catalog}=transferFixture()
  const ingredients=[...catalog.ingredients,{slug:'aveia',name:'Aveia',unit:'kg'}]
  const csv=lib.exportCatalogForCompletion([...catalog.cards,catalog.cards[0]],[...ingredients,ingredients.at(-1)])
  assert.ok(csv.includes('"3";"rice1";"arroz";"";"Arroz ""Tipo 1""; cru"'))
  assert.equal(csv.split('"pendente-aveia"').length-1,1)
  assert.equal(csv.split('"rice1"').length-1,1)
  const plan=lib.planTransfer('catalog',csv,catalog,null)
  assert.equal(plan.errors.length,1)
  assert.equal(plan.rows[0].action,'unchanged')
  assert.equal(plan.rows[0].payload.name,catalog.cards[0].name)
  assert.equal(plan.rows[0].payload.category,catalog.cards[0].category)
  assert.equal(plan.rows[0].payload.nutrition_facts.length,catalog.cards[0].nutrition_facts.length)
  assert.ok(csv.includes('"3";"pendente-aveia";"aveia";"";"Aveia"'))
  const filled=lib.writeCsv(lib.V2_CATALOG_COLUMNS,[{versao_modelo:'2',produto_id:'pendente-aveia',ingrediente_slug:'aveia',nome:'Aveia',categoria:'Cereais',preco_estimado:'8,50',imagem_url:'https://example.test/aveia.jpg',embalagem:'Pacote 1 kg',conteudo_embalagem:1000,unidade_embalagem:'g',nutrientes_json:'[{"key":"calories","label":"Calorias","unit":"kcal","value":3500}]',ativo:'sim'}])
  const created=lib.planTransfer('catalog',filled,{...catalog,ingredients},null)
  assert.equal(created.errors.length,0,JSON.stringify(created.errors))
  assert.equal(created.rows[0].action,'create')
  assert.equal(created.rows[0].payload.linked_ingredient_slug,'aveia')
})

test('CSV preserva células vazias e exige dados completos para produto novo', () => {
  const lib=transferLib(),{catalog}=transferFixture()
  const partial=lib.writeCsv(lib.V2_CATALOG_COLUMNS,[{versao_modelo:'2',produto_id:'rice1',nome:'Arroz alterado'}])
  const plan=lib.planTransfer('catalog',partial,catalog,null)
  assert.equal(plan.errors.length,0)
  assert.equal(plan.rows[0].action,'update')
  assert.equal(plan.rows[0].payload.name,'Arroz alterado')
  const contradictory=lib.planTransfer('catalog',lib.writeCsv(lib.V2_CATALOG_COLUMNS,[{versao_modelo:'2',produto_id:'rice1',embalagem:'Pote 200 g'}]),catalog,null)
  assert.equal(contradictory.rows[0].payload.package_display,'1000 g')
  assert.equal(plan.rows[0].payload.kcal_per_package,3580)
  assert.equal(plan.rows[0].payload.linked_ingredient_slug,'arroz')
  assert.equal(JSON.stringify(plan.rows[0].payload.clinical_tags),JSON.stringify(['isDiabetesSafe','isHypertensionSafe']))
  const missing=lib.planTransfer('catalog',partial.replace('rice1','novo'),catalog,null)
  assert.equal(missing.errors.length,1)
  const csv=lib.exportCatalog([{...catalog.cards[0],id:'novo',clinical_tags:[]}])
  const created=lib.planTransfer('catalog',csv,catalog,null)
  assert.equal(created.errors.length,0)
  assert.equal(created.rows[0].action,'create')
  assert.equal(JSON.stringify(created.rows[0].payload.clinical_tags),JSON.stringify(['isDiabetesSafe','isHypertensionSafe']))
  const withoutNutrition={versao_modelo:'2',produto_id:'novo',nome:'Produto novo',categoria:'Mercearia',imagem_url:'https://example.test/novo.jpg',embalagem:'Pacote 1 kg',conteudo_embalagem:'1000',unidade_embalagem:'g',nutrientes_json:'',ativo:'sim'}
  assert.match(lib.planTransfer('catalog',lib.writeCsv(lib.V2_CATALOG_COLUMNS,[withoutNutrition]),catalog,null).errors[0].message,/nutrientes_json/)
  const clear=lib.planTransfer('catalog',lib.writeCsv(lib.V2_CATALOG_COLUMNS,[{versao_modelo:'2',produto_id:'rice1',nutrientes_json:'[]'}]),catalog,null)
  assert.equal(clear.errors.length,0)
  assert.deepEqual(Array.from(clear.rows[0].payload.nutrition_facts),[])
})

test('CSV rejeita formato antigo, coluna desconhecida, duplicata, unidade inválida e aspas abertas', () => {
  const lib=transferLib(),{catalog}=transferFixture(), csv=lib.exportCatalog(catalog.cards)
  for (const bad of [
    'slug,price\narroz,4.29', csv.replace('versao_modelo','coluna_ignorada'),
    csv.replace('"3"','"1"'),
    lib.exportCatalog([catalog.cards[0],catalog.cards[0]]),
    lib.exportCatalog([{...catalog.cards[0],package_unit:'L'}]),
    lib.writeCsv(lib.V2_CATALOG_COLUMNS,[{versao_modelo:'2',produto_id:'rice1',nutrientes_json:'[{"key":"protein","label":"Proteínas","unit":"g","value":-1}]'}]),
    lib.writeCsv(lib.V2_CATALOG_COLUMNS,[{versao_modelo:'2',produto_id:'rice1',nutrientes_json:'not-json'}]),
    csv+'"aspas abertas', lib.writeCsv(lib.V2_CATALOG_COLUMNS,[]),
    lib.exportCatalog([{...catalog.cards[0],image_url:'javascript:alert(1)'}]),
  ]) assert.ok(lib.planTransfer('catalog',bad,catalog,null).errors.length>0,bad)
})

test('CSV protege fórmulas de planilha sem corromper o nome no retorno', () => {
  const lib=transferLib(),{catalog}=transferFixture()
  for (const name of ['=1+1',"'=1+1",'@nome',"'nome",'Nome\ncom quebra']) {
    const card={...catalog.cards[0],name}, csv=lib.exportCatalog([card])
    const plan=lib.planTransfer('catalog',csv,{...catalog,cards:[card]},null)
    assert.equal(plan.errors.length,0)
    assert.equal(plan.rows[0].action,'unchanged')
    assert.equal(plan.rows[0].payload.name,name)
  }
})

test('ofertas CSV validam mercado cadastrado, semana, data, link, confirmação e condições', () => {
  const lib=transferLib(),{catalog,edition,quote}=transferFixture()
  const row={versao_modelo:'1',semana_id:'week1',produto_id:'rice1',mercado_id:'market2',url_compra:'https://b.test/arroz',preco:'4,79',pesquisado_em:'2020-01-01T09:00:00-03:00',confirmado:'nao',quantidade_minima:'1',exige_clube:'nao'}
  const plan=lib.planTransfer('offers',lib.writeCsv(lib.OFFER_COLUMNS,[row]),catalog,edition)
  assert.equal(plan.errors.length,0)
  assert.equal(plan.rows[0].action,'create')
  assert.equal(plan.rows[0].payload.price,4.79)
  assert.equal(plan.rows[0].payload.confirmed,false)
  assert.equal(plan.rows[0].payload.researched_at,'2020-01-01T12:00:00.000Z')
  for (const override of [{semana_id:'week2'},{produto_id:'desconhecido'},{mercado_id:'ausente'},{url_compra:''},{confirmado:''},{pesquisado_em:'2020-01-01T12:00:00'},{pesquisado_em:'2999-01-01T12:00:00Z'},{pesquisado_em:'2020-02-30T12:00:00Z'},{quantidade_minima:'1,5'},{preco:'4.299'}]) {
    assert.ok(lib.planTransfer('offers',lib.writeCsv(lib.OFFER_COLUMNS,[{...row,...override}]),catalog,edition).errors.length>0,JSON.stringify(override))
  }
  const inactive={...catalog,markets:catalog.markets.map(m=>({...m,active:false}))}
  assert.ok(lib.planTransfer('offers',lib.writeCsv(lib.OFFER_COLUMNS,[row]),inactive,edition).errors.length)
  // Existing inactive offers can be exported and read unchanged without writing them again.
  assert.equal(lib.planTransfer('offers',lib.exportOffers(edition),inactive,edition).rows[0].action,'unchanged')
  assert.equal(quote.price,'4.29')
})

function transferRouteFixture({valid=true,failAt=0}={}) {
  const lib=transferLib(),f=transferFixture(),writes=[]
  const route=load('src/lib/grocery-transfer-route.ts',groceryMocks({
    '@/lib/adminAuth':{verifyAdminSessionToken:async()=>({valid})},
    '@/lib/grocery-transfer':lib,
    '@/lib/gateway':{
      groceryRetailGateway:async(action,body)=>{if(action==='list')return f.catalog;writes.push(body);if(failAt&&writes.length===failAt)throw new Error('Gateway 503 indisponível');return {}},
      groceryEditorialGateway:async(action,id,body)=>{
        assert.equal(id,'week1')
        if(action==='get')return f.edition
        assert.equal(body.expected_revision,f.edition.edition.revision)
        writes.push(body); if(failAt&&writes.length===failAt)throw new Error('Gateway 503 indisponível')
        f.edition.edition.revision++; f.edition.quotes=f.edition.quotes.filter(q=>q.market_id!==body.payload.market_id).concat(body.payload)
        return f.edition
      },
    },
  }))
  const request=body=>route.groceryTransferRoute(new Request('http://localhost',{method:'POST',body:JSON.stringify(body)}))
  return {...f,lib,writes,request}
}

test('rota CSV exige sessão, prévia revisada e nenhuma linha inválida antes de gravar',async()=>{
  const denied=transferRouteFixture({valid:false})
  assert.equal((await denied.request({})).status,401)
  const f=transferRouteFixture(), csv=f.lib.exportCatalog([{...f.card,name:'Alterado'}])
  const body={kind:'catalog',action:'preview',csv}
  const preview=await (await f.request(body)).json()
  assert.equal(f.writes.length,0)
  assert.equal((await f.request({...body,action:'apply',digest:'inventado'})).status,409)
  f.catalog.cards[0].price_avg='8.00'
  assert.equal((await f.request({...body,action:'apply',digest:preview.data.digest})).status,409)
  assert.equal(f.writes.length,0)
  const bad=f.lib.exportCatalog([{...f.card,id:'novo',image_url:'http://inseguro.test/img'}])
  const invalid=await (await f.request({...body,csv:bad})).json()
  assert.equal((await f.request({...body,csv:bad,action:'apply',digest:invalid.data.digest})).status,422)
  assert.equal(f.writes.length,0)
})

test('importação CSV renomeia o ingrediente vinculado pelo ID e sincroniza suas embalagens',async()=>{
  const f=transferRouteFixture()
  const csv=f.lib.exportCatalog([{...f.card,name:'Arroz Integral'}])
  const body={kind:'catalog',action:'preview',csv}
  const preview=await (await f.request(body)).json()
  const applied=await (await f.request({...body,action:'apply',digest:preview.data.digest})).json()
  assert.equal(applied.data.result.status,'complete')
  assert.equal(f.writes.length,1)
  assert.equal(f.writes[0].kind,'food')
  assert.equal(f.writes[0].payload.card.id,'rice1')
  assert.equal(f.writes[0].payload.card.name,'Arroz Integral')
  assert.equal(f.writes[0].payload.card.linked_ingredient_slug,'arroz')
})

test('rota CSV relata linhas confirmadas quando a gravação é interrompida',async()=>{
  const f=transferRouteFixture({failAt:2})
  const csv=f.lib.exportCatalog([{...f.card,name:'Primeiro'}, {...f.card,id:'novo',name:'Segundo',linked_ingredient_slug:null}])
  const body={kind:'catalog',action:'preview',csv}
  const preview=await (await f.request(body)).json()
  const result=await (await f.request({...body,action:'apply',digest:preview.data.digest})).json()
  assert.equal(result.data.result.status,'partial')
  assert.equal(result.data.result.savedLines.length,1)
  assert.equal(result.data.result.savedLines[0],2)
  assert.equal(result.data.result.failedLine,3)
  assert.match(result.data.result.message,/sem confirmação/)
})

test('CSV limita linhas, tamanho e tipos antes de executar operações', async () => {
  const f=transferRouteFixture(),lib=f.lib
  const tooMany=lib.exportCatalog(Array.from({length:lib.TRANSFER_LIMIT+1},(_,i)=>({...f.card,id:`p${i}`})))
  assert.match(lib.planTransfer('catalog',tooMany,f.catalog,null).errors[0].message,/linhas por lote/)
  assert.match(lib.planTransfer('catalog','x'.repeat(lib.TRANSFER_BYTES+1),f.catalog,null).errors[0].message,/10 MiB/)
  for(const body of [null,[],{kind:'catalog',action:'apply',csv:9},{kind:'offers',action:'preview',csv:'x'},{kind:'catalog',action:'preview',csv:'x'.repeat(lib.TRANSFER_BYTES+1)}]) {
    assert.equal((await f.request(body)).status,422)
  }
  assert.equal(f.writes.length,0)
})

function collectorFixture(catalogOverride) {
  const f=transferFixture(),lib=transferLib()
  const collector=load('src/lib/grocery-collector.ts',{'./grocery-transfer':lib})
  const catalog=catalogOverride||f.catalog
  const storage=new Map()
  const context={window:{},location:{href:'https://example.test/arroz',origin:'https://example.test'},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},URL,TextEncoder,Date,console:{info:()=>{}}}
  const script=collector.collectorScript(catalog,f.edition)
  const browser=vm.createContext(context)
  vm.runInContext(script,browser)
  return {...f,catalog,lib,collector,browser,script,get api(){return browser.window.BragaColeta}}
}

test('kit de coleta fornece IDs reais, embalagens, mercados ativos e links conhecidos sem sessão',()=>{
  const f=collectorFixture()
  const kit=f.collector.collectorKit(f.catalog,f.edition)
  assert.equal(kit.semana_id,'week1')
  assert.equal(kit.produtos[0].produto_id,'rice1')
  assert.equal(kit.produtos[0].conteudo_embalagem,1000)
  assert.equal(kit.links_conhecidos[0].url_compra,f.quote.product_store_url)
  assert.ok(!f.script.includes('braga_admin_token'))
  assert.ok(!f.script.includes('fetch('))
})

test('gerador produz CSV importável com URL relativa, preço observado e data sem confirmar automaticamente',()=>{
  const f=collectorFixture()
  f.api.mercado('market1')
  const row=f.api.registrar({produto_id:'rice1',url_compra:'/produto?sku=arroz#foto',preco:'R$\u00a04,29',conteudo_embalagem:1000,unidade_embalagem:'g',confirmado:'sim',condicoes:'Oferta; "clube"\nSomente loja',exige_clube:true,quantidade_minima:2})
  assert.equal(row.preco,4.29)
  assert.equal(row.url_compra,'https://example.test/produto?sku=arroz')
  assert.equal(row.confirmado,'nao')
  const files=f.api.arquivos()
  assert.equal(files.length,1)
  const plan=f.lib.planTransfer('offers',files[0].conteudo,f.catalog,f.edition)
  assert.equal(plan.errors.length,0,JSON.stringify(plan.errors))
  assert.equal(plan.rows[0].payload.confirmed,false)
  assert.equal(plan.rows[0].payload.minimum_quantity,2)
  assert.equal(plan.rows[0].payload.membership_required,true)
})

test('gerador separa imagem da compra e preserva nutrição no CSV de atualização',()=>{
  const f=collectorFixture()
  f.api.imagem('rice1','https://images.test/foto.jpg')
  const files=f.api.arquivos()
  assert.equal(files.length,1)
  const plan=f.lib.planTransfer('catalog',files[0].conteudo,f.catalog,null)
  assert.equal(plan.errors.length,0)
  assert.equal(plan.rows[0].payload.image_url,'https://images.test/foto.jpg')
  assert.equal(plan.rows[0].payload.kcal_per_package,3580)
  assert.equal(plan.rows[0].payload.price_avg,4.29)
})

test('gerador rejeita outro tamanho, mercado desconhecido, URL vazia e preço ambíguo',()=>{
  const f=collectorFixture()
  f.api.mercado('market1')
  const row={produto_id:'rice1',url_compra:'https://a.test/arroz',preco:4.29,conteudo_embalagem:1000,unidade_embalagem:'g'}
  for(const patch of [{conteudo_embalagem:5000},{unidade_embalagem:'kg'},{mercado_id:'outro'},{produto_id:'desconhecido'},{url_compra:''},{url_compra:'javascript:alert(1)'},{preco:'4,29 por kg'},{preco:'1.234,56'},{quantidade_minima:0},{exige_clube:'sim'}]) assert.throws(()=>f.api.registrar({...row,...patch}))
  assert.equal(f.api.resumo().ofertas,0)
})

test('gerador recupera a coleta após reinjeção e atualiza a mesma oferta sem duplicar',()=>{
  const f=collectorFixture()
  const row={produto_id:'rice1',mercado_id:'market1',url_compra:'https://a.test/arroz',preco:4.29,conteudo_embalagem:1000,unidade_embalagem:'g'}
  f.api.registrar(row)
  vm.runInContext(f.script,f.browser)
  assert.equal(f.api.resumo().ofertas,1)
  f.api.registrar({...row,preco:4.79})
  assert.equal(f.api.resumo().ofertas,1)
  const plan=f.lib.planTransfer('offers',f.api.arquivos()[0].conteudo,f.catalog,f.edition)
  assert.equal(plan.rows[0].payload.price,4.79)
})

test('gerador divide a coleta em lotes aceitos pelo importador',()=>{
  const base=transferFixture().catalog
  const catalog={...base,cards:Array.from({length:401},(_,i)=>({...base.cards[0],id:`rice${i}`}))}
  const f=collectorFixture(catalog)
  f.api.mercado('market1')
  for(let i=0;i<401;i++) f.api.registrar({produto_id:`rice${i}`,url_compra:`https://a.test/${i}`,preco:4.29,conteudo_embalagem:1000,unidade_embalagem:'g'})
  const files=f.api.arquivos()
  assert.equal(files.length,Math.ceil(401/f.lib.TRANSFER_LIMIT))
  let total=0
  for(const file of files){const plan=f.lib.planTransfer('offers',file.conteudo,f.catalog,f.edition);assert.equal(plan.errors.length,0);total+=plan.rows.length}
  assert.equal(total,401)
})

test('card usa o nome canônico do ingrediente vinculado, preservando o identificador', () => {
  const { buildCatalog } = load('src/lib/grocery-catalog.ts', {})
  const ingredient = { slug:'abacate-manteiga', name:'Abacate Manteiga', group:'Frutas', active:true }
  const card = { id:'avocado430', name:'Abacate', linked_ingredient_slug:'abacate-manteiga', active:true }
  const entries = buildCatalog([ingredient],[card])
  assert.equal(entries.length,1)
  assert.equal(entries[0].name,'Abacate Manteiga')
  assert.equal(entries[0].ingredient.slug,'abacate-manteiga')
  assert.equal(entries[0].cards[0].id,'avocado430')
  assert.equal(buildCatalog([ingredient],[])[0].name,'Abacate Manteiga')
})

test('CSV impede dois nomes concorrentes para embalagens do mesmo ingrediente', () => {
  const f=transferFixture(),lib=transferLib()
  const csv=lib.exportCatalog([{...f.card,name:'Arroz Especial'},{...f.card,id:'rice5',name:'Outro Arroz'}])
  const plan=lib.planTransfer('catalog',csv,f.catalog,null)
  assert.equal(plan.errors.length,2)
  assert.match(plan.errors[0].message,/único nome/)
  const one=lib.planTransfer('catalog',lib.exportCatalog([{...f.card,name:'Arroz Especial'}]),f.catalog,null)
  assert.equal(one.errors.length,0)
})

test('CSV de fibras distingue ausente e zero e mantém a informação na coleta de imagem', () => {
  const f=transferFixture(),lib=transferLib()
  for(const fiber of [null,0,12.5]){
    const nutrition_facts=f.card.nutrition_facts.filter(item=>item.key!=='fiber').concat(fiber===null?[]:[{key:'fiber',label:'Fibras alimentares',unit:'g',value:fiber}])
    const card={...f.card,fiber_g:fiber,nutrition_facts}
    const catalog={...f.catalog,cards:[card]}
    const plan=lib.planTransfer('catalog',lib.exportCatalog([card]),catalog,null)
    assert.equal(plan.errors.length,0)
    assert.equal(plan.rows[0].payload.fiber_g,fiber)
    assert.equal(plan.rows[0].action,'unchanged')
  }
  const card={...f.card,fiber_g:12.5,nutrition_facts:[...f.card.nutrition_facts,{key:'fiber',label:'Fibras alimentares',unit:'g',value:12.5}]}
  const plan=lib.planTransfer('catalog',lib.exportCatalog([{...card,image_url:'https://a.test/nova.jpg',fiber_g:null}]),{...f.catalog,cards:[card]},null)
  assert.equal(plan.errors.length,0)
  assert.equal(plan.rows[0].payload.fiber_g,12.5)
  assert.equal(plan.rows[0].payload.image_url,'https://a.test/nova.jpg')
})


test('cadastro único salva alimento e fonte juntos sem uma segunda ficha de ingrediente', async () => {
  const calls = []
  const route = load('src/lib/grocery-retail-route.ts', {
    '@/lib/adminAuth': { verifyAdminSessionToken: async () => ({ valid: true }) },
    '@/lib/gateway': { groceryRetailGateway: async (action, payload) => { calls.push({ action, payload }); return {} } },
    '@/lib/grocery-gateway-error': { gatewayFailure: () => ({ status: 422, message: 'Inválido' }) },
  })
  const body = { kind: 'food', payload: { card: { id: 'oleo-900', name: 'Óleo de Soja', category: 'Óleos vegetais', package_net_value: 900, package_unit: 'ml', price_avg: 9.9 }, reference: { market_id: 'fonte', last_updated: '2026-10-18T00:00:00Z' } } }
  const response = await route.groceryRetailRoute(new Request('http://localhost', { method: 'PUT', body: JSON.stringify(body) }), 'save')
  assert.equal(response.status, 200)
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0].payload)), body)
})


test('sugestão nutricional exige sessão e valida conteúdo sem escrever no catálogo', async () => {
  const calls = []
  const mocks = {
    '@/lib/adminAuth': { verifyAdminSessionToken: async () => ({ valid: false }) },
    '@/lib/gateway': { groceryNutritionSuggestions: async params => { calls.push(params); return { candidates: [] } } },
    '@/lib/grocery-gateway-error': { gatewayFailure: () => ({ status: 503, message: 'Indisponível' }) },
  }
  const make = query => new Request('http://localhost/api/admin/grocery-nutrition-suggestions?' + query)
  const unauthorized = load('src/lib/grocery-nutrition-route.ts', mocks)
  assert.equal((await unauthorized.groceryNutritionRoute(make('q=Óleo&amount=900&unit=ml'))).status, 401)
  assert.equal(calls.length, 0)
  mocks['@/lib/adminAuth'] = { verifyAdminSessionToken: async () => ({ valid: true }) }
  const route = load('src/lib/grocery-nutrition-route.ts', mocks)
  for (const query of ['q=a&amount=900&unit=ml', 'q=óleo&amount=NaN&unit=ml', 'q=óleo&amount=900&unit=L', 'q=ovo&amount=1.5&unit=un', 'q=leite&amount=1000&unit=ml&total_grams=0']) {
    assert.equal((await route.groceryNutritionRoute(make(query))).status, 422)
  }
  assert.equal(calls.length, 0)
  const response = await route.groceryNutritionRoute(make('q=Óleo%20de%20Soja&amount=900&unit=ml'))
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0])), { q: 'Óleo de Soja', amount: '900', unit: 'ml' })
})


test('referência nutricional detecta troca de embalagem e ajustes manuais', () => {
  const { referenceIsStale, referenceWasEdited } = load('src/lib/grocery-nutrition-reference.ts', {})
  const fact = { key: 'fat', label: 'Gorduras', unit: 'g', value: 828, reference: { package_amount: 900, package_unit: 'ml', query_name: 'Óleo de Soja', nutrient_unit: 'g', suggested_value: 828 } }
  assert.equal(referenceIsStale([fact], 'Óleo de Soja', 900, 'ml'), false)
  assert.equal(referenceIsStale([fact], 'Óleo de Soja', 1000, 'ml'), true)
  assert.equal(referenceIsStale([fact], 'Leite', 900, 'ml'), true)
  assert.equal(referenceIsStale([fact], 'Óleo de Soja', 900, 'g'), true)
  assert.equal(referenceWasEdited(fact), false)
  assert.equal(referenceWasEdited({ ...fact, value: 827 }), true)
  assert.equal(referenceWasEdited({ ...fact, unit: 'mg' }), true)
  assert.equal(referenceIsStale([{ key: 'fat', value: 10 }], 'Óleo', 900, 'ml'), false)
})


test('gateway encaminha busca de composição em rota fixa com caracteres codificados', async () => {
  const calls = []
  const gateway = load('src/lib/gateway.ts', {}, async (url, init) => { calls.push({ url, init }); return { ok: true, json: async () => ({ candidates: [] }) } })
  await gateway.groceryNutritionSuggestions({ q: 'Óleo de Soja', amount: '900', unit: 'ml' })
  const url = new URL(calls[0].url)
  assert.equal(url.pathname, '/api/admin/grocery/nutrition-suggestions')
  assert.equal(url.searchParams.get('q'), 'Óleo de Soja')
  assert.equal(url.searchParams.get('amount'), '900')
  assert.equal(calls[0].init.cache, 'no-store')
})


test('CSV preserva origem nutricional e rejeita referência desatualizada após mudar unidade', () => {
  const {catalog,card}=transferFixture(), lib=transferLib()
  const reference={food_id:'TACO:2',food_name:'Arroz, integral, cru',source_name:'TACO',source_version:'4',source_url:'https://nepa.unicamp.br/publicacoes/',basis_g:100,value_per_100g:358,suggested_value:3580,nutrient_key:'calories',nutrient_unit:'kcal',package_amount:1000,package_unit:'g',package_mass_g:1000,density_g_per_ml:null,density_source_url:null,query_name:card.name,reviewed_at:'2026-10-18T00:00:00Z'}
  const withReference={...card,nutrition_facts:card.nutrition_facts.map(f => f.key === 'calories' ? {...f,reference} : f)}
  const current={...catalog,cards:[withReference]}
  const roundtrip=lib.planTransfer('catalog',lib.exportCatalog(current.cards),current,null)
  assert.equal(roundtrip.errors.length,0)
  assert.equal(roundtrip.rows[0].action,'unchanged')
  assert.deepEqual(JSON.parse(JSON.stringify(roundtrip.rows[0].payload.nutrition_facts[0].reference)),reference)
  const changed=lib.writeCsv(lib.V2_CATALOG_COLUMNS,[{versao_modelo:'2',produto_id:card.id,unidade_embalagem:'un',conteudo_embalagem:20}])
  assert.match(lib.planTransfer('catalog',changed,current,null).errors[0].message,/Recalcule/)
  const manual=lib.planTransfer('catalog',changed,catalog,null)
  assert.equal(manual.errors.length,0)
  assert.equal(manual.rows[0].payload.package_unit,'un')
  assert.equal(manual.rows[0].payload.package_net_value,20)
  const siblings={...catalog,cards:[card,{...card,id:'rice5'}]}
  assert.match(lib.planTransfer('catalog',changed,siblings,null).errors[0].message,/outras embalagens/)
})

test('CSV para preencher inclui imagens, preços, mercado, datas e todas as referências sem alterar o cadastro no retorno', () => {
  const f=transferFixture(),lib=transferLib()
  const quotes=[
    {market_id:'market1',market_name:'Mercado A',market_logo_url:'https://a.test/logo.png',website_url:'https://a.test',price:'4.10',product_store_url:'https://a.test/arroz',last_updated:'2026-01-10T12:30:00Z'},
    {market_id:'market2',market_name:'Mercado B',market_logo_url:'https://b.test/logo.png',website_url:'https://b.test',price:'4.50',product_store_url:'https://b.test/arroz',last_updated:'2026-01-12T10:00:00Z'}]
  const card={...f.card,updated_at:'2026-01-13T09:00:00Z',markets:quotes}
  const catalog={...f.catalog,cards:[card],markets:[...f.catalog.markets,{id:'market2',name:'Mercado B',active:true}]}
  const csv=lib.exportCatalogForCompletion(catalog.cards,catalog.ingredients,catalog.markets)
  for(const text of [card.image_url,'preco_market2','https://b.test/arroz','2026-01-12','https://a.test/arroz','nutrientes_json']) assert.ok(csv.includes(text),text)
  const roundtrip=lib.planTransfer('catalog',csv,catalog,null)
  assert.equal(roundtrip.errors.length,0,JSON.stringify(roundtrip.errors))
  assert.equal(roundtrip.rows[0].action,'unchanged')
  assert.equal(roundtrip.rows[0].reference,undefined)
  const oldCsv=lib.writeCsv(lib.LEGACY_CATALOG_COLUMNS,[{versao_modelo:'2',produto_id:card.id,imagem_url:'https://example.test/nova.jpg'}])
  const oldPlan=lib.planTransfer('catalog',oldCsv,catalog,null)
  assert.equal(oldPlan.errors.length,0)
  assert.equal(oldPlan.rows[0].payload.price_avg,4.29)
  assert.equal(oldPlan.rows[0].reference,undefined)
})

test('CSV importa preço observado, mercado, link e data pelo cadastro único e valida referências incompletas', async () => {
  const f=transferRouteFixture(),lib=f.lib
  const csv=lib.writeCsv(lib.V2_CATALOG_COLUMNS,[{versao_modelo:'2',produto_id:'rice1',preco_estimado:'4,90',preco_referencia:'4,50',mercado_id:'market1',preco_pesquisado_em:'2026-01-12',url_produto:'https://example.test/arroz'}])
  const body={kind:'catalog',action:'preview',csv}
  const preview=await (await f.request(body)).json()
  assert.equal(preview.data.plan.errors.length,0)
  const applied=await (await f.request({...body,action:'apply',digest:preview.data.digest})).json()
  assert.equal(applied.data.result.status,'complete')
  assert.equal(f.writes[0].kind,'food')
  assert.equal(f.writes[0].payload.card.price_avg,4.90)
  assert.deepEqual(JSON.parse(JSON.stringify(f.writes[0].payload.quotes[0])),{market_id:'market1',price:4.50,last_updated:'2026-01-12T00:00:00.000Z',product_store_url:'https://example.test/arroz'})
  for(const values of [{mercado_id:'market1'},{mercado_id:'unknown',preco_referencia:'5',preco_pesquisado_em:'2026-01-12'},{mercado_id:'market1',preco_referencia:'5',preco_pesquisado_em:'2026-02-30'}]){
    const bad=lib.writeCsv(lib.V2_CATALOG_COLUMNS,[{versao_modelo:'2',produto_id:'rice1',...values}])
    assert.ok(lib.planTransfer('catalog',bad,f.catalog,null).errors.length)
  }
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


test('CSV bloqueia lote com preço ausente ou zero antes de gravar qualquer linha', async () => {
  for (const price of ['', '0']) {
    const f=transferRouteFixture(),lib=f.lib
    const valid=lib.exportCatalog([{...f.card,name:'Nome atualizado'}])
    const invalid=lib.exportCatalog([{...f.card,id:'novo-sem-preco',linked_ingredient_slug:null,price_avg:price}])
    const csv=valid+invalid.slice(invalid.indexOf('\r\n')+2)
    const body={kind:'catalog',action:'preview',csv}
    const preview=await (await f.request(body)).json()
    assert.equal(preview.data.plan.errors.length,1)
    assert.equal(preview.data.plan.errors[0].line,3)
    assert.match(preview.data.plan.errors[0].message,/preco_estimado/)
    const applied=await f.request({...body,action:'apply',digest:preview.data.digest})
    assert.equal(applied.status,422)
    assert.equal(f.writes.length,0)
  }
})


test('CSV exporta e importa imagem_credito e imagem_credito_url preservando compatibilidade', async () => {
  const f=transferRouteFixture(),lib=f.lib
  const cardWithCredit={
    ...f.card,
    id:'card-credit',
    image_credit:'Autor da Foto / CC-BY-SA 4.0',
    image_credit_url:'https://commons.wikimedia.org/wiki/File:Example.jpg'
  }
  const csv=lib.exportCatalog([cardWithCredit])
  assert.ok(csv.includes('imagem_credito'))
  assert.ok(csv.includes('imagem_credito_url'))
  assert.ok(csv.includes('"Autor da Foto / CC-BY-SA 4.0"'))
  assert.ok(csv.includes('"https://commons.wikimedia.org/wiki/File:Example.jpg"'))

  // Importando produto com créditos
  const plan=lib.planTransfer('catalog',csv,{...f.catalog,cards:[cardWithCredit]},null)
  assert.equal(plan.errors.length,0)
  assert.equal(plan.rows[0].payload.image_credit,'Autor da Foto / CC-BY-SA 4.0')
  assert.equal(plan.rows[0].payload.image_credit_url,'https://commons.wikimedia.org/wiki/File:Example.jpg')

  // Compatibilidade: cabeçalho antigo sem as colunas de crédito ainda é aceito
  const legacyCols=lib.CATALOG_COLUMNS.filter(c => c !== 'imagem_credito' && c !== 'imagem_credito_url')
  const legacyCsv=lib.writeCsv(legacyCols,[{
    versao_modelo:'2',produto_id:f.card.id,nome:'Nome Atualizado',
    categoria:f.card.category,imagem_url:f.card.image_url,
    embalagem:f.card.package_display,conteudo_embalagem:f.card.package_net_value,
    unidade_embalagem:f.card.package_unit,nutrientes_json:JSON.stringify(f.card.nutrition_facts),
    ativo:'sim',preco_estimado:f.card.price_avg
  }])
  const legacyPlan=lib.planTransfer('catalog',legacyCsv,f.catalog,null)
  assert.equal(legacyPlan.errors.length,0)
  assert.equal(legacyPlan.rows[0].payload.name,'Nome Atualizado')

  // URL inválida no crédito é rejeitada
  const badUrlCsv=lib.writeCsv(lib.V2_CATALOG_COLUMNS,[{
    ...cardWithCredit,
    versao_modelo:'2',produto_id:f.card.id,
    conteudo_embalagem:f.card.package_net_value,unidade_embalagem:f.card.package_unit,
    nutrientes_json:JSON.stringify(f.card.nutrition_facts),ativo:'sim',
    imagem_credito_url:'not-a-valid-url'
  }])
  const badPlan=lib.planTransfer('catalog',badUrlCsv,f.catalog,null)
  assert.equal(badPlan.errors.length,1)
  assert.match(badPlan.errors[0].message,/imagem_credito_url/)
})

test('gateway preserva configuração de carrinho e SKU nas mutações de varejo', async () => {
  const calls = []
  const gateway = load('src/lib/gateway.ts', {}, async (url, init) => {
    calls.push({ url, init })
    return { ok: true, json: async () => ({ success: true }) }
  })
  const mutations = [
    { kind: 'market', payload: { id: 'a', name: 'Mercado A', cart_type: 'VTEX', cart_url_template: 'https://a.test/add?{items}' } },
    { kind: 'quote', payload: { card_id: 'rice1', market_id: 'a', price: '4.29', product_sku: '00123', product_store_url: 'https://a.test/rice', in_stock: false, last_updated: '2026-01-01T00:00:00Z', last_verified_at: '2026-01-02T00:00:00Z' } },
  ]
  for (const mutation of mutations) await gateway.groceryRetailGateway('save', mutation)
  assert.equal(calls.length, 2)
  calls.forEach((call, index) => {
    assert.equal(call.init.method, 'PUT')
    assert.match(call.url, /\/api\/admin\/grocery\/retail$/)
    assert.deepEqual(JSON.parse(call.init.body), mutations[index])
  })
})

function curationLib() { return load('src/lib/grocery-curation.ts') }
function curationFixture(count = 10) {
  const { card } = transferFixture()
  const markets = Array.from({ length: count }, (_, i) => ({ id: `m${i}`, name: `Mercado ${i}`, active: true, logo_url: `https://m${i}.test/logo.png`, website_url: `https://m${i}.test` }))
  const product = { ...card, barcode_ean: '4006381333931', markets: markets.map((market, i) => ({ market_id: market.id, price: `${i + 1}.00`, product_sku: `00${i}`, product_store_url: `https://m${i}.test/product`, in_stock: i !== 0, last_updated: '2026-01-01T12:30:00Z', last_verified_at: '2026-01-02T10:00:00Z' })) }
  return { card: product, markets }
}

test('curadoria reúne dez preços, SKUs e links em um único food e não envia preço manual', async () => {
  const lib = curationLib(), { card, markets } = curationFixture()
  const rows = lib.curationQuoteDrafts(markets, card, '2026-10-25')
  const payload = lib.curationFood(card, rows, '2026-10-25')
  assert.equal(payload.quotes.length, 10)
  assert.equal(payload.card.barcode_ean, '4006381333931')
  assert.equal(payload.card.price_avg, undefined)
  assert.equal(payload.quotes[0].product_sku, '000')
  assert.equal(payload.quotes[0].in_stock, false)
  assert.equal(payload.quotes[0].last_updated, '2026-01-01T12:30:00Z')
  assert.equal(payload.quotes[0].last_verified_at, '2026-01-02T10:00:00Z')
  const calls = []
  const route = load('src/lib/grocery-retail-route.ts', {
    '@/lib/adminAuth': { verifyAdminSessionToken: async () => ({ valid: true }) },
    '@/lib/gateway': { groceryRetailGateway: async (action, body) => { calls.push({ action, body }); return { success: true } } },
    '@/lib/grocery-gateway-error': { gatewayFailure: () => ({ status: 422, message: 'Inválido' }) },
  })
  const response = await route.groceryRetailRoute(new Request('http://localhost', { method: 'PUT', body: JSON.stringify({ kind: 'food', payload }) }), 'save')
  assert.equal(response.status, 200)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].action, 'save')
  assert.equal(calls[0].body.kind, 'food')
  assert.equal(calls[0].body.payload.quotes.length, 10)
})

test('preço limpo envia remoção explícita e mercado não cotado continua ausente', () => {
  const lib = curationLib(), { card, markets } = curationFixture(2)
  const rows = lib.curationQuoteDrafts([...markets, { id: 'new', name: 'Novo', active: true }, { id: 'retired', name: 'Inativo', active: false }], card, '2026-10-25')
  rows[0].price = ''
  rows[1].price = '4,29'
  assert.equal(rows.length, 3)
  assert.equal(rows[2].in_stock, true)
  assert.equal(rows[2].date, '2026-10-25')
  const quotes = lib.curationFood(card, rows, '2026-10-25').quotes
  assert.deepEqual(JSON.parse(JSON.stringify(quotes[0])), { market_id: 'm0', price: null })
  assert.equal(quotes[1].price, '4.29')
  assert.equal(quotes.length, 2)
  assert.equal(lib.curationFood(card, [], '2026-10-25').quotes.length, 0)
})

test('média usa centavos e embalagem converte kg/L sem alterar a dimensão', () => {
  const lib = curationLib()
  assert.equal(lib.curationAverage([{ price: '0,01' }, { price: '0,02', in_stock: false }]), .02)
  assert.equal(lib.curationAverage([{ price: '10' }, { price: '' }, { price: '20' }]), 15)
  assert.equal(lib.curationAverage([{ price: '' }]), null)
  assert.equal(lib.curationPackage('1,5', 'kg').package_net_value, 1500)
  assert.equal(lib.curationPackage('1,5', 'kg').package_unit, 'g')
  assert.equal(lib.curationPackage('0,9', 'L').package_net_value, 900)
  assert.equal(lib.curationPackage('0,9', 'L').package_unit, 'ml')
  assert.throws(() => lib.curationPackage('1.5', 'un'))
})

test('curadoria valida limite de dez mercados, EAN, preço e datas antes de enviar', () => {
  const lib = curationLib(), { card, markets } = curationFixture(11)
  assert.throws(() => lib.curationFood(card, lib.curationQuoteDrafts(markets, card)))
  assert.throws(() => lib.curationFood({ ...card, barcode_ean: '4006381333932' }, []))
  assert.equal(lib.curationEan('0036000291452'), '0036000291452')
  const row = lib.curationQuoteDrafts(markets.slice(0, 1), card)[0]
  assert.throws(() => lib.curationFood(card, [row, row]))
  for (const price of ['0', '-1', 'NaN', '1.001']) assert.throws(() => lib.curationFood(card, [{ ...row, price }]))
  for (const date of ['2026-02-30', '2026-10-26']) assert.throws(() => lib.curationFood(card, [{ ...row, date }], '2026-10-25'))
  assert.throws(() => lib.curationFood(card, [{ ...row, product_store_url: 'javascript:alert(1)' }]))
})

test('ficha renderiza os dez mercados juntos e somente um botão de salvamento', () => {
  const React = require('react'), { renderToStaticMarkup } = require('react-dom/server')
  const { card, markets } = curationFixture()
  const component = load('src/components/GroceryRetailManager.tsx', {
    'next/image': { __esModule: true, default: ({ src, alt }) => React.createElement('img', { src, alt }) },
    './GroceryPriceManager': {}, './GroceryTransferPanel': {},
    './GroceryNutritionAssistant': { __esModule: true, default: () => null },
    '@/lib/grocery-nutrition-reference': load('src/lib/grocery-nutrition-reference.ts'),
    '@/lib/grocery-catalog': load('src/lib/grocery-catalog.ts'),
    '@/lib/grocery-curation': curationLib(),
  })
  const html = renderToStaticMarkup(React.createElement(component.CardForm, { card, markets, busy: false, onSave: async () => {} }))
  assert.equal((html.match(/<form\b/g) || []).length, 1)
  assert.equal((html.match(/type="submit"/g) || []).length, 1)
  assert.equal((html.match(/data-market-id=/g) || []).length, 10)
  assert.equal((html.match(/aria-label="SKU em /g) || []).length, 10)
  assert.match(html, /Salvar Alimento &amp; Todas as Cotações/)
  assert.match(html, /4006381333931/)
  assert.doesNotMatch(html, /Mercado de referência|Preço de referência da embalagem|Salvar cotação em/)
})


test('CSV V3 exporta dez mercados ativos e preserva EAN, SKU e estoque no retorno', () => {
  const lib=transferLib(), f=transferFixture()
  const markets=Array.from({length:10},(_,i)=>({id:`loja-${i}`,name:`Loja ${i}`,active:true}))
  markets.push({id:'inativa',active:false})
  const card={...f.card,barcode_ean:'7891234567890',markets:markets.slice(0,5).map((m,i)=>({market_id:m.id,price:5+i,product_sku:`000${i}`,product_store_url:`https://example.test/${i}`,in_stock:i!==0,last_updated:'2026-01-12T12:00:00Z'}))}
  const catalog={...f.catalog,markets,cards:[card]}
  for(const csv of [lib.exportCatalog([card],markets),lib.exportCatalogForCompletion([card],[],markets)]) {
    const header=csv.split('\r\n')[0]
    for(const m of markets.slice(0,10)) for(const field of ['preco','sku','url','estoque','data']) assert.ok(header.includes(`${field}_${m.id}`))
    assert.ok(!header.includes('inativa'))
    assert.equal(header.split(';').length,66)
    const plan=lib.planTransfer('catalog',csv,catalog,null)
    assert.equal(plan.errors.length,0,JSON.stringify(plan.errors))
    assert.equal(plan.rows[0].action,'unchanged')
    assert.equal(plan.rows[0].payload.barcode_ean,'7891234567890')
    assert.equal(plan.rows[0].quotes.length,5)
    assert.equal(plan.rows[0].quotes[0].product_sku,'0000')
    assert.equal(plan.rows[0].quotes[0].in_stock,false)
  }
})

test('CSV V3 importa cinco cotações em lote, calcula média e valida cada mercado', async () => {
  const f=transferRouteFixture(),lib=f.lib
  f.catalog.markets.push(...Array.from({length:3},(_,i)=>({id:`extra${i}`,active:true})))
  const columns=lib.catalogColumns(f.catalog.markets)
  const row={versao_modelo:'3',produto_id:'rice1',codigo_barras_ean:'7891234567890'}
  for(const [i,m] of f.catalog.markets.entries()) Object.assign(row,{[`preco_${m.id}`]:`${i+1},50`,[`sku_${m.id}`]:`00${i}`,[`url_${m.id}`]:`https://example.test/${i}`,[`data_${m.id}`]:'2026-01-12'})
  const csv=lib.writeCsv(columns,[row]),body={kind:'catalog',action:'preview',csv}
  const preview=await (await f.request(body)).json()
  assert.equal(preview.data.plan.errors.length,0,JSON.stringify(preview.data.plan.errors))
  assert.equal(preview.data.plan.rows[0].payload.price_avg,3.5)
  assert.equal(preview.data.plan.rows[0].quotes.length,5)
  const applied=await (await f.request({...body,action:'apply',digest:preview.data.digest})).json()
  assert.equal(applied.data.result.status,'complete')
  assert.equal(f.writes[0].payload.quotes.length,5)
  assert.equal(f.writes[0].payload.card.barcode_ean,'7891234567890')
  for(const m of f.catalog.markets) for(const override of [
    {[`sku_${m.id}`]:'x'.repeat(201)}, {[`sku_${m.id}`]:'sku\ninválido'},
    {[`data_${m.id}`]:'2999-01-01'}, {[`data_${m.id}`]:'2026-02-30'},
    {[`url_${m.id}`]:'javascript:alert(1)'}, {[`estoque_${m.id}`]:'talvez'}, {[`preco_${m.id}`]:'0'}
  ]) assert.ok(lib.planTransfer('catalog',lib.writeCsv(columns,[{...row,...override}]),f.catalog,null).errors.length,JSON.stringify(override))
  assert.ok(lib.planTransfer('catalog',lib.writeCsv([...columns,'preco_desconhecido'],[row]),f.catalog,null).errors.length)
  assert.ok(lib.planTransfer('catalog',lib.writeCsv(columns.filter(c=>c!=='codigo_barras_ean'),[row]),f.catalog,null).errors.length)
  const defaults=lib.planTransfer('catalog',lib.writeCsv(lib.catalogColumns(f.catalog.markets),[{versao_modelo:'3',produto_id:'rice1',preco_market1:'5'}]),f.catalog,null,Date.parse('2026-10-25T12:00:00Z'))
  assert.equal(defaults.errors.length,0)
  assert.equal(defaults.rows[0].quotes[0].in_stock,true)
  assert.equal(defaults.rows[0].quotes[0].last_updated,'2026-10-25T00:00:00.000Z')
})

test('kit LLM é um ZIP íntegro com CSV V3, instruções e modelo de pendências para cada exportação', () => {
  const transfer=transferLib(), {unzipSync}=require('fflate')
  const strFromU8=bytes=>Buffer.from(bytes).toString('utf8')
  const kit=load('src/lib/grocery-transfer-kit.ts',{'./grocery-transfer':transfer})
  const {catalog}=transferFixture()
  catalog.ingredients.push({slug:'aveia',name:'Aveia',unit:'kg'})
  catalog.markets.push({id:'inativa',name:'Não incluir',active:false,website_url:'https://inativa.test'})
  catalog.markets[0].website_url='https://mercado-a.test'
  catalog.markets[1].website_url='https://mercado-b.test'
  const original=JSON.stringify(catalog)
  for(const mode of ['catalog','completion','empty']) {
    const zip=kit.catalogTransferKit(catalog,mode,new Date('2026-10-25T12:00:00Z'))
    const files=unzipSync(zip)
    assert.deepEqual(Object.keys(files).sort(),['INSTRUCOES-LLM.md','catalogo.csv','pendencias.csv'])
    const csv=strFromU8(files['catalogo.csv']),instructions=strFromU8(files['INSTRUCOES-LLM.md'])
    const expected=mode==='empty'?transfer.writeCsv(transfer.catalogColumns(catalog.markets),[]):mode==='completion'?transfer.exportCatalogForCompletion(catalog.cards,catalog.ingredients,catalog.markets):transfer.exportCatalog(catalog.cards,catalog.markets)
    assert.equal(csv,expected)
    assert.equal(strFromU8(files['pendencias.csv']),transfer.writeCsv(kit.PENDING_COLUMNS,[]))
    for(const column of transfer.CATALOG_COLUMNS) assert.ok(instructions.includes(column),column)
    for(const text of ['2026-10-25T12:00:00.000Z','https://mercado-a.test','https://mercado-b.test','market1','market2','Não invente','estoque vazio assume sim','data vazia assume','Sem preço, o portal ignora TODO o bloco','TEXTO','sem separador de milhar','fonte_confirmada','SOMENTE catalogo-preenchido.csv','1000 linhas']) assert.ok(instructions.includes(text),text)
    assert.ok(!instructions.includes('inativa.test'))
    assert.ok(!csv.includes('Não invente'))
    if(mode==='catalog') assert.equal(transfer.planTransfer('catalog',csv,catalog,null).rows[0].action,'unchanged')
  }
  assert.equal(JSON.stringify(catalog),original)
})
