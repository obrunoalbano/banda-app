# Painel superadmin (`/admin`)

Área da **equipe do produto** — separada do app das bandas. Hoje cadastra **palcos** (base curada do Explorar Palcos) e **usuários** (bandas, contas de usuário e outros administradores). Leia antes de mexer em `app/admin/`, `app/api/admin/`, `lib/access.ts`, `auth.ts` ou nos modelos `AdminUser`/`Stage`/`User`/`BandMember`. O acesso das pessoas às bandas (multi-bandas, integrantes, convites) está na §8.

---

## 1. Papéis e acesso

| Papel | Tabela | Login | Área | APIs |
| --- | --- | --- | --- | --- |
| `user` | `User` (pessoa; acessa N bandas via `BandMember` — §8) | `/login` (provider `credentials`, client) | `/casas`, `/shows`, … | `/api/*` |
| `superadmin` | `AdminUser` (equipe) | `/admin/login` (provider `admin`, **Server Action**) | `/admin/*` | `/api/admin/*` |

- Tabelas separadas de propósito: o superadmin não é cliente nem tenant; uma falha numa área não dá acesso à outra.
- O JWT carrega `role` e `mustChangePassword` (`auth.ts`). Tokens antigos (sem `role` ou com `role: "band"`, de antes de multi-bandas) contam como `user` — a migração criou cada `User` com o **mesmo id** da banda, então essas sessões continuam válidas.
- **Regras em `lib/access.ts` (`decideAccess`, função pura com teste)**, executadas pelo `proxy.ts`:
  - superadmin em página de banda → `/admin`; em API de banda → 403;
  - usuário em `/admin/*` → `/casas`; em `/api/admin/*` → 403;
  - sem sessão: páginas do painel → `/admin/login`; APIs → 401;
  - `mustChangePassword`: tudo redireciona para `/conta/senha` ou `/admin/senha` (APIs → 403), exceto a própria troca de senha.
- **Defesa em profundidade** no servidor: `requireUserSession`/`requireBandContext` e `requireAdminSession`/`requireAdminId` (`lib/session.ts`) conferem papel **e conta ativa no banco** (deduplicado por request); `requireBandContext` também confere que o usuário é integrante da banda ativa e que ela não está desativada. Rotas do painel usam `withAdmin` (`lib/api.ts`).
- Desativar conta (`disabledAt`) corta o acesso **na hora**, mesmo com JWT válido (a checagem no banco nega e redireciona para `/login?code=disabled_or_expired`); o login mostra "conta desativada" só depois da senha correta (não confirma emails a terceiros).

## 2. Senhas
- Conta criada ou redefinida pelo painel recebe **senha provisória** (`generateTempPassword`, `xxxx-xxxx-xxxx`, sem caracteres ambíguos), exibida **uma única vez** (`TempPasswordReveal`); só o hash é salvo; `mustChangePassword = true`.
- Troca da própria senha: `POST /api/account/password` (`/conta/senha`) e `POST /api/admin/password` (`lib/change-password.ts`): confere a atual, grava a nova, limpa `mustChangePassword` e atualiza o JWT (`unstable_update`).
- **Esqueci minha senha (usuários do app):** `/esqueci-senha` → `POST /api/password/forgot` (resposta igual exista ou não a conta; rate limit por IP e por email) envia por email um link `/redefinir-senha?token=…` → `POST /api/password/reset`. Token de 256 bits; o banco guarda só o SHA-256 (`User.passwordResetTokenHash`), vale 1 hora, uso único, um por vez (pedir de novo invalida o anterior; trocar a senha logado também). Regras em `lib/password-reset.ts` (com teste). Em produção o link usa **só** `NEXT_PUBLIC_APP_URL` (nunca o Host da requisição — evita *reset poisoning*); sem ela, nada é enviado. Email: `lib/email.ts` (API da Resend, `RESEND_API_KEY` + `EMAIL_FROM`); sem essas variáveis, em desenvolvimento o email sai no console do `npm run dev`. Sessões JWT já abertas continuam válidas após a redefinição (mesma limitação da troca de senha).
- **Trocar a senha encerra as outras sessões:** toda troca (própria, pelo link do email, pelo painel ou por `admin:create -- --reset`) grava uma `sessionStamp` nova na conta; o JWT guarda a do login e `sessionStillValid` (`lib/access.ts`) compara as duas a cada request. Quem troca a própria senha continua conectado só naquele navegador. Os avisos push dos outros aparelhos são desligados. Para trocar uma senha, use `passwordChange` (`lib/passwords.ts`), nunca só o `passwordHash`.
- Depois de trocar, o formulário faz **navegação completa** (`window.location.assign`): o roteador do Next guardou pré-carregamentos feitos durante a senha provisória (todos redirecionando para a troca).

