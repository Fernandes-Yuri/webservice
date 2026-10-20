# Braga Saúde — Webservice (Portal de Operações)

> Painel administrativo interno do Braga Saúde. **Deploy no Render**
> (`https://webservice-2djg.onrender.com` / `admin.bragasaude.online`), a partir do
> `master` no GitHub. *(22/09/2026: migrou de "local e sob demanda" — antes o fundador
> subia localmente só para consultar reclamações, sugestões e métricas.)*
>
> **D-WS1 (21/09/2026):** o portal **não acessa o RDS diretamente**.
> Leituras e operações admin vão pelo **Gateway API** com um token de
> serviço de escopo reduzido (`SERVICE_TOKEN`); os envios do app
> (`POST /api/feedback`) usam o token Firebase do titular e também chegam
> ao gateway — ver `src/app/api/feedback/route.ts`.
>
> *(11/10/2026: a exceção temporária prevista até a migration 014 foi
> removida; `src/lib/db.ts` não existe mais e nenhum código do portal fala
> com a base diretamente.)*
>
> A decisão de 20/09/2026 de manter o serviço offline foi superada pela
> homologação online de 15/10/2026, descrita abaixo.

## Ambiente atual: homologação online

Decisão do fundador em 15/10/2026: gateway/AWS e portal online são um ambiente de testes operacionais, ainda sem usuários reais. A nomenclatura histórica “produção” indica o serviço online, não um lançamento final. O portal fica disponível para testes manuais do fundador; a decisão anterior de mantê-lo offline é histórica e foi superada.

A central da lista de compras administra alimentos, embalagens, nutrientes e referências de preço com fonte e data. O mercadinho permite seleção livre para estimar o orçamento alimentar. Packs por mercado e publicação semanal foram descontinuados. A migração 065 do gateway aplica curadoria reversível sem apagar históricos.

## 🏗️ Tech Stack

- **Next.js 16** (App Router, `src/app/`, output `standalone` para Docker)
- **Tailwind CSS** (estilização)
- **Gateway API** via `src/lib/gateway.ts` (HTTP; `SERVICE_TOKEN` nas
  leituras admin e token Firebase do titular nos envios do app) — todo
  acesso a dados passa por aí; não há acesso direto ao PostgreSQL a partir
  do portal
- **Desafio visual nativo** no login, cadastro e recuperação + **TOTP 2FA por conta**: o TOTP
  mestre configurado no gateway autoriza cadastros e recuperação; cada operador ativa o 2FA da própria
  conta (QR) e o login passa a dois passos, com códigos de recuperação

## 🚀 Quick Start

```bash
cd webservice
npm install
cp .env.local.example .env.local   # e preencha (ver abaixo)
npm run dev                         # http://localhost:3000
```

## ⚙️ Configuração

Configure as variáveis no ambiente de desenvolvimento ou de hospedagem. Obrigatórias:

```env
# D-WS1: credencial do portal para o Gateway API (escopo reduzido).
# Sem ela, leituras admin e métricas falham com 502 — nunca abertas.
SERVICE_TOKEN=
GATEWAY_BASE_URL=https://api.bragasaude.online   # override p/ homelab

ADMIN_SESSION_SECRET=               # >= 32 chars; openssl rand -base64 48
# ADMIN_TOTP_SECRET é configurado no gateway, nunca no navegador.
# Turnstile permanece somente para integrações de feedback legadas.
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
```

> ⚠️ `ADMIN_SESSION_SECRET` faltando = hard-fail: toda rota autenticada
> retorna 500. Login, cadastro e recuperação exigem o desafio nativo;
> não dependem de chaves Turnstile e não têm modo de bypass.

## 📁 Estrutura

