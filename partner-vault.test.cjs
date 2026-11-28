// Testes locais do cofre zero-knowledge (WebCrypto real, sem rede e sem credenciais).
// Rode com: node --test partner-vault.test.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const nodeCrypto = require('node:crypto')

const PROGRAM_ID = 'prog-00000000-0000-4000-8000-000000000001'
const PATIENT_ID = 'pat-00000000-0000-4000-8000-000000000002'
const DOC_ID = 'doc-00000000-0000-4000-8000-000000000003'
const PASSPHRASE = 'frase-secreta-de-teste-com-12-mais'

const vod = load()
// O vault deriva 600k iterações PBKDF2; compartilhamos um cofre entre os testes pesados.
let sharedVaultPromise

function sharedVault() {
  sharedVaultPromise ??= vod.createVault(PASSPHRASE)
  return sharedVaultPromise
}

function load() {
  const filename = path.join(__dirname, 'src/lib/partner-vault-e2ee.ts')
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText
  const testModule = { exports: {} }
  const context = {
    module: testModule,
    exports: testModule.exports,
    require,
    process,
    Buffer,
    Date,
    TextEncoder,
    TextDecoder,
    console,
    setTimeout,
    clearTimeout,
    crypto: nodeCrypto.webcrypto,
    btoa,
    atob,
  }
  vm.runInNewContext(source, context, { filename })
  return testModule.exports
}

function bytesOf(arrayBuffer) {
  return new Uint8Array(arrayBuffer)
}

function equalBytes(a, b) {
  assert.equal(a.byteLength, b.byteLength)
  assert.deepEqual(Buffer.from(a), Buffer.from(b))
}

function randomBytes(size) {
  return new Uint8Array(nodeCrypto.randomFillSync(new Uint8Array(size)))
}

function findSequence(haystack, needle) {
  const h = Buffer.from(haystack)
  const n = Buffer.from(needle)
  return h.indexOf(n)
}

function docParams(overrides = {}) {
  return { programId: PROGRAM_ID, patientId: PATIENT_ID, docId: DOC_ID, ...overrides }
}

async function makeManifestEntry(kek, index) {
  const docId = `doc-${index}-0000-4000-8000-00000000000${index}`
  const plaintext = new TextEncoder().encode(`prontuario sintetico ${index}`).buffer
  const envelope = await vod.encryptVaultDocument({
    kek,
    programId: PROGRAM_ID,
    patientId: PATIENT_ID,
    docId,
    plaintext,
  })
  return {
    docId,
    docKind: index === 1 ? 'pdf' : 'image',
    friendlyName: `Documento ${index}`,
    fileSizeBytes: plaintext.byteLength,
    ciphertextSha256Hex: await vod.sha256Hex(envelope),
    savedAtISO: new Date().toISOString(),
  }
}

test('envelope roundtrip: PDF sintético de 1 MiB volta idêntico', async () => {
  const { kek } = await sharedVault()
  const plaintext = randomBytes(1024 * 1024)
  const envelope = await vod.encryptVaultDocument({
    kek,
    ...docParams(),
    plaintext: plaintext.buffer,
  })
  assert.equal(Object.prototype.toString.call(envelope), '[object ArrayBuffer]')
  const decrypted = await vod.decryptVaultDocument({ kek, ...docParams(), envelope })
  equalBytes(new Uint8Array(decrypted), plaintext)
  // Ciphertext + cabeçalho + tag GCM: o envelope sempre cresce.
  assert.ok(bytesOf(envelope).byteLength > plaintext.byteLength)
})

test('envelope com AAD trocado (programId/patientId/docId) falha fechado', async () => {
  const { kek } = await sharedVault()
  const plaintext = new TextEncoder().encode('conteudo do paciente').buffer
  const envelope = await vod.encryptVaultDocument({ kek, ...docParams(), plaintext })

  for (const overrides of [
    { programId: `${PROGRAM_ID}-outro` },
    { patientId: `${PATIENT_ID}-outro` },
    { docId: `${DOC_ID}-outro` },
  ]) {
    await assert.rejects(
      () => vod.decryptVaultDocument({ kek, ...docParams(overrides), envelope }),
      (error) => error instanceof vod.VaultTamperError,
    )
  }
})

