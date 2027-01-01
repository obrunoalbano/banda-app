# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

---

# Banda — contexto do projeto

App multi-tenant (com painel de superadmin para a equipe — `docs/admin.md`) para bandas gerenciarem **casas de show** (prospecção), **shows** (agenda + pagamento) e **contatos/leads** recebidos de sites externos, e publicarem sua **agenda de shows** (página pública, widget e API). Cada tenant é uma `Band`; quem faz login é um `User`, que acessa **N bandas** como **usuário** (`BandMember`: administrador ou visualizador, opcionalmente com um **perfil de acesso** por módulo — `docs/admin.md` §8). A **formação** da banda (integrantes, instrumento e parte do cachê) é outra coisa: `LineupMember`, em Dados da banda — pode ou não estar ligada a um usuário. A equipe do produto entra pelo painel `/admin` com contas `AdminUser`. Quem contrata bandas tem um acesso à parte, `/contratante`, com contas `Contractor` (`docs/contratantes.md`).

Toda a UI, rotas e mensagens são em **português (pt-BR)**. Identificadores de código e campos do banco são em inglês (exceto enums e rotas de página).

## Stack

| Camada | Tecnologia |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript strict |
| Auth | next-auth v5 (beta) — Credentials (email + senha bcrypt), sessão **JWT** com `role` (`user` \| `superadmin` \| `contractor`); banda ativa no cookie `banda_atual` (posse conferida no banco) |
| Banco | PostgreSQL via Prisma 7 + `@prisma/adapter-pg` (pool `pg` próprio em `lib/prisma.ts`) |
| Validação | Zod 4 (`lib/validations.ts`) |
| UI | Tailwind CSS 4 com **tokens semânticos** (`app/globals.css`), componentes em `components/ui/`, ícones `lucide-react` — ver **`docs/design-system.md`** |
| Testes | Vitest (unitários em `lib/*.test.ts`; contraste dos tokens em `tests/`) |
| Deploy | Vercel (ver comentários sobre cookie `__Secure-` em `proxy.ts`) |

O client Prisma é gerado em `app/generated/prisma` (gitignored). Importe tipos/enums de `@/app/generated/prisma/client` e `@/app/generated/prisma/enums`.

## Mapa do código