```
webservice/
├── src/
│   ├── app/
│   │   ├── (protected)/dashboard/  # painel (gate client + middleware)
│   │   ├── sign-in/                # login com desafio nativo + TOTP
│   │   ├── recover-password/       # recuperação autorizada pelo TOTP mestre
│   │   ├── api/
│   │   │   ├── auth/               # login-step1/step2 (2FA), register, session, totp/* (enroll/confirm/disable/status)
│   │   │   ├── feedback/           # GET/PATCH e export via gateway; POST via gateway com identidade do titular
│   │   │   └── admin/              # delete-user-data (LGPD), blocked-ips (GET via gateway)
│   │   └── layout.tsx / page.tsx
│   ├── components/                 # FeedbackManager, MetricsPanel, TurnstileWidget, UI
│   └── lib/                        # gateway (HTTP+token), adminAuth (HMAC), security, totp…
├── middleware.ts                   # rate limit + blocklist + matcher
├── next.config.ts                  # headers de segurança (CSP, HSTS…)
├── Dockerfile                      # multi-stage standalone
└── apphosting.yaml                 # Firebase App Hosting (secrets SM)
```

## 🔌 Funcionalidades reais

- **Painel de feedback**: lista paginada com filtros (categoria/status/
  prioridade/busca), KPIs, detecção de surto (>= 3 relatos da mesma
  categoria em 24h) e export CSV.- **Triagem**: mudança de status (novo → investigando → resolvido →
  arquivado) com marcação de alta prioridade por termo crítico
  ("socorro", "tela preta", "desmaiou"…).
- **Exclusão LGPD** (`POST /api/admin/delete-user-data`): cascata
  transacional de todos os dados de saúde de um usuário + log de auditoria.
- **Bloqueio de IPs**: blocklist lida via gateway (`security_blocked_ips`,
  a tabela autoritativa do middleware); ban/unban ainda local (D-WS2).
- **Login em dois passos (D-WS4)**: cada operador ativa o 2FA da própria
  conta na aba Segurança (QR no Google Authenticator). O login então exige
  senha + TOTP, ou um código de recuperação de uso único. O TOTP mestre do
  gateway autoriza novos cadastros e recuperação de senha.
- **Login endurecido**: desafio visual nativo, sessão HMAC timing-safe, rate limit por
  IP e propagação de logout entre abas (BroadcastChannel).
- **Aba Métricas (D-WS1)**: usuários ativos, opt-in de notificações,
  distribuição de streak/nível e features mais usadas — tudo aggregate-only.
  O gateway suprime buckets com <5 usuários (k-anonimato), então nenhum
  número desta tela isola um indivíduo. Sem dados de saúde, nomes ou e-mails.

## 🛡️ Segurança

SQL 100% parametrizado · bcrypt custo 12 · HMAC com `timingSafeEqual` ·
CSP (sem `unsafe-eval`) · headers HSTS/X-Frame/CORP · rate limit por rota ·
CSV com escape de injeção de fórmula (`=`, `+`, `-`, `@`).

## Recuperação, desafio nativo e publicação coordenada

Publicar primeiro o gateway com a migração `028_admin_auth_security.sql`, depois este portal.
Os endpoints novos usam o mesmo `SERVICE_TOKEN` já configurado nas duas aplicações.
O `ADMIN_TOTP_SECRET` permanece exclusivamente no gateway. Nenhum segredo novo é necessário.
O login alternativo via `ADMIN_EMAIL`/`ADMIN_PASSWORD` foi removido: o operador precisa existir
em `admin_users`. Confirmar essa condição antes da publicação.

O link **Esqueci minha senha** recebe e-mail, nova senha e código mestre. O código mestre
é de uso único entre cadastro e recuperação, com limite global de cinco tentativas por minuto.
A senha é armazenada com bcrypt; a recuperação preserva o 2FA pessoal e incrementa
`session_version`. Toda rota autenticada consulta essa versão no gateway, recusando sessões
anteriores e falhando fechada quando o gateway está indisponível.

O desafio de encaixe entrega imagens PNG, dura dois minutos e aceita uma tentativa.
O servidor vincula o desafio ao cookie HttpOnly e à finalidade. Respostas erradas também
consomem o desafio; o banco compartilha esse estado entre instâncias. O controle funciona
com mouse, toque e setas do teclado, mas ainda exige percepção visual. O desafio dificulta
automação simples; não equivale à análise de risco e detecção de fraude de uma exchange.
Os limites no gateway e o TOTP continuam sendo camadas essenciais.