## 3. Primeiro acesso (bootstrap)
Não existe superadmin até alguém criar o primeiro pelo terminal:

```bash
npm run admin:create -- --email voce@empresa.com --name "Seu Nome"               # banco do .env.local
npm run admin:create -- --email voce@empresa.com --name "Seu Nome" --confirm-remote  # obrigatório se o banco não for local
npm run admin:create -- --email voce@empresa.com --reset                          # nova senha provisória (reativa a conta)
node scripts/with-local-db.mjs node scripts/create-superadmin.mjs --email …       # banco local (PGlite)
```
O comando mostra o banco de destino, recusa banco remoto sem `--confirm-remote`, e imprime a senha provisória. Os demais administradores são criados pelo próprio painel (**Usuários → Administradores**). Seed local: `admin@local.test` / `senha-admin-123`.

## 4. Telas
| Rota | O quê |
| --- | --- |
| `/admin/login` | Login da equipe (Server Action: erro volta para a mesma tela; destino decidido na action) |
| `/admin` | **Visão geral** (primeira tela): o que precisa de atenção hoje, números dos planos, últimas bandas e plataforma — §4.1 |
| `/admin/palcos` | Lista com resumo (publicados, rascunhos, arquivados, **para reverificar**), filtros (nome/cidade, situação, UF), paginação |
| `/admin/palcos/novo` · `/admin/palcos/[id]` | Cadastro/edição + curadoria: **Publicar**, **Marcar como verificado**, **Arquivar**, **Voltar para rascunho**, **Excluir** (só rascunho) |
| `/admin/usuarios/bandas` | Bandas: busca (nome ou email de usuário), situação, **plano** (em teste, assinantes, Pro com data para acabar, Grátis), administradores, nº de usuários e a data que importa no plano (fim do teste, próxima cobrança) |
| `/admin/usuarios/bandas/nova` · `/[id]` | Criar banda + administrador (email existente → só ganha a banda; novo → conta com senha provisória) · dados, usuários, integrações, uso, **Desativar/Reativar banda** |
| `/admin/usuarios/contas` · `/[id]` | Contas de usuário: busca, situação (ativas, desativadas, senha provisória) · bandas da conta, **Redefinir senha**, **Desativar/Reativar conta** |
| `/admin/usuarios/contratantes` · `/[id]` | Contas de contratante: busca (nome, email, cidade), situação (ativas, email não confirmado, desativadas) · dados da conta, nº de pedidos e de casas, **Desativar/Reativar conta**. O conteúdo dos pedidos não aparece — `docs/contratantes.md` |
| `/admin/usuarios/administradores` (+`/novo`) | Equipe; desativar/reativar (ninguém desativa a si mesmo) |
| `/admin/senha` | Troca da própria senha |

`/admin/usuarios` → `/admin/usuarios/bandas` (redirect HTTP no `next.config.ts`). Shell: `DashboardShell variant="admin"` (menu próprio + faixa "Painel administrativo"). Páginas `noindex`.

**Plano da banda:** a lista de bandas mostra o plano e os pedidos ("Pediram o Pro"); no detalhe, a equipe vê a assinatura do Stripe (com link), libera o Pro até uma data, tira a liberação ou dispensa o pedido (`PATCH /api/admin/bands/[id]/plan`) — `docs/planos.md` §5.

### 4.1 Visão geral
Regras em `lib/admin-overview.ts` (puras, com teste); consultas em `lib/admin-overview-query.ts`. Só bandas ativas.

**Precisa de atenção** — no máximo uma linha por banda, a primeira situação que valer nesta ordem. A linha some sozinha quando a situação muda.