test('envelope adulterado em magic/version/flags/ciphertext/truncamento falha fechado', async () => {
  const { kek } = await sharedVault()
  const plaintext = new TextEncoder().encode('conteudo autenticado').buffer
  const original = bytesOf(await vod.encryptVaultDocument({ kek, ...docParams(), plaintext }))

  const tampered = [
    (bytes) => {
      bytes[0] ^= 0xff
    },
    (bytes) => {
      bytes[7] ^= 0x01
    },
    (bytes) => {
      bytes[8] = 2
    },
    (bytes) => {
      bytes[9] = 1
    },
    (bytes) => {
      bytes[bytes.byteLength - 1] ^= 0x01
    },
    (bytes) => {
      bytes[24] ^= 0x01
    },
    (bytes) => {
      bytes[10] = 0xff
      bytes[11] = 0xff
    },
  ]

  for (const mutate of tampered) {
    const copy = new Uint8Array(original)
    mutate(copy)
    await assert.rejects(
      () => vod.decryptVaultDocument({ kek, ...docParams(), envelope: copy.buffer }),
      (error) => error instanceof vod.VaultTamperError,
    )
  }

  for (const length of [0, 4, 12, 24, original.byteLength - 17]) {
    await assert.rejects(
      () => vod.decryptVaultDocument({ kek, ...docParams(), envelope: original.slice(0, length).buffer }),
      (error) => error instanceof vod.VaultTamperError,
    )
  }
})

test('envelope não expõe o plaintext e nunca repete bytes entre duas cifragens', async () => {
  const { kek } = await sharedVault()
  const marker = 'MARCADOR-CLÍNICO-SIGILOSO-9f3c1a'
  const plaintext = new TextEncoder().encode(marker.repeat(64)).buffer
  const first = bytesOf(await vod.encryptVaultDocument({ kek, ...docParams(), plaintext }))
  const second = bytesOf(await vod.encryptVaultDocument({ kek, ...docParams(), plaintext }))

  assert.equal(findSequence(first, Buffer.from(marker)), -1)
  assert.equal(findSequence(first, new TextEncoder().encode(marker)), -1)
  assert.notDeepEqual(Buffer.from(first), Buffer.from(second))
  assert.notDeepEqual(first.slice(12, 24), second.slice(12, 24))

  const decrypted = await vod.decryptVaultDocument({ kek, ...docParams(), envelope: first.buffer })
  equalBytes(new Uint8Array(decrypted), new Uint8Array(plaintext))
})

test('manifest com 2 entries faz roundtrip e entry adulterada falha fechado', async () => {
  const { kek } = await sharedVault()
  const entries = [await makeManifestEntry(kek, 1), await makeManifestEntry(kek, 2)]
  const manifest = { schemaVersion: 1, entries }

  const payload = await vod.encryptManifest({ kek, ...docParams(), manifest })
  const wrapper = JSON.parse(new TextDecoder().decode(payload))
  assert.deepEqual(Object.keys(wrapper).sort(), ['ct', 'iv', 'v'])
  assert.equal(wrapper.v, 1)
  assert.match(wrapper.iv, /^[A-Za-z0-9+/]+={0,2}$/)
  assert.equal(Buffer.from(wrapper.iv, 'base64').byteLength, 12)
  // friendlyName só existe cifrado.
  assert.equal(findSequence(payload, Buffer.from('Documento 1')), -1)

  const decrypted = await vod.decryptManifest({ kek, ...docParams(), payload })
  // Objetos atravessam o realm do vm; comparamos pela forma serializada.
  assert.deepEqual(JSON.parse(JSON.stringify(decrypted)), manifest)

  // Wrapper “válido” mas com um byte do ciphertext alterado.
  const ct = Buffer.from(wrapper.ct, 'base64')
  ct[ct.length - 1] ^= 0x01
  const tamperedPayload = new TextEncoder().encode(JSON.stringify({ ...wrapper, ct: ct.toString('base64') }))
  await assert.rejects(
    () => vod.decryptManifest({ kek, ...docParams(), payload: tamperedPayload }),
    (error) => error instanceof vod.VaultTamperError,
  )

  // AAD de paciente diferente não abre o manifest.
  await assert.rejects(
    () =>
      vod.decryptManifest({
        kek,
        programId: PROGRAM_ID,
        patientId: `${PATIENT_ID}-outro`,
        payload,
      }),
    (error) => error instanceof vod.VaultTamperError,
  )

  // Wrapper inválido também falha fechado, sem tentar decifrar.
  for (const invalid of [
    new TextEncoder().encode('nao-e-json'),
    new TextEncoder().encode(JSON.stringify({ v: 2, iv: wrapper.iv, ct: wrapper.ct })),
    new TextEncoder().encode(JSON.stringify({ v: 1, iv: 'bm9wZQ==', ct: wrapper.ct })),
    new TextEncoder().encode(JSON.stringify({ v: 1, iv: wrapper.iv, ct: '***' })),
  ]) {
    await assert.rejects(
      () => vod.decryptManifest({ kek, ...docParams(), payload: invalid }),
      (error) => error instanceof vod.VaultTamperError,
    )
  }
})