O painel de preços permite filtrar itens MELI, manuais e pendentes, consultar média/faixa,
amostras e atualização, e substituir o preço de qualquer item. O valor manual passa a
valer como média, mínimo e máximo e é preservado nas próximas coletas automáticas.

Validação local: `npm test`, `npm run lint` e `npm run build`.
Os testes usam credenciais fictícias; não acessam produção. Após publicar, validar com
uma conta de homologação: vínculo do QR, login com 2FA, recuperação, recusa da sessão
antiga e persistência de um preço manual após coleta MELI.

## 🔧 Dívidas quitadas (28/09/2026 — branch `fix/ws01-ws05-*`)

| ID | Correção |
|---|---|
| **D-WS01** | `POST /api/feedback/reply` agora é uma rota real (`src/app/api/feedback/reply/route.ts`). Antes vivia como `replyRoute` — função de nome arbitrário exportada em `route.ts`, que o Next.js App Router ignora: a rota **não existia**. |
| **D-WS02** | Detecção de surto implementada de fato (era `outbreakAlert: null` fixo). Conta relatos por categoria numa janela de 24h sobre a base completa, com cache de 5 min para não recostear o gateway a cada debounce da busca. |
| **D-WS03** | Filtro "Alta prioridade" funcional. A coluna prioridade era sempre "Normal" (o gateway não envia a flag); agora ela é derivada com o mesmo `checkCriticalRisk` do POST. O select `priority=high` lê a base completa e pagina localmente, como o `/export` já fazia. |
| **D-WS04** | `src/lib/league-engine.ts` removido — 123 linhas sem nenhum importador. A Liga foi desativada por D61 e a rota `league/close-cycle` já tinha saído; o arquivo era órfão. |
| **D-WS05** | `looksLikeRecoveryCode` removida — validação de formato exportada que nenhuma rota consumia (a verificação real é o bcrypt no `findRecoveryCodeIndex`). |


### Acesso ao gateway e identificação do proxy

O portal não possui conexão PostgreSQL. Exclusão de dados, bloqueios e leituras administrativas usam o gateway. A exclusão exige sessão administrativa válida; tokens legados de exclusão sem identidade não são aceitos. O envio de feedback exige token Firebase, UUID estável e confirmação de persistência pelo gateway. Capturas PNG/JPEG/WebP são limitadas a 1 MB.

Antes de publicar, configure `PORTAL_TRUSTED_IP_HEADER` com o header sobrescrito pelo proxy (`cf-connecting-ip`, `x-forwarded-for` ou `x-real-ip`) e `PORTAL_PROXY_PROOF` com um segredo de pelo menos 32 caracteres. O proxy deve remover valores enviados pelo cliente e injetar `x-portal-proxy-proof`; restrinja a origem para impedir contorno do proxy. Sem prova válida, o IP é `unknown`, e os limites locais continuam ativos sem criar bans para um IP inventado. Esses valores pertencem somente ao ambiente do servidor e ao proxy.

Publique primeiro os contratos e migrações correspondentes do gateway. A exclusão pode retornar `202` com `storageCleanupPending=true`: os registros foram excluídos, mas o expurgo de arquivos ainda será repetido pelo gateway. Bloqueios aceitam prazo de 1 a 43.200 minutos; bloqueios permanentes não são aceitos por esse contrato.

### Catálogo único e ofertas da semana

A lista de compras reúne a base de ingredientes e os produtos em uma única grade de
cards com imagem, categoria, embalagem e referência. O agrupamento usa somente o vínculo
explícito do produto com o ingrediente. Produtos sem vínculo e vínculos antigos sem
correspondência permanecem visíveis, sem perda de dados nem associação automática por nome.
Itens da base sem produto aparecem como cadastro pendente. Na edição é possível vincular
um produto já cadastrado ou completar imagem, embalagem e informações nutricionais reais.

