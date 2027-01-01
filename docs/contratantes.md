# Contratantes (`/contratante`)

Acesso separado para quem contrata: uma pessoa com um evento ou quem cuida de várias casas de show. Busca as bandas por estado e cidade e pede contato pelo formulário. Gratuito. Vale igual para bandas do Grátis e do Pro.

## 1. Conta (`Contractor`)

- Separada de `User` e `AdminUser`: papel `contractor` na sessão, provider próprio (`contractor` em `auth.ts`), login em `/contratante/entrar`. O mesmo email pode ter conta de banda e de contratante.
- Cadastro (`/contratante/cadastro`): nome, email, telefone, estado, cidade, senha e aceite dos termos (`termsAcceptedAt`). **Só entra depois de confirmar o email** (`/contratante/confirmar?token=`, 24 h, uso único, só o hash no banco — `lib/contractor-verify.ts`). O link pede um clique: abrir a página não gasta o token.
- Senha: esqueci/redefinir em `/contratante/esqueci-senha|redefinir-senha`, com o mesmo código das bandas (`lib/password-reset-routes.ts`). Trocar a senha encerra as sessões (`sessionStamp`).
- O email não muda em Minha conta. Uma conta = uma pessoa (sem acesso compartilhado).
- Painel da equipe: `/admin/usuarios/contratantes` (lista, detalhe, desativar/reativar). O painel mostra a conta e a quantidade de pedidos, nunca o conteúdo deles nem o que foi combinado.

## 2. O que o contratante vê de uma banda (privacidade)

| | |
| --- | --- |
| Sempre | nome, logo, tipo, cidade e **telefone** (na página da banda, só como texto: o contato é pelo formulário) |
| Se a banda publicou | EPK (`getPublicEpk`) e agenda (`getPublicAgenda` → `toPublicShow`) |
| **Nunca** | cachê, financeiro, Pix, casas, contatos, ensaios, integrantes |

- Saída pela lista fechada de `toBandCard` (`lib/contractor-search.ts`) e pelos `select` de `lib/contractor-query.ts`. Campo novo de `Band` não aparece sozinho.
- Só entra na busca a banda com `contractorSearch`, estado, cidade, telefone e não desativada (`visibleBandWhere`). Fora disso, 404 igual ao de banda inexistente.
- **Banda nova** entra por padrão: o cadastro traz "Aparecer na busca de contratantes" já marcado e pede o WhatsApp da banda (com DDD; `bandPhone`, vem com o telefone da conta). Dados da banda também recusa aparecer na busca sem telefone. **Banda antiga** fica fora até informar a cidade e marcar a opção em Dados da banda (a migration grava `false`).

## 3. Busca (`/contratante/buscar`)

Abre no estado e cidade do cadastro. **Exige login:** o telefone das bandas não fica aberto na internet. Filtros na URL: `uf`, `cidade`, `tipo`, `q`; `uf=` vazio = todos os estados (`parseSearchFilters`).

### Pedir contato (formulário na página da banda)

`ContactRequestForm`: os campos do formulário público da banda (`PublicLeadForm`; tipos em comum em `lib/event-types.ts`), sem pedir o que já está no cadastro: nome, email e WhatsApp são lidos da conta pela API. A cidade vem do cadastro e só vira campo em "É em outra cidade". A pessoa informa data, tipo e, se quiser, mensagem. Quem já pediu para uma data que ainda não passou encontra o formulário preenchido com o último pedido.

- Tipo **"Casa de show"** (`VENUE_EVENT_TYPE`) abre "Dados da casa": nome (obrigatório), endereço, capacidade e Instagram. Nos outros tipos a API ignora esses dados.
- Enviar (`POST /api/contractor/requests`) cria um `Lead` da banda (`fromContractor`, origem "Busca de contratantes"), avisa a banda (`LEAD_RECEIVED`) e guarda o pedido na conta (`ContactRequest`). Repetir a mesma banda, data e casa → 409.
- **Meus pedidos continua escondido** (§6): depois de enviar, o contratante só vê a confirmação.
- Na banda, o contato de contratante mostra os dados da casa, tem só "Adicionar ao fluxo" (Pro) e não pode ser alterado (a API recusa). Nome, Instagram, cidade e UF da casa pré-preenchem a casa criada pelo Fluxo.

## 4. Avaliação do show (`BandReview`)

Quem contratou avalia pelo link que **a própria banda envia** depois do show. Não precisa de conta.

