# Planos: Grátis e Pro

O plano é **da banda** (uma assinatura por banda; os outros usuários não pagam). Toda banda nova usa o Pro por **15 dias**; depois, sem assinatura, continua no **Grátis, sem prazo**. Nada é apagado: o que é do Pro fica guardado e volta quando a banda assina.

Preços e limites também estão no site do produto (`banda-site`, seção `#planos`): **mude os dois juntos**.

## 1. O que cada plano tem

| | Grátis | Pro |
| --- | --- | --- |
| Preço | R$ 0 | R$ 39,90/mês ou R$ 399/ano, por banda |
| Casas, shows, ensaios, contatos, usuários, integrantes | ilimitados | ilimitados |
| Repertórios | 3 editáveis (os outros abrem só para leitura) | ilimitados |
| Cachê e pagamento em cada show | sim | sim |
| Financeiro (caixa, divisão do cachê, repasse com Pix, lançamentos, planilha) | não | sim |
| Fluxo de contatos, Explorar Palcos | não | sim |
| Abordagem | 2 mensagens; IA 2 vezes por semana (segunda a domingo) | 50 mensagens; IA 20 vezes por dia |
| EPK | capa, frase, release e 1 vídeo | 12 fotos, 6 vídeos, 8 depoimentos |
| Perfis de acesso (criar, alterar, atribuir) | não | sim |
| Agenda, formulário, widget e EPK públicos | com a marca "banda app" | sem a marca |

Limites em `FREE_LIMITS` e preços em `PLAN_PRICE` (`lib/plans.ts`).

## 2. Como o plano é calculado

Campos da `Band` (datas puras, **último dia incluído**):

- `trialEndsOn`: último dia do teste. Vazio = criação + 15 dias (toda banda nova).
- `proUntil`: último dia do Pro liberado pela equipe.
- `subscription` (`BandSubscription`): situação, próxima cobrança e até quando a assinatura no Stripe garante o Pro (§5).
- `freeAcceptedAt` + `freeRepertoireIds`: quando a banda escolheu continuar no Grátis e quais repertórios seguem editáveis.
- `proRequestedAt` + `proRequestedCycle`: pedido em aberto (só sem o Stripe configurado).

`resolvePlan(band, today)` devolve `{ isPro, source, lastDay, daysLeft, choicePending, renewal, nextChargeOn }`; vale o que terminar depois (teste, equipe ou Stripe). Não há cron: o plano muda sozinho na virada do dia (Brasília).

**Transição (migration `band_plans`):** bandas criadas antes de os planos entrarem no site ganham 60 dias de Pro, contados do dia da migration; as que chegaram depois ganham 15.

## 3. No código

- `BandContext` (`lib/session.ts`): `plan`, `access` (**já com o plano aplicado**: no Grátis, `financeiro` é `null`) e `memberAccess` (só papel/perfil). Use sempre `access`; `memberAccess` só para explicar que o bloqueio é do plano (menu, telas do Pro) e na planilha.
- API: o módulo Financeiro já é recusado no Grátis. Recurso de outro módulo: `withBand(handler, "marketing", { pro: "O Fluxo de contatos" })`. Limite de quantidade: conferir `plan.isPro` no handler. Sempre 403 com mensagem que aponta para Minha banda → Plano.
- Página só do Pro: `if (!ctx.plan.isPro) return <ProLocked feature="fluxo" ctx={ctx} />;`. Tela que continua funcionando com limite: `<PlanNotice>`.
- Menu: itens de `isProPath` ganham o selo "Pro" no Grátis (não somem).
- Páginas públicas: `showBrand` em `getPublicAgenda`, `getPublicBand` e `getPublicEpk`. O campo não sai na API pública.

Regras que não são óbvias:

- **Perfil de acesso no Grátis continua valendo.** Tirar daria mais acesso à pessoa. Só não dá para criar, alterar ou atribuir outro (`profilePlanBlock`).
- **Remover é sempre permitido** (repertório, abordagem, perfil sem uso). Ao remover um item liberado, o mais antigo dos bloqueados ocupa a vaga.
- **Planilha do Financeiro** (`/financeiro/exportar`) funciona no Grátis: os dados são da banda.
- **EPK no Grátis:** a tela troca só o primeiro vídeo; os outros ficam guardados. Se a banda remove o primeiro, o próximo guardado aparece.
- A escolha dos 3 repertórios é feita **uma vez** por fim do Pro.

## 4. Telas

- `/banda/plano`: comparação, preço mensal/anual e assinatura. Todo usuário da banda vê; só administrador assina ou gerencia.
- Início: aviso nos últimos 5 dias ou quando o pagamento não passou (só administrador; "Agora não" esconde até o dia seguinte, cookie `aviso_plano`).
- `/fim-do-pro`: aparece uma vez para o administrador, ao abrir o Início depois do último dia. Os números são da própria banda.

## 5. Assinatura pelo Stripe

A banda paga na página do Stripe (Checkout) e cuida da assinatura no portal do Stripe: forma de pagamento, recibos e cancelamento. **Nenhum dado de cartão ou Pix passa pelo app.** O Stripe recebe o nome da banda e o email de quem assina.