Selecione ou crie uma **Semana de trabalho**, abra **Editar produto e ofertas**, escolha
um supermercado ativo cadastrado e registre URL de compra, preço, data e condições.
Cada mercado tem sua própria oferta para a mesma embalagem; atualizar uma oferta não
altera a imagem nem os valores nutricionais comuns ao produto. A referência geral permanece
separada dos preços pesquisados. Produtos com mais de uma embalagem são editados no mesmo
card do ingrediente. A descrição usa quantidade e unidade, inclusive em cadastros antigos
que continham apenas um número. A transferência CSV usa os novos modelos de catálogo e ofertas descritos abaixo.

As ofertas são ordenadas por preço e os links são conferidos manualmente. **Retirar oferta
desta semana** remove a cotação do rascunho, recalculando as pendências e a comparação
existentes. Não há detecção automática de estoque, troca silenciosa de mercado ou alteração
de publicação existente. Gere uma nova prévia e publique novamente para atualizar o app.

Novas edições têm até sete dias no formulário. A composição dos packs mantém os mesmos
produtos, embalagens e quantidades em todos os mercados: uma embalagem de 5 kg não substitui
a de 1 kg por ter menor preço proporcional. A escolha editorial considera a necessidade
semanal e o número de pessoas. Dados nutricionais são informados para o alimento cru ou no
estado em que é vendido, por embalagem; não são preenchidos com valores presumidos.

Durante a homologação, o encerramento por dez minutos de inatividade fica suspenso.
Para reativá-lo, defina `NEXT_PUBLIC_ADMIN_IDLE_LOGOUT=true` e gere um novo build.
A duração normal da sessão e o logout manual continuam em vigor.

### CSV de catálogo e ofertas

O portal substituiu os CSVs antigos de preços e metadados. Há dois modelos atuais,
com `versao_modelo=1`, UTF-8 com BOM na exportação, separador `;` e até 200 linhas por
importação (1 MiB). O painel **Importar e exportar CSV** baixa cabeçalhos vazios,
exporta os registros atuais e lista os identificadores de ingredientes, produtos e
supermercados para preenchimento. As colunas de cada modelo são idênticas na importação
e exportação. Para arquivos maiores, divida em lotes de até 200 linhas mantendo o cabeçalho.

- Catálogo: uma linha por `produto_id` e embalagem. Inclui ingrediente vinculado opcional,
  nome, categoria, imagem HTTPS, apresentação e conteúdo da embalagem (g/ml/un), valores
  nutricionais da embalagem inteira, referência de preço e situação. A coluna fibras_g é
  opcional: vazio preserva o dado existente; zero é um valor informado. Baixe o cabeçalho
  atualizado antes de importar. Novos produtos exigem
  os dados completos; a criação não atribui revisões clínicas. Revisões clínicas existentes
  são preservadas e não são editadas pelo CSV. Ingredientes pendentes permanecem na base
  e podem ser vinculados usando seu `ingrediente_slug`; não viram produtos presumidos.
- Ofertas: uma linha por `semana_id`, `produto_id` e `mercado_id`, com URL de compra, preço,
  data ISO com fuso, confirmação explícita (`sim`/`nao`), condições, quantidade mínima e clube.
  Novas ofertas exigem produto e mercado ativos já cadastrados e permanecem no rascunho.
  Datas de pesquisa não são renovadas automaticamente; estimativas não viram ofertas.

Identificadores determinam inclusão ou atualização. Campos vazios preservam valores
existentes e não apagam informações. O arquivo inteiro é validado no servidor antes de
iniciar qualquer gravação. A prévia apresenta inclusões, alterações por campo e erros por
linha. A confirmação usa um resumo da prévia e do estado atual; alteração de dados ou da
revisão semanal exige revalidação. Um erro de linha bloqueia o início de todo o lote.