```
app/
  (raiz `/`)               sem página: lib/access.ts leva a /login, /inicio ou /admin (o site do produto fica fora do app: `PRODUCT_SITE_URL` em components/ui/Brand.tsx)
  login/, cadastro/        páginas públicas (cadastro = conta + 1ª banda, ou conta via convite ?convite=)
  convite/[token]/         PÚBLICO — link de convite para uma banda (aceitar, cadastrar ou entrar)
  convite/banda/[token]/   PÚBLICO — link de convite da banda (grupo, reutilizável; cadastro = /cadastro?banda=)
  termos/, privacidade/    PÚBLICO — termos de uso e política de privacidade: estáticas, lidas de docs/legal/*.md (lib/legal.ts)
  avaliar/[token]/         PÚBLICO — quem contratou avalia o show pelo link que a banda envia (docs/contratantes.md §4)
  esqueci-senha/, redefinir-senha/  "esqueci minha senha" da banda (link por email — docs/admin.md §2)
  (dashboard)/             área autenticada (layout com DashboardShell, loading.tsx, error.tsx)
    inicio/                Início: resumo da banda (próximos shows, próximo ensaio com presença, a receber, contatos recentes, avaliação geral) — página de entrada
    casas/                 Venue: lista (filtro cidade/status, paginada), detalhe, nova, editar
    shows/                 Show: lista (filtro casa/ano/mês, paginada), detalhe (músicas do show: repertório com ordem própria, compartilhar), nova, editar
    ensaios/               Rehearsal: lista (próximos + anteriores, Vou/Não vou), detalhe (presença; músicas do ensaio: ordem própria, ensaiada/faltou por data, compartilhar na ordem do ensaio), novo, editar — docs/ensaios.md
    repertorios/           Repertoire: lista (duplicar por linha), detalhe, novo (pode começar de playlist do Spotify), compartilhar (texto/imagem/PDF p/ WhatsApp), editar (músicas: Spotify ou manual, ordem por arrastar)
    contatos/              Lead: lista (paginada, coluna Fluxo), detalhe ("Adicionar ao fluxo"), editar
    financeiro/            Financeiro (docs/financeiro.md): visão geral (resumo do período, atrasados, próximos),
      lancamentos/         FinanceEntry: lista (filtro período/tipo/situação), nova (?showId&tipo), [id]/editar
      (visão geral)        Caixa: em caixa, a repassar, disponível, saldo inicial (docs/financeiro.md)
      exportar/            GET CSV do período (route handler com sessão; fora de /api por ser download)
    fluxo/                 Fluxo de contatos: quadro por etapa (Deal) — docs/modulos-marketing.md §4.4
    explorar/              Explorar Palcos: diretório curado (só PUBLISHED), "Adicionar ao fluxo"
    abordagem/             Abordagem: mensagens de primeiro contato (lista, nova, [id]/editar), escritas ou geradas com IA — docs/modulos-marketing.md §5
    epk/                   EPK profissional: cadastro por seção, publicar — docs/epk.md
    integracoes/           submenu no menu lateral; /integracoes → /integracoes/agenda (next.config.ts)
      agenda/              Integrações → Agenda: agenda pública (ativar, slug, divulgar)
      contato/             Integrações → Contatos: status, formulário pronto, domínios, token de servidor
    banda/                 dados da banda (Configurações: Editar; senão só lê) + logo da banda (logo/ = GET da imagem, com sessão) · integrantes/ (formação: novo, [id]/editar — a lista fica em /banda#integrantes; /banda/integrantes redireciona para usuarios/) · usuarios/ (quem acessa o app: convites, acesso) · perfis/ (perfis de acesso: só administrador) · plano/ (Grátis × Pro e assinatura; retorno/ = GET da volta do Stripe)
    bandas/                Minhas bandas: escolher a banda ativa, criar outra
    conta/                 dados da conta do usuário · senha/ (troca da senha)
    notificacoes/          Central de notificações (todas as bandas da pessoa): Todas × Não lidas, lida/não lida, push no aparelho; [id]/abrir = GET que marca lida, troca a banda ativa e redireciona — docs/notificacoes.md
  contratante/             ACESSO DO CONTRATANTE (docs/contratantes.md): entrar, cadastro, confirmar, esqueci-senha, redefinir-senha + (area)/ buscar, bandas/[slug] (formulário "Pedir contato"), conta; pedidos, agenda, contratadas e casas ESCONDIDOS por `CONTRACTOR_REQUESTS` (lib/features.ts)
  fim-do-pro/              fim do teste/assinatura: continuar no Grátis ou assinar (com sessão, fora do layout com menu) — docs/planos.md
  epk/previa/              prévia do EPK em tela cheia (com sessão, fora do layout com menu)
  api/                     só ESCRITA (leitura é feita direto nos Server Components)
    auth/[...nextauth]     next-auth
    register               cadastro público (rate limit por IP)
    password/forgot, password/reset  PÚBLICO — "esqueci minha senha" (token por email, só hash no banco)
    band (PATCH), band/logo (POST: PNG reduzido no navegador; DELETE), band/ingest-token (POST), band/public-agenda (PATCH: opt-in + slug),
    band/lead-form (PATCH: opt-in + domínios), band/lead-form/test (POST: lead de teste)
    band/members (POST), band/members/[id] (PATCH, DELETE), band/members/[id]/invite (POST: novo link),
    band/invite-link (PATCH: link de convite da banda — ativar, regenerar, acesso, desativar),
    band/profiles (POST), band/profiles/[id] (PATCH, DELETE: 409 se em uso)  perfis de acesso — só administrador
    band/plan/checkout (POST: pagar o Pro no Stripe), band/plan/portal (POST: gerenciar a assinatura), band/plan/request (POST: pedido manual, sem Stripe), band/plan/free (POST: continuar no Grátis)  só administrador — docs/planos.md
    band/lineup (POST), band/lineup/[id] (PATCH, DELETE)  formação da banda (Configurações; parte do cachê só com Financeiro = Editar)
    account (PATCH), account/password (POST), bands (POST: nova banda), bands/current (POST: trocar),
    invites/[token] (POST: aceitar convite logado), invites/band/[token] (POST: entrar pelo link da banda),
    notifications/[id] (PATCH: lida/não lida), notifications/read-all (POST), push/subscription (POST/DELETE: push no aparelho)   ← rotas da CONTA usam withUser
    reviews/[token]        PÚBLICO — avaliação de um show pelo link (POST, uma por show)
    contractor/*           CONTRATANTE (withContractor): account; requests (POST: pedir contato); requests/[id]/hire, reviews e venues escondidos por `CONTRACTOR_REQUESTS`; register, verify e password/* são públicos
    stripe/webhook         PÚBLICO — avisos de pagamento do Stripe (assinatura do corpo com STRIPE_WEBHOOK_SECRET)
    cron/notificacoes      CRON da Vercel (vercel.json, diário): lembretes de show/ensaio amanhã e cachê atrasado — protegido por CRON_SECRET
    admin/*                SUPERADMIN (withAdmin): stages, bands (+plan: liberar o Pro), users (+reset-password), contractors, admins, password
    venues (POST), venues/[id] (PATCH, DELETE)
    deals (POST), deals/[id] (PATCH, DELETE)  Fluxo de contatos (incluir contato/palco, mover etapa, tirar)
    shows (POST), shows/[id] (PATCH, DELETE), shows/[id]/songs (PATCH: ordem das músicas no show)
    rehearsals (POST: cria e avisa integrantes), rehearsals/[id] (PATCH, DELETE), rehearsals/[id]/attendance (POST: própria presença, basta ver o Administrativo), rehearsals/[id]/songs (PATCH: ordem no ensaio), rehearsals/[id]/song-checks (POST: ensaiada/faltou)
    repertoires (POST), repertoires/[id] (PATCH: substitui as músicas, DELETE), repertoires/[id]/duplicate (POST: cópia com as mesmas músicas), spotify/track (POST: dados da música pelo link), spotify/playlist (POST: músicas de playlist pública, não grava)
    finance-entries (POST), finance-entries/[id] (PATCH, DELETE)  lançamentos do Financeiro
    shows/[id]/payouts (POST: registra o repasse pago a UM integrante), shows/[id]/split (PATCH: integrante que não fez o show sai/volta da divisão), band/cash (PATCH: saldo inicial do caixa)
    outreach (POST), outreach/[id] (PATCH, DELETE), outreach/generate (POST: gera com IA, não grava; cota diária por banda)
    epk (PATCH: seções, ordem das fotos, publicar), epk/cover (POST, DELETE), epk/photos (POST), epk/photos/[id] (DELETE), epk/video (POST: título e capa pelo link, não grava), epk/reviews/[id] (PATCH: mostrar ou não depoimento de contratante)
    leads/[id] (PATCH, DELETE)
    leads/ingest           PÚBLICO — recebe leads de sites externos via token
    public/v1/bands/[slug]/shows  PÚBLICO — API da agenda (GET, CORS *, cache CDN)
    public/v1/bands/[slug]/leads  PÚBLICO — envio do formulário (origem do app ou domínio cadastrado, anti-spam)
  b/[slug]/                PÚBLICO — página da agenda da banda (opt-in); contato/ = formulário público; epk/ = EPK (opt-in próprio)
  embed/[slug]/shows|contato/  PÚBLICO — widgets (agenda e formulário) para iframe em sites externos
  admin/                   PAINEL SUPERADMIN (docs/admin.md): login/ + (painel)/ visão geral (`/admin`), palcos, usuarios/bandas|contas|contratantes|administradores, senha
  design-system/           galeria viva do design system (só em dev: /design-system)
  manifest.ts, apple-icon.png, offline/  app instalável (PWA) — docs/mobile.md
  not-found.tsx            404 global
components/
  ui/                      design system (docs/design-system.md): styles.ts (receitas/tokens), icons.ts,
                           Button, Badge, Card, Alert, fields, PageHeader, DetailList, Table, FilterBar,
                           Pagination, EmptyState, CodeBlock, ConfirmButton, DropdownMenu, StatusPage, Brand, AuthLayout
  public/                  PublicShowList, EmbedAutoResize (página pública e widget)
  epk/                     EpkPage (página pública e prévia, CSS module com cores fixas) e as seções do cadastro
  explore/                 StageCard, ExploreFilterForm (Explorar Palcos)
  plan/                    ProLocked (tela de recurso do Pro), PlanNotice (limite do Grátis), SubscribeButton (Stripe ou pedido), SubscriptionCard, aviso do Início e fim do Pro
  contractor/              área do contratante: ContractorShell (menu), SearchFilters, BandCard, ContactRequestForm, RequestList, HiredAgenda, HiredBandList, ReviewForm
  reviews/                 Stars (só leitura), StarsField (nota de 0 a 5)
  deals/                   DealBoard (client: arrastar e soltar com @dnd-kit/core, estado local), DealCard, DealDetails (painel), DealOutreach (abordagem: copiar/abrir no WhatsApp), DealStepBadge, AddToFlowButton
  *Form.tsx                formulários client (POST/PATCH na API)
  DashboardShell.tsx       menu lateral (gaveta no mobile) + header (marca à esquerda, avatar com UserMenu à direita)
hooks/                     useJsonSubmit (envio de formulário), useIbgeCities (municípios c/ cache)
lib/
  api.ts                   withBand(handler, "<módulo>" | "<módulo>:view" | "admin"), withUser, withAdmin, parseBody, jsonError…
  session.ts               getBandContext/requireBandContext (banda ativa + papel + isAdmin + access), requireBandModule, requireBandAdmin, requireUserId, requireAdminId…
  permissions.ts           perfis de acesso: módulos, resolveAccess/canAccess, moduleForPath, escolha do acesso (com teste) · band-profiles.ts: consultas (resolveMemberAccess, moduleViewersWhere)
  plans.ts                 planos Grátis/Pro: resolvePlan, FREE_LIMITS, preços, textos (com teste) · plan-query.ts: itens liberados no Grátis, uso da banda
  billing.ts               assinatura: acesso por situação, tolerância, primeira cobrança (com teste) · stripe.ts: cliente, preços, portal · stripe-sync.ts: copia a situação do Stripe para o banco
  band-link.ts             link de convite da banda: token = nonce + HMAC (AUTH_SECRET), só o nonce no banco (com teste)
  members.ts               convites (token só hash), lastAdminBlock, banda ativa (com teste) · band-roles.ts: labels/tons dos papéis
  band-access.ts           criar banda com admin, achar/aceitar convite, cookie da banda ativa · band-invite.ts: convidar/vincular
  access.ts                regras de acesso por rota e papel (proxy.ts) — função pura com teste
  passwords.ts             senha provisória + hash · change-password.ts: troca da própria senha
  password-reset.ts        "esqueci minha senha": token (só hash), validade, URL segura, texto do email · email.ts: envio (Resend)
  stages.ts                labels/tons de Stage, reverificação
  admin-overview.ts        Visão geral do painel: bandas que precisam de atenção, grupos e números dos planos (com teste) · admin-overview-query.ts: consultas
  team-email.ts            emails para a equipe: pediu o Pro, pagamento atrasado (com teste) · notify-team.ts: envio às contas do painel (usar em after())
  explore.ts               Explorar Palcos: filtros, where (sempre PUBLISHED), ordem
  contractor-search.ts     busca de bandas do contratante: filtros, quem aparece, card (lista fechada — PRIVACIDADE) (com teste) · contractor-query.ts: consultas, requireContractor
  event-types.ts           tipos de evento dos formulários de contato (público e do contratante)
  contractor-requests.ts   pedidos do contratante: limites, tipo "Casa de show", agrupamento por data, calendário (com teste) · contractor-account.ts / contractor-verify.ts: confirmação do email
  features.ts              recursos prontos e escondidos: `CONTRACTOR_REQUESTS` (Meus pedidos, agenda, contratadas e casas do contratante; o envio do pedido não depende dele)
  show-review-link.ts      link de avaliação do show: token = id + HMAC (AUTH_SECRET), nada no banco (com teste) · show-review-query.ts: show do link
  reviews.ts               avaliação de bandas pelos contratantes: limites, textos, novo aceite, bandas contratadas (com teste) · review-query.ts: média, depoimentos, `validReviewWhere` (o que conta)
  deals.ts                 Fluxo de contatos: etapas/labels/tons, origem, canAddToVenues, pré-preenchimento da casa
  validations.ts           schemas Zod que validam E normalizam
  shows.ts                 regras de domínio de Show (local, snapshot de cachê, datas, data de recebimento)
  rehearsals.ts            Ensaios: recorrência, próxima ocorrência, presença, email (com teste) · rehearsal-query.ts / rehearsal-notify.ts
  notifications.ts         Central de notificações: catálogo, quem recebe, textos, o que conta como mudança (com teste) · notify.ts: notifyBand (grava + push, usar em after()) · notify-daily.ts: lembretes do cron · notification-query.ts: o que a pessoa vê, cookie do push · push.ts: Web Push/VAPID (com teste)
  outreach.ts              Abordagem: campos {casa} {cidade} {banda} {epk}, limites, modelo pronto, link wa.me com texto (com teste) · outreach-prompt.ts: instruções da IA · outreach-ai.ts: chamada ao Gemini (plano gratuito) · outreach-query.ts · ai-quota.ts: cota diária no banco (por banda e do app)
  epk.ts                   EPK: limites, regra de publicação, linhas de fotos, blocos de vídeos (com teste) · epk-query.ts · epk-image.ts: foto → WebP (sharp)
  legal.ts                 termos e privacidade: lê docs/legal/*.md (só a marcação que eles usam), rascunho = campo entre colchetes (com teste) · links: components/legal/LegalLinks
  video-link.ts            link do YouTube/Vimeo → ID, player, capa via oEmbed (com teste) · media-storage.ts: imagens no Supabase Storage (local: .local-media/)
  spotify.ts               link do Spotify → faixa ou playlist pública (Web API, metatags ou página do player) (com teste) · repertoire.ts: limite de músicas, texto para compartilhar, ordem própria de ensaio/show (`orderSetlistSongs`, `resolveSongOrder`) (com teste)
  lineup.ts                formação da banda: porcentagem (bps), parte do cachê, divisão do cachê do show, limite de 100%, repasses pendentes (com teste) · lineup-query.ts: consultas, prepareLineupData · pix.ts: chave Pix (validação de CPF/telefone, formato para copiar) (com teste)
  finance.ts               Financeiro: resumo do período, atraso/vencimento, resultado do show, período, CSV (com teste)
  finance-categories.ts    tipos/categorias de lançamento (labels, categorias por tipo) · finance-query.ts: consultas
  money.ts / format.ts     formatação (moeda, datas, telefone, links wa.me/Instagram) · pdf.ts: PDF de páginas JPEG, sem biblioteca (com teste)
  rate-limit.ts            rate limit em memória
  lead-ingest-auth.ts      extração/geração/hash do token de ingestão
  public-agenda.ts         toPublicShow (saída pública de show — PRIVACIDADE), JSON-LD
  public-agenda-query.ts   getPublicAgenda (opt-in, isPublic, só futuros)
  slug.ts / band-slug.ts   regras e geração do slug público da banda
  public-lead.ts           regras do envio público: classifyOrigin, spamVerdict (com teste)
  lead-form-token.ts       token anti-robô do formulário (HMAC com AUTH_SECRET)
  origins.ts               normalização de domínios autorizados
proxy.ts                   proteção de rotas (páginas → redirect /login, API → 401)
prisma/schema.prisma       modelo de dados
docs/design-system.md      tokens, componentes, modelos de página, microcopy, acessibilidade
docs/integracoes.md        agenda pública + formulário: contratos, privacidade, fases futuras
docs/admin.md              painel superadmin: papéis, acesso, senhas provisórias, bootstrap, palcos
docs/contratantes.md       acesso do contratante: conta, busca, privacidade, avaliação do show pelo link; fluxo de pedidos (escondido)
docs/legal/                termos de uso e política de privacidade: TEXTO PUBLICADO em /termos e /privacidade (campo entre colchetes = a preencher)
docs/planos.md             planos Grátis e Pro: limites, teste de 15 dias, assinatura pelo Stripe (configuração)
docs/ensaios.md            Ensaios e Repertórios: recorrência, presença, aviso aos integrantes, Spotify
docs/epk.md                EPK profissional: seções, publicação, vídeos, imagens no storage
docs/mobile.md             app no celular (PWA): instalação, service worker, barra de abas, safe areas
docs/notificacoes.md       central de notificações + Web Push: tipos, quem recebe, cron, VAPID
docs/modulos-marketing.md  engenharia reversa (Palcos do Brasil) + desenho de EPK, Explorar Palcos e Abordagem com IA
public/embed.js            script de auto-altura do widget (contrato público)
public/sw.js, public/icons/  service worker (sem cache de dados; push e clique na notificação) e ícones do PWA — docs/mobile.md
vercel.json                cron diário das notificações
tests/                     testes fora de lib/ (contraste WCAG dos tokens)
```

