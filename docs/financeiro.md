# Financeiro (V1)

Módulo do menu **Financeiro**: controla o dinheiro de cada banda — cachês dos shows, despesas e receitas extras. Feito para ser simples: sem contas bancárias, sem conciliação.

## Telas

| Rota | O que mostra |
| --- | --- |
| `/financeiro` | **Caixa** (hoje, fora do filtro de período: em caixa, a repassar aos integrantes, disponível, saldo inicial). **Visão geral** do período (mês ou ano): Receitas, Recebido, A receber (com atrasado), Despesas (com a pagar), Resultado. Listas de **Atrasados** (qualquer período), **Próximos recebimentos** (30 dias) e **Despesas por categoria**. |
| `/financeiro/lancamentos` | Lista de lançamentos com filtro de período, tipo e situação (pendente/atrasado/pago). |
| `/financeiro/lancamentos/nova` | Novo lançamento. `?showId=…&tipo=DESPESA\|RECEITA` pré-preenche (botões "+ Despesa"/"+ Receita" no detalhe do show). |
| `/financeiro/lancamentos/[id]/editar` | Alterar ou remover. |
| `/financeiro/exportar?ano&mes` | Download CSV do período (cachês + lançamentos). `;` como separador, vírgula decimal, BOM UTF-8 (abre direto no Excel em pt-BR); despesas negativas; texto que começa com `= + - @` é prefixado com `'` (anti-fórmula). |
| `/shows/[id]` | Seção **Financeiro do show**: lançamentos ligados, cachê e resultado. Status "Atrasado" quando vencido. **Divisão do cachê** (formação): situação por integrante (Pago / Aguardando pagamento / Não fez o show), **Registrar repasse** e **Não fez o show** em cada um. |

## Regras (`lib/finance.ts`, com teste)

- **Receitas = cachês dos shows + lançamentos de receita.** O cachê fica em `Show.cacheCents` e **nunca** vira lançamento (sem duplicar). Show **cancelado** não entra em total nenhum.
- **Despesas = lançamentos de despesa.** Categorias por tipo em `lib/finance-categories.ts` (validado no schema Zod e no PATCH contra o estado final).
- **Período por competência:** o show entra pela data do show; o lançamento, pela data dele. `paidAt` registra quando foi pago/recebido (aparece no CSV; é a base do Caixa).
- **Vencimento do cachê:** `Show.paymentDueDate` ou, se vazio, a data do show. **Atrasado** = aguardando pagamento, com cachê > 0, vencimento antes de hoje (fuso `America/Sao_Paulo`, `todayDateOnly`).
- **Lançamento:** `paidAt` vazio = pendente; pendente com data antes de hoje = atrasado.
- **Marcar show como pago** sem informar data → `paidAt` = hoje; voltar para "aguardando" limpa a data (`resolveShowPaidAt` em `lib/shows.ts`). A migration `20261123120000_finance` preencheu `paidAt` = data do show para os que já estavam pagos.
- **Resultado do show** = cachê (0 se cancelado) + receitas ligadas − despesas ligadas.
- Apagar um show **mantém** os lançamentos (viram avulsos: `showId` → `null`).

## Caixa (`summarizeCash` em `lib/finance.ts`, consulta `fetchCash` em `lib/finance-query.ts`)

Regime de **caixa** (só o que já foi pago/recebido, pela data de pagamento), acumulado — não segue o filtro de período.

- **Em caixa** = saldo inicial + cachês recebidos + receitas pagas − despesas pagas − repasses aos integrantes pagos.
- **Saldo inicial** (`Band.cashOpeningCents`, pode ser negativo) e **data do saldo** (`Band.cashOpeningDate`): só pagamentos a partir dessa data entram (o que veio antes já está no saldo). Sem data = todos. `PATCH /api/band/cash` (Financeiro = Editar).
- Cachê recebido = show `PAGO`, não cancelado, `paidAt` na janela (sem `paidAt` → data do show). Pagamento com data futura não entra.
- **Repasse aos integrantes** = lançamento de despesa na categoria `INTEGRANTES` (`FinanceEntry.lineupMemberId` = quem recebeu). **Registrar repasse** em cada linha da Divisão do cachê do show abre **Copiar chave Pix** (chave cadastrada no integrante; telefone vai como `+55…`) e **Registrar pagamento** (`POST /api/shows/<id>/payouts` com `{ lineupMemberId }`): cria a despesa com o valor da divisão atual, paga hoje (se já existe um lançamento pendente do integrante no show, só marca como pago); pago = 409 — corrigir pelo lançamento. Integrante com lançamento `INTEGRANTES` pago no show = **Pago**; senão **Aguardando pagamento**. O valor registrado congela o histórico: mudar as porcentagens depois não muda o passado.
- **Não fez o show** (`PATCH /api/shows/<id>/split` com `{ lineupMemberId, included }`, Financeiro = Editar): o integrante sai da divisão daquele show (`Show.splitExcludedIds`) — valor 0, sem repasse pendente e sem botão de repasse. A **porcentagem** dele é redistribuída entre quem tocou com porcentagem, proporcional à parte de cada um (4 × 20%, um faltou → 3 × 26,67%; arredonda para baixo); o **valor fixo** dele fica para a banda (e a porcentagem também, se ninguém que tocou tem porcentagem). O repasse registrado usa o valor redistribuído (`cacheSplit` em `lib/lineup.ts`). Reversível ("Incluir de novo"); quem já tem lançamento de repasse no show não sai (409).
- **A repassar** = partes (formação atual) dos integrantes ainda sem repasse pago nos cachês recebidos na janela — por integrante; quem foi cadastrado depois do recebimento não conta (`pendingPayouts` em `lib/lineup.ts`). **Disponível para a banda** = em caixa − a repassar.
- Repasses também entram nas despesas do período (competência) e no resultado do show.

## Fora da V1 (próximos passos)

Sinal/pagamento parcial do cachê · repasse parcial (pagar parte da parte de um integrante) · QR Code / Pix copia e cola com valor · comissão de produtor automática (%) · recibo/PDF · extrato do caixa (movimentos por data) · recorrências · nota fiscal/Pix/conciliação.
