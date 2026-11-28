// Regressões do white-label dinâmico do portal do parceiro.
//
// Cobertura:
//  1. paleta de marca: contraste WCAG AA, sanitização de hex e tokens CSS;
//  2. varredura estática: nenhuma cor fixa da Braga (identidade) sobrevive no
//     portal, e as telas principais consomem `var(--partner-primary)`;
//  3. metadados tenant-branded de /entrar e /ativar-2fa (nunca lançam).
//
// Executar: node --test partner-brand-ui.test.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const ROOT = __dirname

// Copiado de portal-auth.test.cjs: transpila o TS em memória para poder
// importar módulos do src/ sem build (o projeto não publica dist/ para testes).
function load(file, mocks = {}, fetchMock = global.fetch) {
  const filename = path.join(ROOT, file)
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
    require: id => (id in mocks ? mocks[id] : require(id)),
    process,
    Buffer,
    Date,
    TextEncoder,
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
  }
  vm.runInNewContext(source, context, { filename })
  return testModule.exports
}

const brandLib = load('src/lib/partner-brand.ts')
const BRAND_CSS_VARIABLES = [
  '--partner-primary',
  '--partner-primary-fg',
  '--partner-primary-hover',
  '--partner-primary-soft',
  '--partner-primary-border',
  '--partner-primary-ring',
]

// ───────────────────────────── paleta de marca ─────────────────────────────

test('contraste do texto sobre a cor primária segue WCAG AA', () => {
  const blue = brandLib.partnerBrandColors('#2563EB')
  assert.equal(blue.backgroundColor, '#2563EB')
  assert.equal(blue.color, '#FFFFFF')

  const yellow = brandLib.partnerBrandColors('#FDE047')
  assert.equal(yellow.backgroundColor, '#FDE047')
  assert.equal(yellow.color, '#000000')

  // Casos-limite: fundo muito claro pede texto preto, muito escuro pede branco.
  assert.equal(brandLib.partnerBrandColors('#FFFFFF').color, '#000000')
  assert.equal(brandLib.partnerBrandColors('#000000').color, '#FFFFFF')
  // O verde legado da Braga continua com contraste válido (compatibilidade).
  assert.equal(brandLib.partnerBrandColors('#00695C').color, '#FFFFFF')
})

test('cor inválida é sanitizada para a paleta neutra em toda a API pública', () => {
  const invalids = [null, undefined, '', 'azul', '#12', '#1234567', 'rgb(1,2,3)', '#GGGGGG', '  #2563EB']
  for (const invalid of invalids) {
    const colors = brandLib.partnerBrandColors(invalid)
    assert.equal(colors.backgroundColor, '#475569', `fallback neutro para ${String(invalid)}`)
    assert.equal(colors.color, '#FFFFFF')

    const palette = brandLib.partnerBrandPalette(invalid)
    assert.equal(palette.primary, '#475569')
    assert.equal(palette.primaryFg, '#FFFFFF')

    const vars = brandLib.partnerBrandCssVars(invalid)
    assert.equal(vars['--partner-primary'], '#475569')
    assert.equal(vars['--partner-primary-fg'], '#FFFFFF')
  }

  // Hex válido é normalizado em caixa alta.
  assert.equal(brandLib.sanitizePrimaryColor('#2563eb'), '#2563EB')
  assert.equal(brandLib.partnerBrandPalette('#2563eb').primary, '#2563EB')
})

test('paleta expõe as 6 variáveis CSS com derivados reativos via color-mix', () => {
  assert.deepEqual([...brandLib.PARTNER_BRAND_CSS_VARIABLES], BRAND_CSS_VARIABLES)

  const vars = brandLib.partnerBrandCssVars('#2563EB')
  assert.deepEqual(Object.keys(vars).sort(), [...BRAND_CSS_VARIABLES].sort())
  assert.equal(vars['--partner-primary'], '#2563EB')
  assert.equal(vars['--partner-primary-fg'], '#FFFFFF')

  for (const key of [
    '--partner-primary-hover',
    '--partner-primary-soft',
    '--partner-primary-border',
    '--partner-primary-ring',
  ]) {
    // Derivados precisam acompanhar a cor em tempo real sem recálculo no React.
    assert.match(vars[key], /^color-mix\(in srgb, var\(--partner-primary\)/, `${key} deriva da var`)
  }

  const palette = brandLib.partnerBrandPalette('#2563EB')
  assert.equal(palette.primary, '#2563EB')
  assert.equal(palette.primaryFg, '#FFFFFF')
  assert.match(palette.primaryHover, /var\(--partner-primary\)/)
  assert.match(palette.primarySoft, /var\(--partner-primary\)/)
  assert.match(palette.primaryBorder, /var\(--partner-primary\)/)
  assert.match(palette.primaryRing, /var\(--partner-primary\)/)
})

// ─────────────────────── varredura estática de marca ───────────────────────

function listTsx(dir) {
  const files = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...listTsx(full))
    else if (entry.name.endsWith('.tsx')) files.push(full)
  }
  return files
}