## Modelo de dados (resumo)

- **User** — pessoa que faz login (`email` único, `passwordHash`, `disabledAt`, `mustChangePassword`, `passwordResetTokenHash/ExpiresAt`, `lastLoginAt`, `sessionStamp` = muda a cada troca de senha e encerra as sessões abertas; trocar senha só com `passwordChange`, `lib/passwords.ts`).
- **BandMember** — usuário da banda (quem acessa o app; na UI "Usuários"): `bandId`, `userId?` (vazio = convite pendente), `name`, `email`, `role` (`ADMIN | VIEWER`), `profileId?` (perfil de acesso, só com VIEWER; vazio = vê tudo), `inviteTokenHash`/`inviteExpiresAt`, `joinedAt`. Únicos `(bandId, email)` e `(bandId, userId)`.
- **BandProfile** — perfil de acesso da banda: `name` (único por banda) + `administrativo`, `financeiro`, `marketing`, `configuracoes` (`AccessLevel` `VIEW | EDIT`, vazio = sem acesso). Referenciado por `BandMember.profileId` e `Band.inviteLinkProfileId` com `NoAction` (perfil em uso não é apagado; o cascade Band → BandProfile continua funcionando). Ver `docs/admin.md` §8.1.
- **LineupMember** — integrante da **formação** (Dados da banda; na UI "Integrantes"): `name`, `instrument?`, `memberId?` (usuário ligado, único; `SetNull` ao remover o usuário), parte do cachê `cacheShareType` (`PERCENT | FIXED`, vazio = não definida) + `cachePercentBps` (1250 = 12,5%) **ou** `cacheFixedCents`; chave Pix `pixKeyType` (`CPF | TELEFONE | OUTRO`) + `pixKey` (CPF/telefone só dígitos — `lib/pix.ts`; dado pessoal: só com acesso ao Financeiro, muda só com Financeiro = Editar). Porcentagens da formação somam no máx. 100%. A divisão aparece no detalhe do show (Financeiro), com o repasse por integrante (despesa `INTEGRANTES`). Regras em `lib/lineup.ts`.
- **Band** — tenant. `responsible`/`phone` (contato), `types` (`INSTRUMENTAL | COVER | AUTORAL`; pelo menos um, obrigatório ao criar e ao salvar os dados; vazio só em banda anterior ao campo — `lib/band-type.ts`; campo `BandTypesField`, no cadastro da banda e em Dados da banda), `leadIngestTokenHash` (SHA-256 do token; o token em si nunca é salvo), `state`/`city` (obrigatórios ao criar; vazios em banda antiga), `contractorSearch` (aparece na busca de contratantes) e `contractorShowPhone` (só no fluxo de pedidos escondido; hoje quem aparece na busca mostra o telefone, obrigatório para aparecer), `slug` único (endereço público `/b/<slug>`), `publicAgendaEnabled` (opt-in da agenda pública), `leadFormEnabled` (opt-in do formulário público), `leadAllowedOrigins` (domínios autorizados a enviar o formulário pelo navegador), `disabledAt` (banda desativada pelo painel), `inviteLinkNonce`/`inviteLinkRole` (link de convite da banda — `lib/band-link.ts`). Plano: `trialEndsOn`, `proUntil` (datas puras, último dia incluído), `freeAcceptedAt`, `freeRepertoireIds`, `proRequestedAt/Cycle` — nunca leia direto: use `ctx.plan` ou `resolvePlan` (`docs/planos.md`). Logo em **BandLogo** (1:1, `data` PNG ≤ 1 MB/800 px, `width`, `height`) — `lib/band-logo.ts`. `email`/`passwordHash`/`mustChangePassword`/`passwordReset*` são **legado** (pré multi-bandas; anuláveis, não usar).
- **Venue** (casa de show) — `sendStatus`: `NAO_ENVIADO | ENVIADO | FINALIZADO` (status do envio de material/proposta). `valorCacheCents` opcional = cachê de **referência** da casa. `stageId?` = palco do diretório de onde veio (`@@unique([bandId, stageId])`, `onDelete: SetNull`).
- **Show** — pode ser em uma `Venue` (`venueId`) **ou** um *evento particular* (`venueId = null` + `privateCity`, `privateState`, `privateEventDetails`). Todo show tem o próprio `cacheCents` (**snapshot**): na criação, se não vier no payload, copia o `valorCacheCents` da casa; ao trocar de casa no PATCH sem enviar cachê, copia o da nova casa (`resolveShowCache` em `lib/shows.ts`). Exibir sempre `show.cacheCents`, nunca `show.venue.valorCacheCents`. A regra "sem casa ⇒ cidade e UF obrigatórias" está em `showCreateSchema.superRefine`. `date` é **data pura armazenada em UTC 00:00**; `time` é string `HH:mm`. `paymentStatus`: `PAGO | AGUARDANDO_PAGAMENTO`; `paymentDueDate` (vencimento do cachê, vazio = data do show) e `paidAt` (data do recebimento, preenchida ao marcar pago — `resolveShowPaidAt`), ambos data pura. Agenda pública: `isPublic` (padrão: casa = true, particular = false — `resolveShowVisibility`), `ticketUrl`, `cancelledAt` (cancelado continua listado). Setlist: `repertoireId?` (`SetNull`) + `songOrder` (ordem própria, como no ensaio; trocar o repertório zera). `eventName?` = nome do evento (interno, fora da agenda pública; título opcional no Compartilhar). `splitExcludedIds` = integrantes (`LineupMember`) que não fizeram o show: fora da divisão do cachê e do "a repassar"; a porcentagem deles é redistribuída entre quem tocou (`cacheSplit`).
- **BandSubscription** — assinatura no Stripe (1:1): `customerId`, `subscriptionId?`, `status` (como o Stripe informa), `cycle`, `nextChargeOn?`, `accessUntil?` (já com a tolerância). Só `lib/stripe-sync.ts` escreve; separada do `Band.proUntil` (liberação da equipe).
- **AdminUser** — equipe do produto (painel `/admin`), separado de `Band`. `mustChangePassword`, `disabledAt`, `lastLoginAt`.
- **Stage** — palco da base curada (Explorar Palcos), global. Campos de contato: `whatsapp`, `publicPhone`, `publicEmail`, `instagram` (institucionais); `neighborhood`, `imageUrl` (link de ORIGEM, nunca exibido), `imageThumbUrl` (única imagem servida), `lastActivityAt`; `externalSource`+`externalId` (únicos) para reimportação. `status` `DRAFT|PUBLISHED|ARCHIVED`, `verifiedAt/By`. Só canais institucionais (LGPD).
- **Lead** — contato recebido pela ingestão. Campos livres (`eventDate` é string, não data). `metadata` JSON arbitrário. `fromContractor` = pedido da busca de contratantes (com `state` e, se for casa de show, `venueName`, `venueAddress?`, `venueCapacity?`, `venueInstagram?`): a banda não altera, só "Adicionar ao fluxo".
- **Contractor** — conta de quem contrata (email único, `emailVerifiedAt` obrigatório para entrar, estado/cidade, senha e tokens como em User). Filhos: **ContractorVenue** (casas dele, opcionais) e **ContactRequest** (pedido a uma banda: cópia do nome da banda e da casa, `leadId?`, `removedAt`, e o combinado `hiredAt`/`hiredDate`/`startTime`/`endTime`/`place`/`valueCents`, só do contratante). Ver `docs/contratantes.md`.
- **BandReview** — avaliação da banda pelo link do show (`showId` único, `SetNull`; sem conta) ou, no fluxo escondido, pela conta do contratante (`contractorId?`, única por `(contractorId, bandId)`): `stars?` (0 a 5; entra na média da banda, no Início), `quote?`/`author`/`role?` e `testimonialStatus` (`PENDING | ACCEPTED | REFUSED`; `ACCEPTED` = a banda escolheu mostrar no EPK; todos ficam na seção Depoimentos). Consulte sempre com `validReviewWhere`.
- **FinanceEntry** — lançamento do Financeiro: `type` (`RECEITA | DESPESA`), `category` (`FinanceCategory`; quais valem por tipo em `lib/finance-categories.ts`, conferido no schema e no PATCH), `description`, `amountCents`, `date` e `paidAt` (datas puras; `paidAt` vazio = pendente), `showId?` (`onDelete: SetNull`). **O cachê do show não vira lançamento** — os totais somam `Show.cacheCents` + lançamentos (show cancelado fica fora). Repasse aos integrantes = despesa categoria `INTEGRANTES` com `lineupMemberId?` (`SetNull`). **Caixa** (regime de caixa, acumulado): `Band.cashOpeningCents` + `cashOpeningDate` + pagos − despesas pagas − repasses (`summarizeCash`/`fetchCash`).
- **Repertoire** / **RepertoireSong** — repertório e músicas em ordem (`position`); dados do Spotify são cópia editável (`spotifyUrl` canônico, `spotifyTrackId`, `imageUrl` só i.scdn.co, `durationMs`), `notes` por música.
- **BandEpk** — EPK da banda (1:1): `enabled` (opt-in), `tagline`, `showBandType` (opt-in: mostra `Band.types` na capa), `showRating` (opt-in: mostra a média das avaliações), `release`, `coverPath/Width/Height`, `coverFocus` (parte da capa visível no celular, 0–100). Filhos em ordem (`position`): **EpkPhoto** (`path` = caminho-base no storage), **EpkVideo** (`provider` `YOUTUBE | VIMEO`, `videoId`, `videoHash?`, `title`, `thumbnailUrl?`, `vertical` = quadro 9:16), **EpkTestimonial** (`quote`, `author`, `role?`). Ver `docs/epk.md`.
- **Rehearsal** — ensaio: `name`, `description`, `location`, `date` (data pura; 1ª ocorrência se recorrente), `time`, `recurrence` (`NONE | WEEKLY | BIWEEKLY | MONTHLY`), `recurrenceUntil?`, `repertoireId?` (`SetNull`), `songOrder` (ids das músicas na ordem do ensaio; vazio = do repertório). **RehearsalSongCheck** — música `REHEARSED | MISSED` por ocorrência (cascade com a música). Músicas do repertório têm **id estável** (o PATCH atualiza em vez de recriar). **RehearsalAttendance** — resposta por ocorrência: `memberId` (BandMember), `occurrenceDate`, `status` (`CONFIRMED | DECLINED`); sem registro = sem resposta.
- **Notification** — aviso de UMA pessoa (`userId` + `bandId`, cascade): `type` (`NotificationType`), `title`, `body`, `href` (caminho interno), `readAt?` (vazio = não lida), `dedupeKey?` (`@@unique([userId, dedupeKey])`: lembretes do cron e depoimentos não repetem). Índices por `userId` (a central lista todas as bandas da pessoa). **PushSubscription** — inscrição Web Push por navegador (`endpoint` único, `p256dh`, `auth`); apagada em 404/410 e no Sair. Ver `docs/notificacoes.md`.
- **OutreachMessage** — mensagem de abordagem da banda (`name`, `body` com os campos entre chaves; máx. 50). **AiUsage** — gerações com IA por banda e dia (`@@id([bandId, day])`), para a cota.
- **Deal** — negociação do Fluxo de contatos. `step` (`PRIMEIRO_CONTATO | PROPOSTA | PERDEU | GANHOU`, fixas), `source` (`CONTATO | EXPLORADOR`), `leadId?`/`stageId?` (uma negociação por contato/palco por banda), `venueId?` (casa criada ao ganhar), `notes` (observações da banda), cópia de `name/city/state` (origens com `SetNull`). **Casa a partir do fluxo só com etapa Ganhou** — regra `canAddToVenues`, conferida também em `POST /api/venues` (`dealId`).