| Filtro | Quando aparece |
| --- | --- |
| Pagamento | Assinatura `past_due`/`unpaid` no Stripe. O vencimento é o fim da tolerância menos `PAYMENT_GRACE_DAYS` |
| Pedidos | `proRequestedAt` preenchido (só acontece sem o Stripe configurado) |
| Fim do Pro | Teste ou Pro que não renova: dos últimos 5 dias (`ENDING_SOON_DAYS`) até 7 dias depois do fim, se a banda ainda não escolheu entre Grátis e Pro |
| Parou no pagamento | Abriu o pagamento do Stripe e não terminou: depois de 1 hora e por 7 dias. Tem prioridade sobre "Fim do Pro" |

- O total aparece no menu (`badges` do `DashboardShell`), em todas as telas do painel.
- **Receita por mês** é estimativa: assinaturas que renovam ou em tolerância, com a anual ÷ 12, sem as taxas. Pro liberado pela equipe não entra na conta (aparece à parte em Assinantes).
- **Já usa / Sem uso:** se a banda criou algo (casa, show, ensaio, repertório, lançamento, negociação, abordagem, integrante ou EPK). Só sim ou não: o painel não mostra o conteúdo.

O filtro **Plano** da lista de bandas usa os mesmos grupos (`planGroup`), então bate com os números daqui. O plano é calculado, não é coluna: a lista filtra pelos ids de `getBandsOverview` e ordena por quem acaba antes (no Grátis, quem saiu do Pro por último).

### 4.2 Email para a equipe
Vai para **todas as contas ativas do painel** (`notifyTeam` em `lib/notify-team.ts`; textos em `lib/team-email.ts`, com teste). Traz só o nome da banda, o plano e o link para o painel.

| Quando | De onde sai |
| --- | --- |
| A banda pediu o Pro | `POST /api/band/plan/request`. Pedido repetido não manda outro |
| O pagamento atrasou | `syncSubscription`, quando a assinatura passa para `past_due`/`unpaid`. Um email por atraso, mesmo com avisos repetidos do Stripe |

Usa a Resend (`RESEND_API_KEY`, `EMAIL_FROM`), como o resto do app. Falha de envio só vai para o log: a pendência continua na Visão geral.

## 5. Palcos (base curada) — `Stage`
- Global (não pertence a banda). Campos: nome, tipo (`StageType`), cidade/UF, estilos (`genres[]`), Instagram (normalizado `@handle`), site, telefone/email **comerciais**, capacidade, programação/observações, **fonte da informação** (interna), situação (`DRAFT` → `PUBLISHED` → `ARCHIVED`), `verifiedAt/By`, `createdBy`.
- **LGPD:** só canais institucionais. Nome/telefone pessoal de responsável **não** entram (ficam na `Venue` privada de cada banda).
- Publicar = verificar agora. **Reverificação** sugerida após 180 dias (`needsReverification`, selo "Reverificar").
- O Explorar Palcos (bandas, `/explorar`) mostra só `PUBLISHED` — ver `docs/modulos-marketing.md` §4.2.1. Arquivar tira o palco do diretório; as casas que bandas já criaram a partir dele continuam (`stageId` vira `null` só se o palco for excluído).

## 6. Importação em lote de palcos
Script `scripts/import-stages.mjs` (normalização em `lib/stage-import.ts`, com teste). Use para bases **próprias da equipe** (ou com licença de reúso) — a origem fica registrada em cada palco (`sourceNote`).

```bash
npm run stages:import -- --file venues.json --dry-run                                   # relatório, não grava
node scripts/with-local-db.mjs node scripts/import-stages.mjs --file venues.json --admin-email voce@empresa.com   # banco local
npm run stages:import -- --file venues.json --admin-email voce@empresa.com --confirm-remote                      # produção
```
- Formato: lista ou `{ venues: [...] }` com `id, name, type, state, city, phone, whatsapp, instagram, imageUrl, verified, lastActivity, created_at`.
- Normaliza: tipo (Bar, Pub, Casa de Shows, Espaço Cultural, Teatro…), **"Cidade (Bairro)" → cidade + bairro**, telefones `(11) 99999-0000`, Instagram `@perfil`, imagem só https, `lastActivity` (ano, timestamp ou data).
- Descarta sem nome/cidade/UF válida; ignora duplicados (nome + cidade + bairro + UF, sem acento/caixa).
- `--status PUBLISHED` (padrão) ou `DRAFT` para os novos. Publicado: só quem tem `verified=1` na origem recebe `verifiedAt`; os demais entram na fila **Reverificar**.
- **Reimportar** a mesma origem (`--source`, padrão `base-equipe`) atualiza os dados pelo `externalId` sem duplicar e **sem mexer na curadoria** (situação/verificação).
- Arquivos de dados ficam fora do git (`/venues.json`, `/data/` no `.gitignore`) — contêm contatos.