A gravação usa as operações existentes do Gateway, linha a linha, sem uma transação de lote.
Se uma operação falhar, a resposta lista as linhas com salvamento confirmado e a linha sem
confirmação. Revalidar o mesmo arquivo identifica linhas já iguais e permite continuar.
Isso preserva resultados parciais sem relatar o lote inteiro como concluído. Importação não
exclui registros nem publica packs. Alterações de ofertas usam a revisão atualizada da semana.

Os endpoints antigos `/api/admin/grocery-prices/import` e
`/api/admin/grocery-ingredients/import` foram removidos do portal, assim como o exportador
antigo e seus transportes. O endpoint autenticado atual é `POST /api/admin/grocery-transfer`,
com ações `preview` e `apply`. As validações de preço, unidade e referência continuam no Gateway.

### Kit de coleta supervisionada para Firefox

No painel CSV, selecione uma semana e abra **Coleta supervisionada no Firefox**:

- **Kit de coleta JSON** fornece IDs reais de produtos e mercados ativos, nomes, tamanho
  exato das embalagens, links conhecidos e ingredientes ainda sem produto.
- **Gerador para Firefox** é um JS independente, sem dependências nem credenciais do portal.
  O coletor executado na página registra valores observados via BragaColeta.registrar.
  É um gerador de CSV, não um extrator específico de supermercado: não navega, não faz
  requisições e não interage com desafios. Extração por seletor depende do script do site.

Execute o arquivo no console da página ou incorpore ao coletor. Consulte
BragaColeta.kit, selecione BragaColeta.mercado('mercado_id') e registre, por exemplo:

    BragaColeta.registrar({
      produto_id: 'ID_REAL_DO_KIT',
      url_compra: location.href,
      preco: 'R$ 4,29',
      conteudo_embalagem: 1000,
      unidade_embalagem: 'g',
      quantidade_minima: 1,
      exige_clube: false,
      condicoes: 'Conferir loja, CEP e condições da oferta'
    });
    BragaColeta.imagem('ID_REAL_DO_KIT', 'https://.../imagem.jpg');
    BragaColeta.baixar();

O conteúdo e unidade devem representar a embalagem observada, não a embalagem desejada.
O gerador rejeita 5 kg para um produto de 1 kg e aceita preço numérico ou texto simples
R$ 4,29, rejeitando preço ambíguo. URLs relativas são resolvidas pela página; links de
compra e de imagem são registrados separadamente. A data é gerada no momento do registro,
e a confirmação permanece nao, mesmo que o coletor tente marcá-la como conferida.

A coleta persiste no localStorage do site e da semana, inclusive após recarga e
reinjeção. resumo() apresenta os totais; arquivos() retorna nome/conteúdo de cada lote;
baixar() dispara downloads; limpar() remove somente a coleta local. O armazenamento é
separado por domínio: em outro supermercado, execute o gerador e baixe o lote daquele site.
Os arquivos são divididos pelos limites de linhas e bytes do importador. Repetir produto
e mercado atualiza a observação local, sem duplicar a linha.

Importe ofertas-*.csv como ofertas e imagens-catalogo-*.csv como catálogo. A atualização
de imagem não altera os valores nutricionais existentes. Produtos ainda sem embalagem e
nutrição precisam ter o cadastro completado antes de receber ofertas; não há preenchimento
presumido de dados nutricionais ou revisões clínicas.

Validação: testes do gerador contra o importador e execução em Firefox com página simulada,
incluindo leitura de DOM, URL relativa, preço, persistência após recarga e downloads reais.
Isso não certifica seletores ou disponibilidade de um site externo específico.

### Exclusão de alimentos

Os cards de ingredientes da base têm a ação **Excluir alimento**, inclusive quando o
cadastro ainda está pendente de imagem/embalagem. A confirmação mostra o alimento
escolhido e permite cancelar sem enviar exclusão. Após confirmar, o portal usa o DELETE
administrativo existente e recarrega a base e os vínculos do catálogo. Não executa
exclusões em lote ou automáticas.

Ingredientes com produtos vinculados mostram o impedimento e exigem desvincular as
embalagens antes de excluir; produtos, ofertas e packs não são removidos em cascata.
Contribuições de usuários também impedem exclusão, conforme a regra já existente no
Gateway. O botão aparece nos ingredientes; produtos sem ingrediente mantêm a ação de
retirada/reativação do catálogo dentro da edição.