Todas as entidades pertencem a uma banda (`bandId`, `onDelete: Cascade`). Exceção: `Show.venueId` é `onDelete: NoAction` — **casa com shows não pode ser apagada** (a API devolve 409 e a UI desabilita o botão). Não troque para `Restrict`: quebraria o cascade Band → Venue/Show.

Índices são compostos começando por `bandId` (todas as queries filtram por banda). Ao criar query nova com filtro/ordenação diferente, avalie um índice `(bandId, campo)`.

### Dinheiro
Sempre **centavos em `Int`** (campos com sufixo `Cents`), máx. `MAX_CENTS` (Postgres INTEGER é 32 bits). Nunca `Float`. Exiba com `formatCents`; nos formulários use `<CurrencyField>` (máscara, estado já em centavos).

### Datas
- `Show.date` (data pura) → `formatDateOnly` (UTC). Form → API como `YYYY-MM-DD`, convertido por `parseDateOnly`.
- Timestamps (`createdAt`…) → `formatDateTimeShort/Full`, no fuso `America/Sao_Paulo`.
- Nunca crie `new Intl.*Format` dentro de componente/loop; adicione em `lib/format.ts`.

## Convenções obrigatórias

### Multi-tenant / segurança
- **Toda** query de Venue/Show/Lead deve filtrar por `bandId` da banda ativa (`requireBandContext`/`withBand` — já conferem que o usuário é integrante). Por id: `findFirst({ where: { id, bandId } })`, ou `updateMany`/`deleteMany({ where: { id, bandId } })` checando `count` (uma query só). Nunca `findUnique/update/delete({ where: { id } })` sem checar posse antes.
- Ao associar um Show a uma Venue, validar que a venue pertence à mesma banda (ver `app/api/shows/route.ts`).
- Rotas públicas precisam ser liberadas explicitamente em `proxy.ts` (`/login`, `/cadastro`, `/esqueci-senha`, `/redefinir-senha`, `/termos`, `/privacidade`, `/convite/*`, `/avaliar/*` e `/api/reviews/*` (assinatura do link conferida na rota), `/api/auth/*`, `/contratante/entrar|cadastro|confirmar|esqueci-senha|redefinir-senha` e `/api/contractor/register|verify|password/*` (`PUBLIC_CONTRACTOR`), `/api/register`, `/api/leads/ingest`, `/api/password/forgot|reset`, `/api/cron/notificacoes` (CRON_SECRET), `/api/stripe/webhook` (assinatura do Stripe) e, em `isPublicIntegrationPath`, `/b/*`, `/embed/*`, `/embed.js`, `/api/public/*`). Qualquer nova rota é protegida por padrão.
- **Privacidade da agenda:** toda saída pública de show passa por `toPublicShow` (lista fechada; cachê, pagamento, detalhes de evento particular e contatos da casa nunca saem). Detalhes e contratos em `docs/integracoes.md`.
- Endpoints públicos ou de autenticação usam `rateLimit` (`lib/rate-limit.ts`). É por instância (em memória); para limite global, trocar a implementação por Redis/Upstash mantendo a assinatura.
- Segredos de integração: guardar só hash (ver `lead-ingest-auth.ts`).
- Nunca versionar `.env*` (só `.env.example`). Novas variáveis de ambiente devem ser adicionadas ao `.env.example`.