### 6.1 Imagens dos palcos
Servimos **só a miniatura** otimizada no nosso storage: WebP 400×300, ~16 KB (`imageThumbUrl`) — ~90 MB para ~5,7 mil palcos (originais: ~1,3 GB). `imageUrl` é o **link de origem** (bucket da equipe): nunca exibido, usado para gerar/regerar a miniatura.

```bash
# 1) importar aceitando só imagens do bucket da equipe (as de terceiros são descartadas)
npm run stages:import -- --file venues.json --image-hosts <bucket>.r2.dev …
# 2) gerar miniaturas (retomável; pula quem já tem)
npm run stages:images -- --hosts <bucket>.r2.dev --dry-run
npm run stages:images -- --hosts <bucket>.r2.dev --drop-others --clear-broken --confirm-remote   # produção
node scripts/with-local-db.mjs node scripts/migrate-stage-images.mjs --hosts <bucket>.r2.dev --limit 100  # local
```
- **Destino:** `--storage local` (padrão no banco local) grava em `.local-media/` (fora do git), servido em `/media/…` só em desenvolvimento (ou com `SERVE_LOCAL_MEDIA=1`, ligado pelo `with-local-db.mjs`). `--storage supabase` (padrão no banco remoto) usa o **Supabase Storage**, bucket público `media` (criado automaticamente) — requer `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` no `.env.local` (chave de serviço: nunca no navegador nem no git).
- Caminho `stages/<id>/thumb-<hash>.webp`: o hash muda quando a imagem muda (sem cache antigo na CDN; cache de 1 ano).
- **Imagem de origem trocada** (reimportação ou edição no painel) → `imageThumbUrl` volta a `null` e a próxima execução gera de novo.
- `--drop-others`: remove links de outros hosts (direito de imagem incerto). `--clear-broken`: remove links que dão 404/410.
- Concorrência padrão 6 (o `r2.dev` tem limite de tráfego; o script espera e tenta de novo). ~7 imagens/s.
- Exibição: `components/admin/StageThumb.tsx` (`next/image` com `unoptimized` — o arquivo já é otimizado; não consome a otimização da Vercel). Sem miniatura → placeholder com ícone.

## 7. Checklist ao estender o painel
- [ ] Página nova em `app/admin/(painel)/…` (o layout já exige superadmin) com `requireAdminId()`.
- [ ] Rota de API em `app/api/admin/…` com `withAdmin`.
- [ ] Nada de dado de negócio das bandas (casas, cachês, contatos) exposto sem necessidade — o painel administra **contas**, não o conteúdo delas.
- [ ] Ações destrutivas/irreversíveis com `ConfirmButton`.
- [ ] Item novo no menu: `ADMIN_NAV_GROUPS` em `components/DashboardShell.tsx`.
- [ ] Teste em `lib/access.test.ts` se mudar regra de acesso.

## 8. Acesso multi-bandas (usuários e convites)

**Modelo:** `User` (pessoa: email + senha) ⟷ `BandMember` (papel na banda) ⟷ `Band` (tenant, dono dos dados). Um usuário acessa N bandas; cada banda tem N usuários (na UI: Minha banda → **Usuários** — empresário, selo e produção também entram aqui). A **formação** da banda (Integrantes, instrumento, parte do cachê) é `LineupMember`, em Dados da banda, e independe de acesso (§8.2).

| Papel (`BandRole`) | Pode |
| --- | --- |
| `ADMIN` (Administrador) | tudo na banda: criar/alterar/excluir dados, Integrações, dados da banda, **usuários, perfis e link de convite** |
| `VIEWER` (Visualizador) sem perfil | consultar todos os módulos (inclusive Financeiro e o CSV); não vê Integrações; telas de criar/editar redirecionam |
| `VIEWER` + **perfil de acesso** | o que o perfil liberar, por módulo (abaixo) |

### 8.1 Perfis de acesso (`BandProfile`)

Minha banda → **Perfis de acesso** (`/banda/perfis`, só administrador): perfis com nome e nível por **módulo** — `administrativo`, `financeiro`, `marketing`, `configuracoes`, cada um `VIEW` (Visualizar), `EDIT` (Editar) ou vazio (sem acesso; o módulo some do menu, das abas do celular e do Início). Regras puras em `lib/permissions.ts` (com teste); consultas em `lib/band-profiles.ts`.