test('unlock com passphrase correta abre a KEK; passphrase errada vira VaultLockedError', async () => {
  const { config, kek } = await sharedVault()

  const unlocked = await vod.unlockVaultWithPassphrase(config, PASSPHRASE)
  assert.equal(unlocked.extractable, true)
  assert.equal(unlocked.algorithm.name, 'AES-GCM')
  assert.equal(unlocked.algorithm.length, 256)

  const plaintext = new TextEncoder().encode('documento aberto pela KEK desbloqueada').buffer
  const envelope = await vod.encryptVaultDocument({ kek: unlocked, ...docParams(), plaintext })
  const decrypted = await vod.decryptVaultDocument({ kek, ...docParams(), envelope })
  equalBytes(new Uint8Array(decrypted), new Uint8Array(plaintext))

  for (const wrong of ['frase-secreta-de-teste-com-12-maisX']) {
    await assert.rejects(
      () => vod.unlockVaultWithPassphrase(config, wrong),
      (error) => error instanceof vod.VaultLockedError,
    )
  }
  await assert.rejects(
    () => vod.unlockVaultWithPassphrase(config, 'curta'),
    (error) => error instanceof vod.VaultLockedError,
  )
  await assert.rejects(
    () => vod.createVault('curta'),
    /pelo menos 12 caracteres/,
  )
})

test('código de recuperação abre o MESMO KEK (normalizado com hífens/minúsculas)', async () => {
  const { config, kek, recoveryCode } = await sharedVault()
  assert.match(recoveryCode, /^[0-9A-Z]{5}(-[0-9A-Z]{5}){5}-[0-9A-Z]{2}$/)
  assert.equal(recoveryCode.replace(/-/g, '').length, 32)

  const messy = `  ${recoveryCode.toLowerCase().replace(/-/g, ' - ')}  `
  const recovered = await vod.unlockVaultWithRecoveryCode(config, messy)
  assert.equal(recovered.type, 'secret')
  assert.equal(recovered.algorithm.name, 'AES-GCM')

  const plaintext = new TextEncoder().encode('prova de que a KEK recuperada é a mesma').buffer
  const envelope = await vod.encryptVaultDocument({ kek, ...docParams(), plaintext })
  const decrypted = await vod.decryptVaultDocument({ kek: recovered, ...docParams(), envelope })
  equalBytes(new Uint8Array(decrypted), new Uint8Array(plaintext))

  const wrongCodes = [vod.generateRecoveryCode(), 'nao-e-codigo', '']
  for (const wrong of wrongCodes) {
    await assert.rejects(
      () => vod.unlockVaultWithRecoveryCode(config, wrong),
      (error) => error instanceof vod.VaultLockedError,
    )
  }
})

test('generateRecoveryCode gera 32 chars Crockford válidos e sempre distintos', () => {
  const crockford = /^[0-9A-HJKMNP-TV-Z]{32}$/
  const codes = new Set()
  for (let i = 0; i < 3; i++) {
    const raw = vod.generateRecoveryCode()
    const normalized = vod.normalizeRecoveryCode(raw)
    assert.equal(normalized.length, 32)
    assert.match(normalized, crockford)
    assert.equal(raw.length, 32 + 6)
    codes.add(normalized)
  }
  assert.equal(codes.size, 3)
})

test('normalizeRecoveryCode aplica uppercase, remove separadores e mapeia I/L/O', () => {
  assert.equal(vod.normalizeRecoveryCode('abcde-fghij klmno'), 'ABCDEFGH1JK1MN0')
  assert.equal(vod.normalizeRecoveryCode('  i-l-o  '), '110')
  assert.equal(vod.normalizeRecoveryCode(''), '')
})

test('kekCheck/código/wrapped KEK não expõem segredos e config não guarda o KEK em claro', async () => {
  const { config, kek, recoveryCode } = await sharedVault()
  const kekRaw = new Uint8Array(await nodeCrypto.webcrypto.subtle.exportKey('raw', kek))
  assert.equal(kekRaw.byteLength, 32)

  const kekCheck = Buffer.from(config.kekCheckB64, 'base64')
  const wrapped = Buffer.from(config.wrappedKekRecoveryB64, 'base64')
  assert.equal(kekCheck.byteLength, 12 + 20 + 16)
  assert.equal(wrapped.byteLength, 60)

  for (const secret of [PASSPHRASE, recoveryCode, Buffer.from(kekRaw).toString('base64')]) {
    assert.equal(findSequence(kekCheck, Buffer.from(secret)), -1)
    assert.equal(findSequence(wrapped, Buffer.from(secret)), -1)
  }
  assert.equal(findSequence(wrapped, Buffer.from(kekRaw)), -1)

  const serialized = JSON.stringify(config)
  assert.equal(serialized.includes(PASSPHRASE), false)
  assert.equal(serialized.includes(recoveryCode), false)
  assert.equal(serialized.includes(Buffer.from(kekRaw).toString('base64')), false)
  assert.deepEqual(Object.keys(config).sort(), [
    'kdfAlgorithm',
    'kdfIterations',
    'kdfSaltB64',
    'kekCheckB64',
    'recoverySaltB64',
    'schemaVersion',
    'wrappedKekRecoveryB64',
  ])
  assert.equal(config.kdfAlgorithm, 'PBKDF2-SHA256')
  assert.equal(config.kdfIterations, 600000)
  assert.equal(config.schemaVersion, 1)
  assert.equal(Buffer.from(config.kdfSaltB64, 'base64').byteLength, 16)
  assert.equal(Buffer.from(config.recoverySaltB64, 'base64').byteLength, 16)
})