### Papéis (usuário × superadmin; administrador × visualizador × perfil de acesso na banda) — ver `docs/admin.md` §8
- Regras de acesso só em `lib/access.ts` (`decideAccess`) — o `proxy.ts` apenas executa. Mudou regra? Atualize `lib/access.test.ts`.
- Acesso da banda é **por módulo** (Administrativo, Financeiro, Marketing, Configurações — `lib/permissions.ts`). Rotas: `withBand(handler, "<módulo>")` (editar), `"<módulo>:view"` (ver) ou `"admin"` (integrantes, perfis, link de convite) — o 2º argumento é obrigatório. Páginas: `requireBandModule("<módulo>")` (ver) / `requireBandModule("<módulo>", "edit", fallback)` (criar/editar) / `requireBandAdmin()`; `requireBandContext` só em páginas fora de módulo (Início). Da conta: `withUser`/`requireUserId`; do painel: `withAdmin`/`requireAdminId`; do contratante: `withContractor`/`requireContractor` (toda query filtra por `contractorId`). Todos conferem **papel, perfil e conta ativa no banco**.
- Quem não edita o módulo nunca vê botão de ação: `const canEdit = canAccess(access, "<módulo>", "edit")` (a API já recusa com 403). Rota nova de página? Mapeie em `moduleForPath` (menu e abas filtram por ela). Dado de outro módulo numa tela (ex.: lançamentos no show) também segue `canAccess`.
- **Plano (Grátis × Pro)** — `docs/planos.md`: `ctx.access` já vem com o plano aplicado (no Grátis, sem Financeiro) e `ctx.plan.isPro` decide o resto. Recurso só do Pro: `withBand(handler, módulo, { pro: "O Fluxo de contatos" })` na API e `<ProLocked>` na página. Limite do Grátis: `FREE_LIMITS`, com `<PlanNotice>`. Nunca apague o que ficou acima do limite.
- Primeiro superadmin: `npm run admin:create -- --email … --name …` (recusa banco remoto sem `--confirm-remote`).
- Login do painel é Server Action (`app/admin/login/actions.ts`): falhas não podem cair em `/login` (das bandas).