| Módulo | Rotas (`moduleForPath`) | Observações |
| --- | --- | --- |
| Administrativo | `/casas`, `/shows`, `/ensaios`, `/repertorios` | cachê e situação do pagamento aparecem no show para quem vê o módulo; responder a própria presença em ensaio exige só Visualizar |
| Financeiro | `/financeiro` (e o CSV) | "Financeiro do show" (lançamentos) e "A receber" no Início seguem este módulo |
| Marketing | `/contatos`, `/fluxo`, `/abordagem`, `/explorar`, `/epk` | |
| Configurações | `/banda`, `/integracoes` | Editar = dados/logo da banda, formação (integrantes) e Integrações. **Usuários, perfis e link de convite continuam só do administrador** |

- **Atribuir:** o select "Acesso" do usuário (e do link de convite) tem Administrador, Visualizador (vê tudo) e cada perfil (`accessOptions` em `lib/band-roles.ts`; valor `perfil:<id>` — `parseAccessChoice`). Perfil só vale com `VIEWER` (`resolveMemberAccess` descarta para administrador e recusa perfil de outra banda). Quem entra pelo link recebe o perfil do link (`Band.inviteLinkProfileId`).
- **Alterar o perfil** vale na hora para todos que o usam (o acesso é lido do banco a cada request). **Remover** só perfil sem uso (usuários e link) — `profileDeleteBlock`, 409 na API.
- **Notificações e emails** seguem o módulo (`NOTIFICATION_MODULE` em `lib/notifications.ts`): avisos "para todos" exigem ver o módulo; avisos de gestão (contato novo, ausência em ensaio, cachê atrasado) exigem editar; "entrou na banda" só administrador. Email/lembrete de ensaio e listas de presença: só quem vê o Administrativo (`moduleViewersWhere`).
- **Proteção:** API = `withBand(handler, "<módulo>")` (editar), `"<módulo>:view"` (ver) ou `"admin"`; páginas = `requireBandModule(módulo, "view" | "edit", fallback)` / `requireBandAdmin()`; botões com `canAccess(access, módulo, "edit")`.

- **Cadastro** (`/cadastro` → `POST /api/register`): cria o `User` e a **primeira banda** (vira `ADMIN`). Mais bandas em `/bandas` (`POST /api/bands`).
- **Banda ativa:** cookie `banda_atual` (só preferência; a posse é conferida no banco a cada request — `getBandContext`). Sem cookie válido usa a primeira banda; sem nenhuma banda → `/bandas`. Trocar: seletor no topo do menu → `/bandas` → `POST /api/bands/current`.
- **Acesso por módulo obrigatório:** `withBand(handler, access)` exige o 2º argumento — `"administrativo"` (editar o módulo), `"administrativo:view"` (ver) ou `"admin"` (só administrador); 403 com a mensagem do módulo (§8.1). Rotas da conta (perfil, senha, criar/trocar banda, aceitar convite): `withUser`. Páginas: `requireBandModule(módulo, need, fallback)`; nas listagens/detalhes os botões de ação aparecem só com `canAccess(access, módulo, "edit")`.
- **Usuários** (`/banda/usuarios`; o antigo `/banda/integrantes` redireciona — `next.config.ts`; `app/api/band/members/*`): o administrador informa nome, email e acesso.
  - email **já tem conta** → vínculo na hora (a banda aparece no próximo acesso da pessoa);
  - email **sem conta** → convite pendente (`userId` vazio): link `/convite/<token>` enviado por email (Resend) e mostrado para o administrador copiar (WhatsApp). Token de 256 bits, só o SHA-256 no banco, vale 14 dias, uso único; "Novo link" invalida o anterior (e, se a pessoa já tiver criado conta nesse meio-tempo, vincula na hora).
  - `/convite/<token>` decide: logado com o email do convite → **Aceitar**; logado com outro email → sair; sem sessão → **Criar conta** (`/cadastro?convite=…`, email travado no do convite) ou **Entrar** (se o email já tiver conta).
  - O convite só é aceito pelo **link** (não por email igual no cadastro): o app não verifica email no cadastro, então vincular por email permitiria a alguém se cadastrar com o email de outra pessoa e herdar o convite.
  - A banda nunca fica sem administrador com conta (`lastAdminBlock` em `lib/members.ts`, com teste) — vale para remover e para rebaixar (inclusive "Sair da banda").
  - Rate limit: 30 convites/hora por banda (`RATE_LIMITS.bandInvite`).