function rel(file) {
  return path.relative(ROOT, file).split(path.sep).join('/')
}

// A varredura cobre TODAS as páginas do portal, incluindo documentos/E2EE.
const PORTAL_PAGES = listTsx(path.join(ROOT, 'src', 'app', '(parceiro)'))
const BRAND_COMPONENTS = [
  'src/components/PartnerNav.tsx',
  'src/components/PartnerLogin.tsx',
  'src/components/PartnerLoginPage.tsx',
  'src/components/PartnerBrandMark.tsx',
].map(file => path.join(ROOT, file))
const PUBLIC_PAGES = ['src/app/entrar/page.tsx', 'src/app/ativar-2fa/page.tsx'].map(file =>
  path.join(ROOT, file),
)
const SWEPT_FILES = [...PORTAL_PAGES, ...BRAND_COMPONENTS, ...PUBLIC_PAGES]

// Identidade fixa da Braga Saúde: proibida em qualquer arquivo varrido.
// (Verde esmeralda/âmbar/vermelho de STATUS continuam permitidos logo abaixo.)
const LEGACY_IDENTITY_TOKENS = ['#00695C', '#00554A', 'teal-']

test('nenhuma cor fixa da Braga sobrevive no portal do parceiro', () => {
  assert.ok(SWEPT_FILES.length >= 10, 'varredura precisa cobrir as páginas do portal')
  assert.ok(SWEPT_FILES.some(file => rel(file) === 'src/app/(parceiro)/parceiro/estudio/page.tsx'))
  assert.ok(SWEPT_FILES.some(file => rel(file) === 'src/components/PartnerNav.tsx'))

  for (const file of SWEPT_FILES) {
    const source = fs.readFileSync(file, 'utf8').toLowerCase()
    for (const token of LEGACY_IDENTITY_TOKENS) {
      assert.equal(
        source.includes(token.toLowerCase()),
        false,
        `${rel(file)} ainda usa identidade fixa "${token}"; use var(--partner-primary*)`,
      )
    }
  }
})

const BRAND_VAR_FILES = [
  'src/app/(parceiro)/parceiro/page.tsx',
  'src/app/(parceiro)/parceiro/agenda/page.tsx',
  'src/app/(parceiro)/parceiro/participantes/page.tsx',
  'src/app/(parceiro)/parceiro/lembretes/page.tsx',
  'src/app/(parceiro)/parceiro/estudio/page.tsx',
  'src/app/(parceiro)/parceiro/video/[appointmentId]/page.tsx',
  'src/components/PartnerNav.tsx',
]

test('telas principais consomem os tokens CSS de marca', () => {
  for (const file of BRAND_VAR_FILES) {
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8')
    assert.ok(
      source.includes('var(--partner-primary'),
      `${file} deveria usar var(--partner-primary*) em vez de cor fixa`,
    )
  }
})

