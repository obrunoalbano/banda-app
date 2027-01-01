# EPK profissional

Página pública de apresentação da banda (press kit) para contratantes, montada a partir do que a banda preenche. **Layout único para todas as bandas**, aprovado em mockup (dez/2026): cores neutras, foto de capa ao fundo com o nome e a frase por cima.

| | |
| --- | --- |
| Cadastro | `/epk` (Marketing → EPK profissional). Editar exige Marketing = Editar; quem só visualiza vê a situação, o link e a prévia |
| Prévia | `/epk/previa` (com sessão, publicada ou não; fora do layout com menu) |
| Página pública | `/b/<slug>/epk` (opt-in). O slug é o mesmo da agenda; `/b/<slug>` continua sendo a agenda |

## Seções

| Seção | Dados | Limite |
| --- | --- | --- |
| Capa | foto, frase, tipo da banda (opcional), parte da foto que aparece no celular (`coverFocus`) | frase 140 |
| Release | texto puro; quebra de linha = parágrafo; o primeiro aparece maior | 4.000 |
| Vídeos | YouTube ou Vimeo pelo link; título e formato (horizontal/vertical) editáveis | 6 |
| Fotos | ordem escolhida pela banda | 12 |
| Depoimentos | texto, nome, quem é | 8 |
| Depoimentos de contratantes | enviados pelo link que a banda manda depois do show; todos ficam na mesma seção do cadastro, cada um com "Mostrar no EPK"; na página vêm depois dos dela | 8 |

- Seção vazia não aparece. **Publicar exige foto de capa e release** (`epkPublishBlock`); enquanto publicado, nenhum dos dois pode ser removido.
- **Tipo da banda** (`showBandType`, desligado por padrão): mostra na capa, abaixo da frase, os tipos marcados em Dados da banda (`Band.types`), ex.: "Banda instrumental e autoral". Vale nos dois planos. Sem tipo informado, nada aparece.
- **Avaliação geral** (`showRating`, desligado por padrão): mostra na capa a média de 0 a 5 das avaliações enviadas pelo link de cada show, nos dois planos; ninguém avaliou = não aparece. A banda acompanha a média no Início, não no cadastro do EPK. Os depoimentos de contratantes seguem o plano como os da banda (só no Pro; no Grátis a banda lê, mas não aparecem na página). Regras em `docs/contratantes.md` §4.
- Não publicado, slug inexistente ou banda desativada → mesmo 404.
- Cada seção tem o próprio Salvar (`PATCH /api/epk` só com os campos dela). Fotos valem na hora.

## Código

- Regras puras, com teste: `lib/epk.ts` (limites, publicação, linhas de fotos, blocos de vídeos) e `lib/video-link.ts` (link → ID, player, capa).
- `lib/epk-query.ts`: `getBandEpk` (cadastro e prévia) e `getPublicEpk` (só publicado).
- `components/epk/EpkPage.tsx` + `EpkPage.module.css`: a página. Cores fixas no CSS, de propósito: ela é igual nos temas claro e escuro. Os tamanhos usam `@container` (quebra em 760px).
- Rotas (todas `"marketing"`): `PATCH /api/epk`, `POST|DELETE /api/epk/cover`, `POST /api/epk/photos`, `DELETE /api/epk/photos/[id]`, `POST /api/epk/video` (busca título e capa, não grava).

## Vídeos

A URL colada nunca é buscada nem incorporada: extraímos o ID e montamos as URLs. Título e capa vêm do oEmbed oficial. Vídeo privado ou que não permite incorporação é recusado ao adicionar. Na página, o player só carrega no clique (`youtube-nocookie.com` / `player.vimeo.com` com `dnt=1`).

**Formato:** `EpkVideo.vertical` é detectado ao adicionar, pelas medidas do oEmbed. No YouTube a consulta usa sempre o endereço de Shorts: pelo endereço comum, um Short é informado como horizontal. Vídeo em pé longo demais para ser Short não é detectado: a banda corrige no campo **Formato**. Na página, os verticais (9:16) ficam num bloco próprio; o formato do primeiro vídeo da lista vem antes (`videoBlocks`).

## Imagens

1. O navegador reduz a foto (JPEG, até 4 MB: a Vercel recusa corpos acima de 4,5 MB).
2. O servidor (`lib/epk-image.ts`, `sharp`) confere, corrige a orientação, descarta metadados (GPS) e gera dois WebP: `small` (celular) e `large` (computador).
3. `lib/media-storage.ts` grava no Supabase Storage, bucket público `media` (o mesmo das miniaturas de palco, que só aceita WebP), em `epk/<bandId>/<tipo>-<aleatório>-<tamanho>.webp`. Trocar a foto muda a URL.

**Produção** precisa de `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` na Vercel (sem elas o envio responde 503) e do bucket `media` (criado por `npm run stages:images`). **Local** (`npm run dev:local`): grava em `.local-media/`, nunca no Supabase.

## Pendente

- Botão "Pedir orçamento" (formulário público já existe) e próximos shows na página: decisão do produto em aberto.
- Formatos do show, links, contato, rider e PDF (`docs/modulos-marketing.md` §3).
- Banda excluída: os registros somem em cascata, mas os arquivos ficam no storage.