### Leitura e escrita
- **Server Components** leem com Prisma direto: `const { bandId, access } = await requireBandModule("administrativo");` (redireciona se não logado, sem banda ou sem acesso ao módulo). Use `select` só com os campos exibidos.
- **Escrita**: formulários client usam `useJsonSubmit()` → `app/api/*` → `router.push(...)` + `router.refresh()`.
- **Route handler** padrão:
  ```ts
  export const PATCH = withBand<{ id: string }>(async (request, { bandId, params: { id } }) => {
    const parsed = await parseBody(request, algumSchema);
    if (!parsed.ok) return parsed.response;           // 400 JSON inválido / Dados inválidos
    const { count } = await prisma.x.updateMany({ where: { id, bandId }, data: parsed.data });
    if (count === 0) return jsonError(404, "X não encontrado");
    return NextResponse.json({ id });
  });
  ```
  Erros sempre `{ error: string }` em pt-BR (`jsonError`). Unique violation → `isUniqueViolation(e)` → 409.
- **Normalização fica no schema Zod** (trim, email minúsculo, UF maiúscula, "" → `null` via `optionalText`). Route handlers gravam `parsed.data` sem re-normalizar.
- Regras de domínio que valem para POST e PATCH ficam em `lib/<entidade>.ts` (ex.: `lib/shows.ts`), com teste.