// Exceções semânticas explicitamente permitidas: cores de STATUS/estado real,
// que não representam a identidade da clínica e por isso não viram marca.
const SEMANTIC_COLOR_EXCEPTIONS = [
  {
    file: 'src/app/(parceiro)/parceiro/agenda/page.tsx',
    tokens: ['bg-emerald-100 text-emerald-800', 'bg-amber-100 text-amber-800', 'bg-red-100 text-red-700'],
    reason: 'badges de status CONFIRMED / PENDING / CANCELLED',
  },
  {
    file: 'src/app/(parceiro)/parceiro/page.tsx',
    tokens: ['bg-emerald-100', 'bg-amber-50', 'bg-red-50'],
    reason: 'aprovação do programa, programa ausente e erro de carregamento',
  },
  {
    file: 'src/app/(parceiro)/parceiro/participantes/page.tsx',
    tokens: ['bg-amber-50', 'bg-red-50'],
    reason: 'chat desativado (aviso) e erro',
  },
  {
    file: 'src/app/(parceiro)/parceiro/video/[appointmentId]/page.tsx',
    tokens: ['bg-amber-50', 'bg-red-600'],
    reason: 'aviso CFM/SAMU (atenção) e encerrar chamada (destrutivo)',
  },
  {
    file: 'src/app/(parceiro)/parceiro/lembretes/page.tsx',
    tokens: ['bg-emerald-50', 'bg-red-50'],
    reason: 'feedback de sucesso/erro do envio de lembrete',
  },
  {
    file: 'src/components/PartnerNav.tsx',
    tokens: ['text-emerald-700'],
    reason: 'selo "Acesso protegido por 2FA" (sucesso/segurança)',
  },
]

test('cores semânticas de status não foram convertidas em marca', () => {
  for (const { file, tokens, reason } of SEMANTIC_COLOR_EXCEPTIONS) {
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8')
    for (const token of tokens) {
      assert.ok(
        source.includes(token),
        `${file} deveria manter "${token}" (${reason})`,
      )
    }
  }
})

test('sidebar usa as CSS vars e cai nas props quando não há provider', () => {
  const source = fs.readFileSync(path.join(ROOT, 'src/components/PartnerNav.tsx'), 'utf8')
  assert.match(source, /usePartnerBrand\(\)/)
  assert.match(source, /bg-\[var\(--partner-primary\)\] text-\[var\(--partner-primary-fg\)\]/)
  assert.match(source, /borderTop: '4px solid var\(--partner-primary\)'/)
  assert.equal(/partnerBrandColors/.test(source), false, 'item ativo não usa mais cor inline fixa')
})

