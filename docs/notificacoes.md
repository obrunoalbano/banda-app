# Central de notificações e push

Avisos do que acontece nas bandas da pessoa, num só lugar: **sino no header** (não lidas + as mais
recentes), página **`/notificacoes`** (Todas × Não lidas, marcar como lida/não lida, marcar todas)
e **Web Push** no celular/computador (opcional, por aparelho).

## Quais notificações existem

Quem recebe: **integrantes** = todos com conta na banda que **veem** o módulo do aviso; **administradores** =
quem **edita** o módulo (administradores e perfis de acesso com "Editar"); "entrou na banda" só administradores
(`NOTIFICATION_MODULE` + `receivesNotification` em `lib/notifications.ts`, com teste — perfis em `docs/admin.md` §8.1).
Quem fez a ação **nunca** recebe o próprio aviso. Contas e bandas desativadas não recebem.

| Tipo | Quando | Para quem | Onde dispara |
| --- | --- | --- | --- |
| `LEAD_RECEIVED` — Novo contato | Pedido chega pelo token de ingestão ou pelo formulário público (o lead de teste da tela de Integrações não avisa) | administradores | `api/leads/ingest`, `api/public/v1/bands/[slug]/leads` |
| `REHEARSAL_CREATED` — Novo ensaio | Ensaio criado (além do email que já existia) | integrantes | `POST api/rehearsals` |
| `REHEARSAL_CHANGED` — Ensaio alterado | Mudou dia, horário, local ou recorrência, e ainda há ocorrência futura | integrantes | `PATCH api/rehearsals/[id]` |
| `REHEARSAL_DECLINED` — Não vai ao ensaio | Integrante muda a resposta para "Não vou" (repetir não avisa de novo) | administradores | `POST api/rehearsals/[id]/attendance` |
| `SHOW_CREATED` — Show marcado | Show de hoje em diante, não cancelado | integrantes | `POST api/shows` |
| `SHOW_CHANGED` — Show alterado | Mudou data, horário, casa (ou cidade do evento particular), ou foi reativado | integrantes | `PATCH api/shows/[id]` |
| `SHOW_CANCELLED` — Show cancelado | Marcado como cancelado | integrantes | `PATCH api/shows/[id]` |
| `MEMBER_JOINED` — Entrou na banda | Convite aceito ou entrada pelo link da banda (inclusive no cadastro) | administradores | `api/invites/*`, `api/register` |
| `TESTIMONIAL_RECEIVED` — Novo depoimento | Quem contratou enviou um depoimento pelo link do show | administradores e quem edita o Marketing | `POST api/reviews/[token]` |
| `SHOW_REMINDER` — Amanhã tem show | Cron diário | integrantes | `lib/notify-daily.ts` |
| `REHEARSAL_REMINDER` — Amanhã tem ensaio | Cron diário; quem ainda não respondeu recebe o texto pedindo resposta, quem disse "Não vou" não recebe | integrantes | `lib/notify-daily.ts` |
| `PAYMENT_OVERDUE` — Cachê atrasado | Cron diário: cachê aguardando pagamento cujo vencimento (ou data do show) passou nos últimos 7 dias; uma vez por vencimento | administradores | `lib/notify-daily.ts` |

Alteração de cachê, pagamento, repertório, descrição etc. **não** avisa (evita ruído).

## Código

- `lib/notifications.ts` (+ teste): catálogo (`NOTIFICATION_AUDIENCE`, assunto/tom do selo), textos
  de cada tipo, detecção de mudança (`showChangeKind`, `rehearsalScheduleChanged`), `safeInternalHref`,
  corpo do push. **Novo tipo** = valor no enum `NotificationType` (migration) + audiência/assunto + função de texto + teste.
- `lib/notify.ts`: `notifyBand(bandId, conteúdo, { excludeUserId, onlyUserIds, dedupeKey })` grava uma
  linha por destinatário (`createManyAndReturn`, `skipDuplicates`) e envia o push. Nunca lança.
  Chame **dentro de `after()`** na rota: não atrasa a resposta e falha não desfaz a ação.
- `lib/notify-daily.ts` + `app/api/cron/notificacoes`: lembretes do dia. Idempotente pelo `dedupeKey`
  (`@@unique([userId, dedupeKey])`), então rodar duas vezes no mesmo dia não repete.
- `lib/push.ts` (+ teste): envio com `web-push` (VAPID). Inscrição que responde 404/410 é apagada.
  Sem as chaves, o push fica desligado e a central continua funcionando.
- `lib/notification-query.ts`: o que a pessoa vê (`visibleNotificationsWhere`: só bandas que ela ainda
  integra e não desativadas), resumo do sino, cookie do aparelho.

## Modelo

- **Notification**: `userId` + `bandId` (cascade), `type`, `title`, `body`, `href` (caminho interno),
  `dedupeKey?`, `readAt?` (vazio = não lida). Índices por `userId` (a leitura é sempre "minhas notificações", de todas as bandas).
- **PushSubscription**: uma por navegador (`endpoint` único), `p256dh`/`auth`, `userAgent`, `lastSuccessAt`.

## Abrir uma notificação

Todo link (sino, página e toque no push) passa por `GET /notificacoes/<id>/abrir`. Essa rota marca como
lida, **troca a banda ativa** para a banda da notificação (a pessoa pode estar vendo outra) e redireciona
para `href`, que precisa ser um caminho interno (`safeInternalHref`, sem open redirect). Os links são
`<a>`, não `Link`: a navegação completa recarrega o header com o selo atualizado.

## Push

- Aparelho: card "Notificações neste aparelho" em `/notificacoes` (`PushToggle`). Ativar pede a permissão
  do navegador, inscreve no `PushManager` e grava em `POST /api/push/subscription`. Desativar: `DELETE`.
- **iPhone/iPad:** só no app instalado (iOS 16.4+). No Safari o card explica e mostra "Instalar app".
- O cookie httpOnly `banda_push` guarda o id da inscrição deste navegador. Com ele o servidor sabe se o
  aparelho está ativo para a conta, e o **Sair** apaga a inscrição (a conta que saiu para de receber ali).
- `public/sw.js`: evento `push` mostra a notificação e avisa as abas abertas (`banda:notification`),
  e o sino faz `router.refresh()`. `notificationclick` foca uma janela do app e navega até `/abrir`.
- O número de não lidas aparece no ícone do app instalado (App Badging API, onde existe).

## Configuração (produção)

| Variável | O quê |
| --- | --- |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | `npx web-push generate-vapid-keys`. Trocar as chaves invalida as inscrições existentes (cada pessoa precisa ativar de novo). |
| `VAPID_SUBJECT` | `mailto:` de contato do remetente (exigido pelos serviços de push). |
| `CRON_SECRET` | A Vercel envia `Authorization: Bearer <CRON_SECRET>` ao chamar o cron (`vercel.json`, todo dia às 12:00 UTC = 9h em Brasília). Sem ela a rota responde 503. |

Testar localmente: suba o app com as variáveis acima e chame
`curl -H "Authorization: Bearer $CRON_SECRET" localhost:3000/api/cron/notificacoes`.
O navegador embutido de alguns editores bloqueia notificações; use Chrome ou Edge em `localhost`.

## Próximos passos

- Preferências por tipo (desligar categorias, só central × central + push).
- Resumo por email de não lidas.
- Limpeza de notificações antigas (ex.: lidas há mais de 6 meses).