O alimento tem um nome compartilhado entre o ingrediente e suas embalagens vinculadas.
Editar o nome atualiza os registros no banco; os cards mostram um único título.
A ficha inclui Fibras alimentares (g) para a embalagem inteira, com vazio distinto de zero.

Os packs têm período de planejamento de 7, 14 ou 30 dias. Esse período pertence ao
pack e não estende as datas de validade dos preços da edição. A mesma edição pode
conter composições diferentes para cada período. O seletor mantém as quantidades
para revisão; não multiplica uma cesta semanal pronta. As fichas de produto e
ofertas continuam compartilhadas entre os períodos, sem duplicar o catálogo.

### Cadastro único de alimentos

O formulário pede nome, categoria, conteúdo/unidade da embalagem, nutrientes, foto
opcional e preço de referência. Mercado e data são preenchidos no mesmo formulário
quando há pesquisa. Um único salvamento usa a operação `food` da API, que cria ou
atualiza o vínculo interno automaticamente. Não há segunda ficha de ingrediente,
grupo, passo de compra, quantidade mínima ou unidade da despensa para preencher.

A embalagem é a fonte do conteúdo comercial. Conversões da mesma dimensão ficam no
sistema (900 ml correspondem a 0,9 L); peso e volume exigem densidade conhecida.
Vínculos históricos com receitas, sinônimos e metadados físicos são preservados.

### Sugestão de composição nutricional

No cadastro, **Sugerir nutrientes** pesquisa a TACO/NEPA-UNICAMP e calcula os valores
médios para a embalagem. O operador escolhe o alimento no estado correto, confere a
prévia e usa **Conferi, usar estes valores**. A gravação só ocorre em **Salvar alimento**.
Fonte/edição e base de cálculo ficam registradas com os nutrientes. Ajustes manuais
continuam disponíveis e são identificados como alterações da sugestão.

A fonte inicial é a planilha oficial da TACO, 4ª edição (2011), com 597 referências:
https://nepa.unicamp.br/publicacoes/ . Dados ausentes, não aplicáveis e em traços não
são inventados como zero. Líquidos exigem densidade conhecida ou peso comestível;
embalagens em unidades exigem peso quando não há conversão conhecida. A estimativa
para óleo de soja usa 0,92 g/ml com aproximação e fonte visíveis na prévia.

## Painel editorial das clínicas

`/dashboard/editorial` permite criar notícias e artigos sem alterar a codebase: título, slug, resumo/SEO, categoria, conteúdo, capa por upload ou URL, crédito/descrição da imagem, autoria, revisão, fontes, prévia, salvamento e publicação/retirada. Os recursos disponíveis vêm de `/api/admin/editorial/session`; o portal nunca decide quem pode publicar. As mutações usam a sessão verificada e a identidade assinada da ponte existente para o gateway. Nenhuma credencial de banco ou serviço é fornecida ao navegador.

Cadastro mantém TOTP mestre obrigatório validado na gateway e aceita qualquer e-mail autorizado pelo código. Novas contas recebem permissão editorial; contas existentes precisam de autorização explícita no banco/gestão de acessos. `superadmin` administra redação/publicação/revogação. Uma conta de redação só acessa seus rascunhos; publicar exige permissão de publicador. O TOTP pessoal de login continua separado da autorização mestre de cadastro. Nenhuma chave TOTP é exibida pelo painel editorial.

A API do gateway preserva a versão pública ao salvar alterações, controla versões concorrentes, registra auditoria e valida revisão/fontes. O conteúdo público fica em `https://clinicas.bragasaude.online/noticias`, renderizado no domínio das clínicas com sitemap automático. Deploy do gateway e migration 067 devem preceder a liberação deste painel. Imagens enviadas ficam privadas até referenciadas por uma versão publicada; a prévia do rascunho apresenta descrição e crédito da capa.