- **Link de convite da banda (grupo)** — Minha banda → Usuários → "Link de convite da banda": um link reutilizável (`/convite/banda/<token>`) para mandar no grupo. Quem abre cria a conta (`/cadastro?banda=…`, qualquer email) ou entra, e vira integrante com o acesso escolhido (`Band.inviteLinkRole` + `inviteLinkProfileId`, padrão Visualizador; ao escolher Administrador a tela avisa).
  - Token = `<nonce>.<HMAC-SHA256(AUTH_SECRET)>` (`lib/band-link.ts`): o banco guarda só o nonce (`Band.inviteLinkNonce`), então o administrador vê o link de novo a qualquer momento, mas vazar o banco não vaza links. Trocar o `AUTH_SECRET` invalida os links.
  - "Gerar novo link" troca o nonce (o anterior para de funcionar); "Desativar" zera o nonce. Quem já entrou continua na banda. API: `PATCH /api/band/invite-link` (só administrador).
  - Entrada (`joinBandByLink` em `lib/band-access.ts`): já é usuário da banda → nada muda (a tela mostra "Você já faz parte"); convite individual pendente para o mesmo email → é aceito (vale o acesso daquele convite); senão cria o integrante. Logado: `POST /api/invites/band/<token>`.
- **Email não enviado:** a tela do convite mostra o motivo (ex.: `Resend 403: …`, `EMAIL_FROM` ausente) para diagnóstico — `sendEmailResult` em `lib/email.ts`. Links dos emails usam `NEXT_PUBLIC_APP_URL` ou, na Vercel, `VERCEL_PROJECT_PRODUCTION_URL`.
- **Painel:** desativar uma **banda** corta o acesso de todos a ela e tira do ar tudo o que é público (agenda, widgets, API, formulário, EPK e ingestão de contatos por token); desativar uma **conta** corta o acesso da pessoa a todas as bandas.
- **Legado:** `Band.email`, `passwordHash`, `mustChangePassword`, `passwordReset*` ficaram no schema (anuláveis) só para a migração ser aditiva; nada lê esses campos. Remover numa migration futura (contração).

**Plano Grátis:** criar, alterar e atribuir perfis faz parte do Pro. Quem já tem um perfil continua com ele (tirar daria mais acesso) — `docs/planos.md` §3.

### 8.2 Formação da banda (Integrantes) — `LineupMember`

Dados da banda → **Integrantes** (`/banda#integrantes`; criar/editar em `/banda/integrantes/novo` e `/[id]/editar`): quem toca ou trabalha nos shows, com **instrumento ou função** e **parte do cachê** — porcentagem do cachê (até 2 casas, soma da formação ≤ 100%) ou valor fixo por show. Não precisa ter acesso ao app; pode ser ligado a um **usuário** da banda (traz o nome; um usuário por integrante; remover o usuário só desfaz o vínculo).

- **Chave Pix** (opcional): tipo CPF, Telefone ou Outro (email/chave aleatória) + valor. CPF é conferido (dígitos verificadores) e telefone exige DDD; os dois são guardados só com dígitos (`lib/pix.ts`). Usada no **Copiar chave Pix** do repasse no show.
- Quem edita: Configurações = Editar (`withBand(..., "configuracoes")`). A **parte do cachê** e a **chave Pix** só aparecem com acesso ao Financeiro e só mudam com Financeiro = Editar (a API ignora os campos sem esse acesso — `prepareLineupData` em `lib/lineup-query.ts`).
- **Divisão do cachê** no detalhe do show (quem vê o Financeiro): valor de cada integrante sobre o cachê do show e o que "fica para a banda" (negativo = alerta). Despesas do show não entram. Cada integrante aparece como **Pago** ou **Aguardando pagamento**; **Registrar repasse** (Financeiro = Editar) copia a chave Pix e registra o pagamento como despesa `INTEGRANTES`; **Não fez o show** tira o integrante da divisão daquele show (a porcentagem dele é redistribuída entre quem tocou; valor fixo fica para a banda) — ver `docs/financeiro.md` (Caixa). Regras em `lib/lineup.ts` (com teste).