### Enums e labels
- Labels e opções de select de enums ficam em `lib/` (`send-status.ts`, `show-payment-status.ts`) com `Record<Enum, string>` — ao criar um enum novo, siga o mesmo padrão e crie um `*Badge` correspondente.
- UFs: `lib/brazil-states.ts`. UF + cidade: `<CitySelectFields>` (IBGE com cache; se a API falhar, vira campo de texto).

### Integrações (contratos públicos) — ver `docs/integracoes.md`
- `/api/leads/ingest`: token em `Authorization: Bearer` ou `X-Lead-Token` (lookup por `leadIngestTokenHash`); aliases legados `phone`→`whatsapp`, `message`→`eventDescription` (teste em `lib/validations.test.ts`); CORS só para `LEADS_INGEST_ALLOWED_ORIGINS`; rate limit 60/min por token.
- `GET /api/public/v1/bands/<slug>/shows`, widget `/embed/<slug>/shows?tema&fundo&limite` e `public/embed.js` (mensagem `agenda-banda:resize`) são usados por sites de terceiros: **só adicione** campos/parâmetros; mudança incompatível = nova versão (`/v2`).
- Agenda desligada ou slug inexistente → mesmo 404 (não revela existência).
- Formulário público (`POST /api/public/v1/bands/<slug>/leads`): só aceita `Origin` do próprio app ou de `leadAllowedOrigins`; anti-spam por honeypot `website` + token de formulário (`lib/lead-form-token.ts`, ≥ 3 s) + rate limit; spam responde 201 sem gravar. Páginas com formulário usam `await connection()` (token por request). Detalhes em `docs/integracoes.md` §2.

### UI — design system
**Leia `docs/design-system.md` antes de criar ou alterar qualquer tela.** Resumo das regras obrigatórias:
- Use componentes de `components/ui/`; se nada serve, estenda/crie lá (e adicione à galeria `app/design-system/Gallery.tsx` e ao doc).
- Cores só por **token semântico** (`bg-surface`, `text-fg-muted`, `border-line`, `toneClass`…). Paleta crua (`zinc-500`, `bg-black/50`) e `dark:` são **erro de lint** em `app/` e `components/`.
- Status → `Badge` com tom fixo por significado (info = em andamento, success = concluído/pago, warning = pendente, danger = erro).
- Página: `metadata.title` + `containerClass` + `PageHeader` (único `<h1>`, ações à direita, no máx. 1 `primary`).
- Formulário: `*Field` (label ligado), `CurrencyField`/`PhoneField` para máscaras, `Alert` para erro, `FormActions` com `cancelHref`.
- Listagem: `FilterBar` → `EmptyState` → `Table` (todo `Td` com `label`; vira card no mobile) → `Pagination`.
- Tela de detalhe longa: blocos recolhíveis com `Card collapseId="<tipo>:<bloco>"` (ou `CollapsibleSection bare`) — estado salvo no aparelho, vale para todos os registros do tipo.
- Confirmação/exclusão: `ConfirmButton`/`ConfirmDeleteButton` (nunca `window.confirm`/`alert`); bloqueios com `disabledReason`. No detalhe, Remover fica no fim (`DangerZone`).
- Sucesso que muda de página: `showToast("Show cadastrado.")` antes do `router.push` (`components/ui/Toast.tsx`; `<Toaster>` no layout raiz). Erro continua em `Alert` no formulário.
- Ícones de `components/ui/icons.ts` por nome semântico (`VenueIcon`, `ShowIcon`…). Nome do produto: `PRODUCT_NAME`/`Brand`.
- Menu por **módulos** (`NAV_GROUPS` em `components/DashboardShell.tsx`), com o seletor da banda ativa no topo: Início (grupo sem título) · Administrativo (Casas, Shows, Ensaios — com selo de pendências, Repertórios) · Financeiro (Visão geral, Lançamentos) · Marketing (Contatos, Fluxo de contatos, Abordagem, Explorar Palcos, EPK profissional) · Configurações (Integrações — `need: "edit"`, Minha banda → Dados da banda (com a formação: Integrantes), Usuários, Perfis de acesso — filho `adminOnly`, Plano). No plano Grátis, os itens do Pro ficam no menu com o selo "Pro" (`isProPath`). Itens e abas do celular são filtrados pelo acesso (`moduleForPath` + `canAccess`); módulo sem item visível some. Header no topo do conteúdo: marca à esquerda; sino de notificações e avatar à direita (`UserMenu` → `DropdownMenu`: Minha conta, Alterar senha, Minhas bandas, Sair). URLs não têm prefixo de módulo. Recurso não lançado não aparece no menu (sem aviso "Em breve"); módulo inteiro não lançado = `soon: { icon }`. `matchNova: false` se houver sub-rota `nova`/`novo`; selos numéricos por item via `band.badges` (href → número); `children` para submenu (cada filho é uma rota com `PageHeader eyebrow`).
- Microcopy em pt-BR, botões com verbo, vocabulário fixo (Casa de show, Show, Contato, Cachê…; **Usuário** = quem acessa o app (`BandMember`), **Integrante** = quem está na formação da banda (`LineupMember`)). Teste em 390px e no tema escuro.
- **Mobile/PWA** (`docs/mobile.md`): no celular o app da banda tem barra de abas fixa embaixo (`MOBILE_TABS`) — elementos fixos no rodapé precisam considerar essa barra e `env(safe-area-inset-bottom)`; campos com ≥ 16px no celular (zoom do iPhone).