| Peça | Onde |
| --- | --- |
| Regras (acesso por situação, primeira cobrança), com teste | `lib/billing.ts` |
| Cliente, preços e portal | `lib/stripe.ts` |
| Sincronização com o banco | `lib/stripe-sync.ts` |
| Abrir pagamento / portal | `POST /api/band/plan/checkout` · `POST /api/band/plan/portal` (só administrador) |
| Volta do Stripe | `/banda/plano/retorno` (atualiza na hora, sem esperar o aviso) |
| Avisos do Stripe | `POST /api/stripe/webhook` (público no proxy; protegido pela assinatura do corpo) |
| Espelho no banco | `BandSubscription` (1:1 com a banda) |

Como funciona:

- **Assinar durante o teste** não perde dias: a primeira cobrança é no dia seguinte ao último dia de Pro. O Stripe exige 48 horas de antecedência; nos dois últimos dias a banda ganha as horas que faltam.
- **O aviso só diz "algo mudou"**: `syncSubscription` busca a situação atual no Stripe. Por isso aviso repetido ou fora de ordem não estraga nada. Erro responde 500, e o Stripe tenta de novo por até 3 dias.
- **Tolerância de 10 dias** depois do vencimento (`PAYMENT_GRACE_DAYS`): o Pix recorrente leva de 3 a 7 dias para confirmar, e sobra tempo para trocar um cartão recusado. Passou disso, a banda vai para o Grátis até regularizar.
- **Cancelou:** o Pro vale até o fim do período pago, sem tolerância.
- **Nunca duas assinaturas:** antes de cobrar, o app confere no Stripe se já existe uma e fecha páginas de pagamento abertas.
- **Preço conferido:** se o valor no Stripe for diferente do que o app mostra, o pagamento não abre.
- **"Pro até" do painel é separado:** serve para dar dias extras. Vale o que terminar depois.
- **Sem as chaves**, "Assinar o Pro" vira um pedido (`POST /api/band/plan/request`): a equipe recebe um email e vê na Visão geral do painel, combina o pagamento e libera em "Pro até".

### 5.1 Configurar

1. Crie a conta em stripe.com (CNPJ ou CPF) e copie a **chave secreta de teste** (`sk_test_…`, em Desenvolvedores → Chaves de API) para `STRIPE_SECRET_KEY` no `.env.local`.
2. `npm run stripe:setup` cria o produto, os dois preços e o portal. Pode rodar de novo.
3. Para testar no computador, preencha `STRIPE_WEBHOOK_SECRET` com qualquer texto (a volta do pagamento já atualiza a assinatura) e rode `npm run dev:local`. Cartão de teste: `4242 4242 4242 4242`. Para receber os avisos também, use a CLI do Stripe: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.
4. **Produção:** ative a conta no Stripe e rode com a chave de produção: `npm run stripe:setup -- --webhook https://SEU-APP/api/stripe/webhook --confirm-live`. O segredo `whsec_…` aparece uma vez.
5. Na Vercel, em Production: `STRIPE_SECRET_KEY` (`sk_live_…`) e `STRIPE_WEBHOOK_SECRET`; depois, novo deploy.
6. No painel do Stripe, em Billing → assinaturas e emails: depois de esgotar as tentativas, **cancelar a assinatura**; ligar os emails de recibo e de pagamento recusado; em Marca, nome e logo.

**Pix: desligado (decisão de 2026-12-29).** O suporte do Stripe informa que contas brasileiras só recebem Pix avulso, sem Pix Automático. O lançamento é só com cartão. O código já aceita Pix recorrente: se o Stripe liberar na conta (Configurações → Formas de pagamento), coloque `STRIPE_PIX=true`. Não ligue antes, porque o texto do app passa a anunciar Pix.

**Por que Stripe:** comparado em 2026-12-29 com Asaas, AbacatePay, Mercado Pago, Efí e Woovi. É um pouco mais caro no cartão (cerca de R$ 2,26 numa mensalidade de R$ 39,90, contra R$ 1,68 no Asaas), mas tem página de pagamento e portal prontos. Reavaliar o Asaas se o Pix mensal ou a nota fiscal automática virarem necessários.

### 5.2 Tarefas da equipe no Stripe

- **Devolver nos primeiros 7 dias:** no cliente (link no painel `/admin`), cancele a assinatura **imediatamente** e devolva o pagamento. Só devolver não tira o Pro.
- **Desativar uma banda não cancela a cobrança:** cancele no Stripe. O painel avisa.
- **Mudar o preço:** `lib/plans.ts`, `scripts/stripe-catalog.mjs` e o site; depois `npm run stripe:setup`. Quem já assina fica no preço antigo.

## 6. Pendente

- Trocar de mensal para anual sem cancelar (com Pix, exige nova autorização no banco).
- Nota fiscal: o Stripe emite recibo, não NFS-e.
- Notificação na central e no celular quando o pagamento falha (hoje: aviso no Início e email do Stripe).
- Lembrete do fim do teste por email ou notificação (hoje, só no Início).