test('config corrompida (base64/tamanho/versão) falha fechado com VaultTamperError', async () => {
  const { config } = await sharedVault()
  const corrupted = [
    { ...config, kdfSaltB64: '' },
    { ...config, kdfSaltB64: '***' },
    { ...config, kdfSaltB64: 'AAAA' },
    { ...config, recoverySaltB64: 'AAAA' },
    { ...config, wrappedKekRecoveryB64: 'AAAA' },
    { ...config, kekCheckB64: 'AAAA' },
    { ...config, schemaVersion: 2 },
    { ...config, kdfAlgorithm: 'scrypt' },
    { ...config, kdfIterations: 0 },
    { ...config, kdfIterations: 1.5 },
    { ...config, kdfIterations: '600000' },
  ]
  for (const candidate of corrupted) {
    await assert.rejects(
      () => vod.unlockVaultWithPassphrase(candidate, PASSPHRASE),
      (error) => error instanceof vod.VaultTamperError,
    )
  }
  // Config íntegra mas de outro cofre: credencial não confere.
  const other = await vod.createVault('outra-frase-secreta-bem-longa')
  await assert.rejects(
    () => vod.unlockVaultWithPassphrase(other.config, PASSPHRASE),
    (error) => error instanceof vod.VaultLockedError,
  )
})

test('subchave do paciente é determinística e isolada por paciente/programa', async () => {
  const { kek } = await sharedVault()
  const first = await vod.derivePatientSubkey(kek, PROGRAM_ID, PATIENT_ID)
  const second = await vod.derivePatientSubkey(kek, PROGRAM_ID, PATIENT_ID)
  const otherPatient = await vod.derivePatientSubkey(kek, PROGRAM_ID, `${PATIENT_ID}-outro`)
  const otherProgram = await vod.derivePatientSubkey(kek, `${PROGRAM_ID}-outro`, PATIENT_ID)
  assert.equal(first.algorithm.name, 'AES-GCM')
  assert.equal(first.algorithm.length, 256)

  // Subchaves não são exportáveis; provamos igualdade/isolamento pelo uso criptográfico.
  const subtle = nodeCrypto.webcrypto.subtle
  const iv = new Uint8Array(12)
  const data = new Uint8Array([1, 2, 3, 4, 5])
  for (const key of [first, second]) {
    assert.equal(key.extractable, false)
    const sealed = await subtle.encrypt({ name: 'AES-GCM', iv }, first, data)
    const opened = await subtle.decrypt({ name: 'AES-GCM', iv }, key, sealed)
    assert.deepEqual(new Uint8Array(opened), data)
  }
  const sealed = await subtle.encrypt({ name: 'AES-GCM', iv }, first, data)
  for (const key of [otherPatient, otherProgram]) {
    await assert.rejects(
      () => subtle.decrypt({ name: 'AES-GCM', iv }, key, sealed),
      (error) => error.name === 'OperationError',
    )
  }
})

test('manifest inválido para cifragem é rejeitado antes de tocar no WebCrypto', async () => {
  const { kek } = await sharedVault()
  const base = await makeManifestEntry(kek, 1)
  const invalidManifests = [
    null,
    { schemaVersion: 2, entries: [] },
    { schemaVersion: 1, entries: 'nope' },
    { schemaVersion: 1, entries: [{ ...base, docId: '' }] },
    { schemaVersion: 1, entries: [{ ...base, fileSizeBytes: -1 }] },
    { schemaVersion: 1, entries: [{ ...base, fileSizeBytes: 1.5 }] },
    { schemaVersion: 1, entries: [{ ...base, ciphertextSha256Hex: 'xyz' }] },
    { schemaVersion: 1, entries: [{ ...base, savedAtISO: 'ontem' }] },
  ]
  for (const manifest of invalidManifests) {
    await assert.rejects(
      () => vod.encryptManifest({ kek, ...docParams(), manifest }),
      /manifest/i,
    )
  }
})