## Banco e migrations

- `prisma.config.ts` usa `DIRECT_URL` (se existir) para o CLI e `DATABASE_URL` no runtime. Supabase: `DATABASE_URL` = pooler modo transaction (6543); `DIRECT_URL` = pooler modo session (5432). Não usar `db.<ref>.supabase.co` (só IPv6 → P1001). Em serverless, `DATABASE_URL` deve ser a URL do pooler; o pool por instância é 3 na Vercel (`DATABASE_POOL_MAX`).
- Fluxo para alterar o schema: editar `schema.prisma` → `npm run db:migrate -- --name <descricao>` → commitar a pasta da migration. Em produção: `npm run db:deploy`.
- Migrations que transformam dados são escritas/ajustadas à mão (ex.: `20261007120000_money_cents_show_snapshot`, `20261007130000_token_hash_composite_indexes`). Confira se o resultado bate com o schema: `npx prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script`.
- TLS do Postgres é configurável por env (`DATABASE_SSL_REJECT_UNAUTHORIZED`, `PGSSLMODE`, `sslmode` na URL) — ver `lib/prisma.ts`.

## Comandos

```bash
npm install          # roda prisma generate no postinstall
npm run dev
npm run check        # lint + typecheck + testes (mesmo que o CI)
npm run test         # Vitest
npm run build        # prisma generate + next build
npm run deploy:check -- --pr <n>   # verificação pré-deploy (só leitura); `post --sha <sha>` espera o deploy e faz smoke test — docs/deploy.md

npm run admin:create -- --email … --name …   # primeiro superadmin (painel /admin)
npm run stripe:setup                          # produto, preços e portal no Stripe (docs/planos.md §5.1)
npm run stages:import -- --file <json> --dry-run   # importação em lote de palcos (docs/admin.md §6)
npm run stages:images -- --hosts <bucket> --dry-run  # gera miniaturas (WebP 400×300) dos palcos no storage (docs/admin.md §6.1)

# Banco LOCAL (PGlite, .local-db/) — valide migrations e features sem tocar em produção:
npm run db:local          # sobe o banco (deixe rodando)
npm run db:local:migrate  # prisma migrate deploy no banco local
npm run db:local:seed     # demo@local.test / senha-local-123 (admin de 2 bandas), viewer@local.test / senha-viewer-123, agenda /b/banda-demo
npm run dev:local         # next dev apontando para o banco local
```

**Antes de `npm run db:deploy` em produção, rode a migration no banco local** (`db:local:migrate`) e valide o fluxo com `dev:local`. `scripts/with-local-db.mjs <cmd>` roda qualquer comando apontando para o banco local. O `.env.local` aponta para o Supabase de produção — nunca rode seed/testes destrutivos sem o wrapper local.

**Deploy:** quando o usuário pedir "deploy", use a skill `.claude/skills/deploy` (processo completo em `docs/deploy.md`: verificação → migrations em produção antes do merge → merge do PR → espera do deploy na Vercel → smoke test). Migrations precisam ser aditivas.

CI: `.github/workflows/ci.yml` (lint, typecheck, testes, `prisma validate`, build) em push/PR para `main`.
Testes: funções puras em `lib/` têm `*.test.ts` ao lado. Ao criar regra de negócio, extraia para `lib/` e teste lá.

## Débitos técnicos conhecidos

- **Vazamento:** um SQLite criado por `.env` malformado (path `dev.db"AUTH_SECRET=…`) foi versionado em `7d4e466` e removido depois; **continua no histórico do GitHub** até reescrever o histórico. O `AUTH_SECRET` e os dados desse banco devem ser considerados vazados.
- Rate limit é em memória (por instância serverless), não global.
- Não há testes E2E (Playwright) nem de integração com banco; os testes cobrem só `lib/`.
- Escritas via route handlers + `fetch`; migrar para Server Actions (`useActionState`) é opcional, mas manteria `/api/leads/ingest` como REST.
- Débitos de UX detalhados: seção 12 de `docs/design-system.md`.
- Marketing: EPK Profissional, Explorar Palcos e Abordagem com IA desenhados em `docs/modulos-marketing.md`. Feito: painel superadmin com cadastro de palcos (base do Explorar). Feito: Explorar Palcos das bandas (`/explorar`, §4.2.1) e Fluxo de contatos (`/fluxo`, §4.4). Feito: EPK (`docs/epk.md`) e Abordagem (`/abordagem`, §5). Pendente: registro de envio e follow-up.
- Painel: sem log de auditoria das ações da equipe; importação em lote só por script (sem upload no painel); superadmin não redefine senha de outro admin pela tela (usar `npm run admin:create -- --reset`).
- Financeiro V1 feito (`docs/financeiro.md`). Caixa e repasse aos integrantes feitos (botão no show cria os lançamentos). Pendente (v2): sinal/pagamento parcial, repasse parcial, Pix copia e cola com valor, comissão automática, recibo/PDF, extrato do caixa.
- Planos (`docs/planos.md`): cobrança pelo Stripe feita; sem troca mensal/anual pelo app, sem NFS-e e sem notificação de pagamento recusado na central.
- Contratantes (`docs/contratantes.md`): termos de uso e política de privacidade são rascunho (`docs/legal/`: preencher os campos entre colchetes e revisão jurídica antes de divulgar; sem exclusão de conta pelo app, sem guarda de registros de acesso); sem bloqueio de contratante pela banda.
- Perfis de acesso: sem permissão por tela dentro do módulo nem por campo (o cachê segue o Administrativo); usuários/perfis só pelo administrador.
- Notificações (`docs/notificacoes.md`): sem preferências por tipo, sem resumo por email, sem limpeza de antigas. Ação nova que a banda precisa saber? Dispare com `after(() => notifyBand(...))`.
- Integrações — fase 3 (iCal, redirecionamento de slug antigo, webhooks, email de novo lead, captcha): `docs/integracoes.md`.