- **Link:** `/avaliar/<id do show>.<assinatura>` (`lib/show-review-link.ts`, HMAC com `AUTH_SECRET`). Nada é gravado: o link de um show é sempre o mesmo. Aparece no detalhe do show, para quem edita o Administrativo, com "Enviar no WhatsApp" e "Copiar link".
- **Quando abre:** a partir do horário do show (`showHasStarted`, fuso de São Paulo). Show cancelado não tem link. A página e a API conferem de novo.
- **O que se envia** (`POST /api/reviews/[token]`, limite por IP): nota de 0 a 5 obrigatória (0 é nota) e depoimento opcional, que exige o nome. **Uma avaliação por show** (`showId` único), sem alterar depois. Sem depoimento, o nome não é guardado. A página mostra banda, data e casa ou cidade do show, nunca cachê, nome interno do evento ou detalhes.
- **Nota:** vale na hora, sem aceite da banda. A média ("Avaliação geral") aparece no **Início** da banda. Fora do app, só se ela marcar "Mostrar a avaliação geral" no EPK (`BandEpk.showRating`, desligado por padrão): aí entra na capa do EPK e, com ele publicado, na página da banda no acesso do contratante. O show mostra só "Recebida", sem a nota.
- **Depoimento:** avisa a banda (`TESTIMONIAL_RECEIVED`), e **todos** ficam na seção Depoimentos de `/epk`, com a opção "Mostrar no EPK" (`PATCH /api/epk/reviews/[id]`, só no Pro; confere `testimonialSentAt`: a escolha vale para o texto lido). Começa desligada e pode mudar quando quiser; no máximo 8 à mostra (`REVIEW_LIMITS.shown`). A banda não altera nem apaga o texto. No banco: `ACCEPTED` = aparece; `PENDING` (ainda não escolheu) e `REFUSED` = não aparece.
- Apagar ou cancelar o show **não apaga a avaliação** (`SetNull`): senão bastaria apagar o show para sumir com uma nota ruim.
- Quais contam: `validReviewWhere` (`lib/review-query.ts`).
- **Limite conhecido:** quem tem o link é a banda. Ela pode avaliar a si mesma ou enviar o link só para quem gostou.

## 5. Regras ao mexer

- Página: `requireContractor()`; API: `withContractor`. Toda query filtra por `contractorId`.
- Rotas em `lib/access.ts` (com teste): contratante não entra no app da banda nem no painel, e vice-versa.
- Limites de envio em `lib/rate-limit.ts` e quantidades em `CONTRACTOR_LIMITS`.
- Local: `npm run db:local:seed` cria bandas de exemplo e as contas `contratante@local.test` (sem casas) e `casas@local.test` (três casas), senha `senha-contratante-123`. O link de confirmação sai no terminal do servidor.

## 6. Escondido: acompanhamento dos pedidos (`CONTRACTOR_REQUESTS`)

Meus pedidos, agenda, bandas contratadas e minhas casas. O envio do pedido (§3) não depende daqui. Construído e testado, mas **desligado** em `lib/features.ts` até o fluxo ficar definido (decisão de 01/01/2027). Desligado, `lib/access.ts` manda as páginas para a busca e responde 404 nas APIs; menu, avisos de casas e filtros da busca também somem. Os dados ficam no banco. Ao ligar: trocar para `true`, rever os textos desta página, de `docs/legal/` e de Dados da banda (com o fluxo ligado, o telefone volta a depender de `contractorShowPhone`), e decidir como ele convive com o link de avaliação.

### Pedidos (`ContactRequest`)

- Meus pedidos agrupa por data, evento e lugar (`groupRequests`). Remover só tira da lista do contratante (`removedAt`, com "Desfazer"): a banda fica com o contato e não é avisada.
- Marcar como contratado grava o combinado (data, horário, local, valor) e põe o show na Agenda. **É só do contratante:** não cria show na banda nem a avisa (ela só fica sabendo se receber uma avaliação). "Tirar da agenda" devolve o pedido para em aberto.

### Bandas contratadas

- `/contratante/contratadas` lista as bandas com pelo menos um pedido contratado (`hiredAt`), passado ou futuro (`listHiredBands`, `groupHiredBands`). Enquanto estiver nela, a banda **sai da busca dessa conta** (`notHiredBy`); a busca diz quantas ficaram de fora e leva até a lista. Tirar da agenda todos os shows com a banda a devolve para a busca. A página da banda continua aberta ("Pedir outra data").
- Uma avaliação por contratante e banda, com nota e depoimento opcionais: `PATCH /api/contractor/reviews` (os dois vazios = apaga). **Só depois do show:** a partir do dia seguinte ao primeiro show contratado com a banda (`playedRequestWhere`, `reviewOpensOn`); antes, a lista mostra a data em que abre. A data do show não pode ser anterior ao dia do pedido (`hire`), para ninguém liberar a avaliação com data antiga.
- **Nota:** 0 a 5, inteira (0 é nota; vazio = sem nota). Vale na hora, sem aceite da banda, e não mostra quem deu. A média aparece como em §4.
- **Depoimento:** a banda é avisada (`TESTIMONIAL_RECEIVED`, no máximo um por dia de cada contratante) e escolhe se mostra, como em §4. Mudar o texto tira do EPK até a banda escolher de novo; mudar só a nota, não.
- Só contam avaliações de conta ativa que tenha na agenda um show já feito com a banda (`validReviewWhere`). Tirar esse show da agenda ou passá-lo para uma data futura esconde, sem apagar.
- **Limite conhecido:** "contratado" é marcado só pelo contratante. A banda não confirma, então alguém de má-fé ainda pode dar nota sem ter contratado, se esperar a data passar.

### Minhas casas (`ContractorVenue`)

Opcional. O item aparece no menu depois da primeira casa e fica sempre no menu da conta. "Agora não" na busca esconde o convite (`venuesNoticeHiddenAt`). Remover uma casa mantém os pedidos, que guardam o nome dela.

## 7. Pendente

- **Termos de uso e política de privacidade:** páginas `/termos` e `/privacidade`, lidas de `docs/legal/` e ligadas no cadastro. Ainda são rascunho: preencher os campos entre colchetes e passar por revisão jurídica antes de divulgar.
- Aviso por email ao contratante, denúncia/bloqueio de contratante pela banda, acesso compartilhado, busca por distância.