test('Estúdio propaga a marca em tempo real e restaura ao sair sem salvar', () => {
  const source = fs.readFileSync(
    path.join(ROOT, 'src/app/(parceiro)/parceiro/estudio/page.tsx'),
    'utf8',
  )
  assert.match(source, /usePartnerBrand\(\)/)
  assert.match(source, /setBrand\(\{\s*programName/)
  assert.match(source, /setBrand\(\{\s*primaryColor/)
  assert.match(source, /resetBrand\(\)/)
  assert.match(source, /router\.refresh\(\)/)
  assert.match(source, /savedRef/)
})

test('documentos preservam a chave do navegador e fazem vínculo automático com fila válida', () => {
  const keySource = fs.readFileSync(path.join(ROOT, 'src/lib/partner-e2ee.ts'), 'utf8')
  const pageSource = fs.readFileSync(
    path.join(ROOT, 'src/app/(parceiro)/parceiro/documentos/page.tsx'),
    'utf8',
  )
  const navSource = fs.readFileSync(path.join(ROOT, 'src/components/PartnerNav.tsx'), 'utf8')
  const loginSource = fs.readFileSync(path.join(ROOT, 'src/components/PartnerLogin.tsx'), 'utf8')

  assert.match(keySource, /indexedDB\.open\(DEVICE_KEY_DB/)
  assert.match(keySource, /const privateKey = await crypto\.subtle\.importKey\([\s\S]*?false,/)
  assert.doesNotMatch(keySource, /sessionStorage\.setItem\(\s*SESSION_KEY_STORAGE/)
  assert.doesNotMatch(navSource, /removeItem\(['"]braga_partner_e2ee_jwk_v1/)
  assert.doesNotMatch(loginSource, /removeItem\(['"]braga_partner_e2ee_jwk_v1/)

  assert.match(pageSource, /new Date\(doc\.expiresAt\)\.getTime\(\) > now/)
  assert.match(pageSource, /setFingerprint\(await registerBrowserDocumentKey\(\)\)/)
  assert.match(pageSource, /disabled=\{isBusy \|\| keyMismatch\}/)
})

test('cofre usa o identificador real do programa devolvido pelo gateway', () => {
  const source = fs.readFileSync(path.join(ROOT, 'src/components/PartnerVaultPanel.tsx'), 'utf8')
  assert.match(source, /program\?: \{ programId\?: string \| null \}/)
  assert.match(source, /programRes\?\.program\?\.programId/)
  assert.doesNotMatch(source, /programRes\?\.program\?\.id/)
})

test('resumo autorizado renderiza KPIs legíveis sem expor JSON bruto', () => {
  const pageSource = fs.readFileSync(
    path.join(ROOT, 'src/app/(parceiro)/parceiro/participantes/page.tsx'),
    'utf8',
  )
  const kpiSource = fs.readFileSync(path.join(ROOT, 'src/components/PartnerSummaryKpis.tsx'), 'utf8')

  assert.match(pageSource, /PartnerSummaryKpis/)
  assert.match(pageSource, /summary\?days=\$\{summaryDays\}/)
  assert.doesNotMatch(pageSource, /JSON\.stringify\(summary/)
  for (const label of [
    'Indicadores compartilhados',
    'Passos por dia',
    'Minutos ativos por dia',
    'Distância por dia',
    'Água por dia',
  ]) {
    assert.match(kpiSource, new RegExp(label))
  }
})

test('teleconsulta exibe somente indicadores autorizados com atualização automática', () => {
  const pageSource = fs.readFileSync(
    path.join(ROOT, 'src/app/(parceiro)/parceiro/video/[appointmentId]/page.tsx'),
    'utf8',
  )
  const overlaySource = fs.readFileSync(
    path.join(ROOT, 'src/components/PartnerCallHealthOverlay.tsx'),
    'utf8',
  )

  assert.match(pageSource, /PartnerCallHealthOverlay/)
  assert.match(pageSource, /patientId=\{activePatientId \|\| patientId\}/)
  assert.match(overlaySource, /REFRESH_INTERVAL_MS = 15000/)
  assert.match(overlaySource, /availableDetails/)
  assert.match(overlaySource, /detailCategory=\$\{category\}/)
  assert.match(overlaySource, /Dados autorizados pelo paciente/)
  assert.match(overlaySource, /backdrop-blur-md/)
  assert.match(overlaySource, /\[7, 14, 30\]/)
  assert.doesNotMatch(overlaySource, /JSON\.stringify/)
})

// ─────────────── metadados tenant-branded das páginas públicas ───────────────

const PUBLIC_PAGE_FILES = ['src/app/entrar/page.tsx', 'src/app/ativar-2fa/page.tsx']
const FALLBACK_TITLE = 'Portal do Parceiro'

function loadPublicPage(file, options = {}) {
  const {
    slug = 'clinica-horizonte',
    programName = 'Clínica Horizonte',
    status = 200,
    failure = false,
  } = options
  const requestHeaders = new Headers(slug ? { 'x-partner-slug': slug } : {})
  return load(file, {
    'next/headers': { headers: async () => requestHeaders },
    '@/lib/public-partner': {
      readPublicPartnerSlug: headers => headers.get('x-partner-slug') || null,
      fetchPublicPartner: async () => {
        if (failure) throw new Error('gateway indisponível')
        if (status !== 200) return new Response('', { status })
        return Response.json({ programName })
      },
    },
    '@/components/PartnerLoginPage': () => null,
  })
}

test('metadados de /entrar e /ativar-2fa usam o nome real do programa', async () => {
  for (const file of PUBLIC_PAGE_FILES) {
    const page = loadPublicPage(file)
    assert.equal(typeof page.generateMetadata, 'function')
    const metadata = await page.generateMetadata()
    assert.equal(metadata.title, 'Clínica Horizonte — Portal do Parceiro', file)
  }
})

test('metadados das páginas públicas nunca lançam e caem no título neutro', async () => {
  const scenarios = [
    { slug: '', label: 'sem tenant resolvido' },
    { status: 404, label: 'tenant inexistente' },
    { status: 502, label: 'gateway com erro' },
    { failure: true, label: 'gateway fora do ar' },
    { programName: '   ', label: 'programa sem nome' },
    { programName: null, label: 'payload sem programName' },
  ]
  for (const file of PUBLIC_PAGE_FILES) {
    for (const scenario of scenarios) {
      const page = loadPublicPage(file, scenario)
      const metadata = await page.generateMetadata()
      assert.equal(metadata.title, FALLBACK_TITLE, `${file} — ${scenario.label}`)
    }
  }
})
