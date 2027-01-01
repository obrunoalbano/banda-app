import { z } from "zod";
import {
  AccessLevel,
  BandRole,
  BandType,
  CacheShareType,
  PixKeyType,
  DealStep,
  FinanceCategory,
  FinanceEntryType,
  VideoProvider,
  AttendanceStatus,
  RehearsalRecurrence,
  RehearsalSongStatus,
  ShowPaymentStatus,
  StageStatus,
  StageType,
  VenueSendStatus,
} from "@/app/generated/prisma/enums";
import { isCategoryAllowed } from "./finance-categories";
import { whatsappHref } from "@/lib/format";
import { MAX_CENTS } from "@/lib/money";
import { normalizePixKey } from "@/lib/pix";
import { slugError } from "@/lib/slug";
import { sortBandTypes } from "@/lib/band-type";
import { CONTRACTOR_LIMITS, EVENT_TYPES, VENUE_EVENT_TYPE } from "@/lib/contractor-requests";
import { MAX_STARS, REVIEW_LIMITS } from "@/lib/reviews";
import { EPK_LIMITS } from "@/lib/epk";
import { OUTREACH_LIMITS, OUTREACH_TONES } from "@/lib/outreach";
import { isValidVideoRef, safeVideoThumbnail } from "@/lib/video-link";
import { MAX_REPERTOIRE_SONGS } from "@/lib/repertoire";
import { parseSpotifyTrackId, safeSpotifyImage, spotifyTrackUrl } from "@/lib/spotify";
import { MAX_ALLOWED_ORIGINS, normalizeOrigin } from "@/lib/origins";

/*
 * Os schemas já NORMALIZAM a entrada (trim, email minúsculo, UF maiúscula, "" → null).
 * Route handlers gravam `parsed.data` direto, sem repetir normalização.
 */

/** Texto obrigatório (trim + não vazio). */
const requiredText = (message?: string) => z.string().trim().min(1, message);

/** Email normalizado (trim + minúsculo). */
const email = (message = "Email inválido") => z.string().trim().toLowerCase().pipe(z.email(message).max(320));

/**
 * Texto opcional: aceita omissão, null, string ou número (formulários externos).
 * String vazia vira `null`.
 */
const optionalText = (maxLen: number) =>
  z.preprocess(
    (v) => {
      if (v === undefined) return undefined;
      if (v === null) return null;
      const s = String(v).trim();
      return s === "" ? null : s;
    },
    z.union([z.string().max(maxLen), z.null()]).optional(),
  );

/** UF: 2 letras, normalizada para maiúscula. */
const uf = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2}$/, "UF inválida");

/** URL http(s) opcional (ex.: link de ingressos). "" → null. */
const optionalUrl = (maxLen: number) =>
  optionalText(maxLen).refine(
    (v) => v == null || /^https?:\/\/[^\s]+\.[^\s]+/i.test(v),
    "Informe um link completo, começando com https://",
  );

/** Valor monetário em centavos (inteiro, não negativo). */
const centsSchema = z.number().int().min(0).max(MAX_CENTS, "Valor muito alto");

/** Senha nova (cadastro, troca e redefinição). */
const password = z.string().min(8, "Senha deve ter pelo menos 8 caracteres").max(200);

/** Tipos da banda: pelo menos um (banda criada antes do campo existir continua sem, até salvar os dados). */
const bandTypes = z
  .array(z.enum(BandType))
  .min(1, "Marque pelo menos um tipo de banda")
  .max(10)
  .transform(sortBandTypes);

/** Cidade do IBGE escolhida junto com a UF. */
const cityName = requiredText("Cidade é obrigatória").pipe(z.string().max(120));

/** Onde a banda fica e se aparece na busca de contratantes (cadastro da banda). */
const bandPlace = {
  state: uf,
  city: cityName,
  contractorSearch: z.boolean().default(false),
  /** Telefone da banda; sem ele, vale o da conta. */
  bandPhone: optionalText(40),
};

/** Quem aparece na busca mostra o telefone: precisa ter um, com DDD. */
const searchNeedsPhone = {
  message: "Informe o WhatsApp da banda, com DDD, para aparecer na busca",
  path: ["bandPhone"],
};

/**
 * Cadastro público de USUÁRIO. Sem convite cria também a primeira banda (`bandName` obrigatório);
 * com convite (`inviteToken`) a pessoa entra na banda que convidou e o email é o do convite.
 */
export const registerSchema = z
  .object({
    name: requiredText("Seu nome é obrigatório").pipe(z.string().max(120)),
    phone: optionalText(40),
    email: email(),
    password,
    bandName: optionalText(120),
    /** Tipos da banda criada: obrigatório sem convite, ignorado com convite. */
    types: bandTypes.optional(),
    /** Como os tipos: obrigatórias só quando o cadastro cria uma banda. */
    state: uf.optional(),
    city: cityName.optional(),
    contractorSearch: z.boolean().default(false),
    bandPhone: optionalText(40),
    inviteToken: z.string().trim().min(1).max(200).optional(),
    /** Link de convite da banda (grupo): entra na banda em vez de criar uma. */
    bandLinkToken: z.string().trim().min(1).max(200).optional(),
  })
  .refine((d) => d.inviteToken || d.bandLinkToken || d.bandName, {
    message: "Nome da banda é obrigatório",
    path: ["bandName"],
  })
  .refine((d) => d.inviteToken || d.bandLinkToken || d.types, {
    message: "Marque pelo menos um tipo de banda",
    path: ["types"],
  })
  .refine((d) => d.inviteToken || d.bandLinkToken || (d.state && d.city), {
    message: "Informe o estado e a cidade da banda",
    path: ["city"],
  })
  .refine(
    (d) => d.inviteToken || d.bandLinkToken || !d.contractorSearch || whatsappHref(d.bandPhone ?? d.phone),
    searchNeedsPhone,
  );

/** Dados da conta (usuário). */
export const accountUpdateSchema = z.object({
  name: requiredText("Nome é obrigatório").pipe(z.string().max(120)).optional(),
  phone: optionalText(40),
  email: email().optional(),
});

/** Nova banda criada por um usuário logado (vira administrador dela). */
export const bandCreateSchema = z
  .object({
    name: requiredText("Nome da banda é obrigatório").pipe(z.string().max(120)),
    types: bandTypes,
    ...bandPlace,
  })
  .refine((d) => !d.contractorSearch || whatsappHref(d.bandPhone), searchNeedsPhone);

/** Perfil de acesso escolhido (id). `null` = sem perfil (Administrador ou Visualizador puro). */
const profileRef = z.string().trim().min(1).max(40).nullable();

/** Link de convite da banda: ativar/regenerar (`regenerate`), trocar o acesso ou desativar. */
export const bandInviteLinkSchema = z.object({
  enabled: z.boolean(),
  role: z.enum(BandRole).optional(),
  /** Com `role`: perfil de quem entrar pelo link (só com VIEWER). */
  profileId: profileRef.optional(),
  regenerate: z.boolean().optional(),
});

/** Escolher a banda ativa. */
export const activeBandSchema = z.object({ bandId: z.string().trim().min(1).max(64) });

export const bandUpdateSchema = z.object({
  name: requiredText().optional(),
  responsible: requiredText().optional(),
  phone: requiredText().optional(),
  types: bandTypes.optional(),
  state: uf.optional(),
  city: cityName.optional(),
  contractorSearch: z.boolean().optional(),
  contractorShowPhone: z.boolean().optional(),
});

/** Adicionar integrante (com conta: acesso imediato; sem conta: convite por link). */
export const bandMemberCreateSchema = z.object({
  name: requiredText("Nome é obrigatório").pipe(z.string().max(120)),
  email: email(),
  role: z.enum(BandRole),
  profileId: profileRef.optional(),
});

export const bandMemberUpdateSchema = z
  .object({
    name: requiredText().pipe(z.string().max(120)).optional(),
    role: z.enum(BandRole).optional(),
    /** Só junto com `role` (o acesso é trocado de uma vez: papel + perfil). */
    profileId: profileRef.optional(),
  })
  .refine((d) => d.name !== undefined || d.role !== undefined, "Nada para alterar")
  .refine((d) => d.profileId === undefined || d.role !== undefined, "Informe o acesso junto com o perfil");

/** Perfil de acesso: nome + nível por módulo (vazio/null = sem acesso ao módulo). */
const moduleLevel = z.enum(AccessLevel).nullable();
export const bandProfileSchema = z.object({
  name: requiredText("Dê um nome ao perfil").pipe(z.string().max(60)),
  administrativo: moduleLevel,
  financeiro: moduleLevel,
  marketing: moduleLevel,
  configuracoes: moduleLevel,
});

export const venueCreateSchema = z.object({
  name: requiredText(),
  responsible: requiredText(),
  phone: requiredText(),
  /** Opcional na UI; persistido como "" (coluna NOT NULL). */
  email: z.union([email(), z.literal("")]).optional(),
  city: requiredText(),
  state: uf,
  valorCacheCents: centsSchema.optional().nullable(),
  instagram: optionalText(200),
  sendStatus: z.enum(VenueSendStatus).optional(),
  /** Negociação ganha no Fluxo de contatos que originou a casa (só na criação). */
  dealId: z.string().trim().min(1).max(64).optional(),
});

export const venueUpdateSchema = venueCreateSchema.omit({ dealId: true }).partial();

/** Incluir no Fluxo de contatos: um contato OU um palco do Explorar Palcos. */
export const dealCreateSchema = z.union([
  z.strictObject({ leadId: z.string().trim().min(1).max(64) }),
  z.strictObject({ stageId: z.string().trim().min(1).max(64) }),
]);

/** Mover de etapa e/ou editar observações ("" apaga). */
export const dealUpdateSchema = z
  .object({ step: z.enum(DealStep).optional(), notes: optionalText(5000) })
  .refine((d) => d.step !== undefined || d.notes !== undefined, "Nada para alterar");

/** Data pura "YYYY-MM-DD" (a rota converte com `parseDateOnly`). */
const dateOnly = (message = "Data inválida") =>
  z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, message);

/** Data pura opcional: "" → null. */
const optionalDateOnly = (message?: string) =>
  z.preprocess((v) => (v === "" ? null : v), z.union([dateOnly(message), z.null()]).optional());

const showBaseSchema = z.object({
  venueId: optionalText(64),
  date: dateOnly(),
  time: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Horário inválido"),
  privateEventDetails: optionalText(500),
  /** Nome do evento (opcional). */
  eventName: optionalText(120),
  privateCity: optionalText(120),
  privateState: optionalText(2),
  /** Omitido na criação de show em casa → herda o cachê atual da casa. */
  cacheCents: centsSchema.optional().nullable(),
  paymentStatus: z.enum(ShowPaymentStatus).optional(),
  /** Vencimento do cachê; vazio = vence na data do show. */
  paymentDueDate: optionalDateOnly("Vencimento inválido"),
  /** Data do recebimento; só vale com status pago (vazio = hoje). */
  paidAt: optionalDateOnly("Data de pagamento inválida"),
  /** Omitido → padrão por tipo (casa = público, particular = oculto). */
  isPublic: z.boolean().optional(),
  ticketUrl: optionalUrl(500),
  /** true = cancelado (mantém na agenda como "Cancelado"); false = reativa. */
  cancelled: z.boolean().optional(),
  /** Repertório do show (setlist); vazio = sem repertório. */
  repertoireId: optionalText(64),
});

/** Regra: sem casa ⇒ cidade e UF do evento particular obrigatórias. */
export const showCreateSchema = showBaseSchema.superRefine((data, ctx) => {
  if (data.venueId) return;
  if (!data.privateCity) {
    ctx.addIssue({
      code: "custom",
      path: ["privateCity"],
      message: "Informe a cidade do evento particular.",
    });
  }
  if (!data.privateState || !/^[A-Z]{2}$/i.test(data.privateState)) {
    ctx.addIssue({
      code: "custom",
      path: ["privateState"],
      message: "Selecione o estado (UF) do evento particular.",
    });
  }
});

export const showUpdateSchema = showBaseSchema.partial();

/* ── Financeiro ─────────────────────────────────────────────────────── */

const financeEntryBaseSchema = z.object({
  type: z.enum(FinanceEntryType, "Escolha receita ou despesa"),
  category: z.enum(FinanceCategory, "Escolha a categoria"),
  description: requiredText("Descreva o lançamento").pipe(z.string().max(200, "Descrição muito longa")),
  amountCents: centsSchema.min(1, "Informe o valor"),
  date: dateOnly(),
  /** Vazio/null = pendente. */
  paidAt: optionalDateOnly("Data de pagamento inválida"),
  /** Show relacionado (opcional); a rota confere se é da banda. */
  showId: optionalText(64),
});

const categoryMatchesType = (d: { type?: FinanceEntryType; category?: FinanceCategory }) =>
  d.type === undefined || d.category === undefined || isCategoryAllowed(d.type, d.category);
const categoryIssue = { message: "Categoria não combina com o tipo do lançamento", path: ["category"] };

export const financeEntryCreateSchema = financeEntryBaseSchema.refine(categoryMatchesType, categoryIssue);

/** PATCH parcial: a rota revalida tipo × categoria contra o estado final. */
export const financeEntryUpdateSchema = financeEntryBaseSchema.partial().refine(categoryMatchesType, categoryIssue);

/** Configuração da agenda pública da banda (tela Integrações). */
export const publicAgendaSchema = z.object({
  enabled: z.boolean().optional(),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .superRefine((v, ctx) => {
      const message = slugError(v);
      if (message) ctx.addIssue({ code: "custom", message });
    })
    .optional(),
});

/** Aceita `phone` / `message` (legado) como alias opcionais de `whatsapp` / `eventDescription`. */
export function normalizeLeadIngestBody(input: unknown): unknown {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return input;
  }
  const o = { ...(input as Record<string, unknown>) };
  if (o.whatsapp == null && o.phone != null) {
    o.whatsapp = o.phone;
  }
  if (o.eventDescription == null && o.message != null) {
    o.eventDescription = o.message;
  }
  delete o.phone;
  delete o.message;
  return o;
}

const leadIngestObjectSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: email(),
  whatsapp: optionalText(80),
  eventDate: optionalText(120),
  city: optionalText(200),
  eventType: optionalText(200),
  eventDescription: optionalText(8000),
  source: optionalText(200),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
});

export const leadIngestSchema = leadIngestObjectSchema;

export const leadUpdateSchema = leadIngestObjectSchema.partial();

/**
 * Envio PÚBLICO do formulário de contato (página, widget ou formulário do site da banda).
 * Sem `metadata` (vetor de spam). `website` é o honeypot (deve vir vazio);
 * `formToken` vem dos formulários do próprio app (anti-robô).
 */
export const publicLeadSchema = leadIngestObjectSchema.omit({ metadata: true }).extend({
  website: z.string().max(500).optional(),
  formToken: z.string().max(300).optional(),
});

/** Configuração do formulário público (tela Integrações → Contatos). */
export const leadFormSettingsSchema = z.object({
  enabled: z.boolean().optional(),
  allowedOrigins: z
    .array(z.string().max(300))
    .max(MAX_ALLOWED_ORIGINS, `Cadastre no máximo ${MAX_ALLOWED_ORIGINS} domínios.`)
    .transform((list, ctx) => {
      const out: string[] = [];
      for (const raw of list) {
        if (!raw.trim()) continue;
        const origin = normalizeOrigin(raw);
        if (!origin) {
          ctx.addIssue({ code: "custom", message: `Domínio inválido: ${raw}` });
          return z.NEVER;
        }
        if (!out.includes(origin)) out.push(origin);
      }
      return out;
    })
    .optional(),
});

/* ── Senha ──────────────────────────────────────────────────────────── */

const newPassword = z.string().min(8, "A nova senha deve ter pelo menos 8 caracteres").max(200);

/** Troca de senha pelo próprio usuário (banda ou superadmin). */
export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1, "Informe a senha atual"), newPassword })
  .refine((d) => d.newPassword !== d.currentPassword, {
    message: "A nova senha deve ser diferente da atual",
    path: ["newPassword"],
  });

/** "Esqueci minha senha": pede o link por email. */
export const forgotPasswordSchema = z.object({
  email: email(),
});

/** Define a nova senha com o token recebido por email. */
export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1, "Link inválido").max(200, "Link inválido"),
  newPassword,
});

/* ── Painel superadmin ──────────────────────────────────────────────── */

/** Superadmin cria banda + administrador (conta existente pelo email, ou nova com senha provisória). */
export const adminCreateBandSchema = z.object({
  name: requiredText("Nome da banda é obrigatório"),
  types: bandTypes,
  // A busca de contratantes fica desligada: quem decide aparecer é a banda.
  state: uf,
  city: cityName,
  responsible: requiredText("Responsável é obrigatório"),
  phone: requiredText("Telefone é obrigatório"),
  email: email(),
});

/** Superadmin ativa/desativa banda ou conta de usuário. */
export const adminUpdateBandSchema = z.object({ disabled: z.boolean() });

/** Superadmin libera o Pro até uma data (`null` = tira) ou dispensa o pedido de assinatura. */
export const adminBandPlanSchema = z.union([
  z.object({ proUntil: dateOnly().nullable() }),
  z.object({ dismissRequest: z.literal(true) }),
]);

/** Banda pede para assinar o Pro. */
export const proRequestSchema = z.object({ cycle: z.enum(["MENSAL", "ANUAL"]) });

/** Fim do Pro: repertórios que continuam editáveis no Grátis. */
export const freePlanSchema = z.object({ repertoireIds: z.array(z.string().trim().min(1).max(40)).max(10) });

/** Superadmin cria outro superadmin. */
export const adminCreateAdminSchema = z.object({
  name: requiredText("Nome é obrigatório"),
  email: email(),
});

/** Estilos musicais: texto livre separado por vírgula → lista normalizada (minúsculas, sem repetição). */
const genresList = z.union([z.array(z.string()), z.string()]).transform((v) => {
  const list = (Array.isArray(v) ? v : v.split(","))
    .map((g) => g.trim().toLowerCase())
    .filter(Boolean)
    .map((g) => g.slice(0, 40));
  return [...new Set(list)].slice(0, 15);
});

/** Instagram: "@casa", "casa" ou URL → "@casa". */
const instagramHandle = optionalText(200).transform((v) => {
  // Ausente continua ausente (PATCH parcial não pode apagar o campo); vazio vira null.
  if (v === undefined) return undefined;
  if (!v) return null;
  const handle = v
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/^@/, "")
    .replace(/\/.*$/, "");
  return handle ? `@${handle}` : null;
});

const stageBaseSchema = z.object({
  name: requiredText("Nome do palco é obrigatório").pipe(z.string().max(200)),
  type: z.enum(StageType),
  city: requiredText("Cidade é obrigatória").pipe(z.string().max(120)),
  state: uf,
  neighborhood: optionalText(120),
  genres: genresList.optional(),
  instagram: instagramHandle,
  website: optionalText(300).refine(
    (v) => v == null || /^https?:\/\/[^\s]+\.[^\s]+/i.test(v),
    "Informe o site completo, começando com https://",
  ),
  publicPhone: optionalText(40),
  whatsapp: optionalText(40),
  imageUrl: optionalText(1000).refine(
    (v) => v == null || /^https:\/\/[^\s]+$/i.test(v),
    "Informe a URL completa da imagem, começando com https://",
  ),
  publicEmail: z
    .union([email(), z.literal("")])
    .optional()
    .transform((v) => (v === undefined ? undefined : v || null)),
  capacity: z.number().int().min(1).max(200_000).nullable().optional(),
  notes: optionalText(2000),
  sourceNote: optionalText(500),
});

export const stageCreateSchema = stageBaseSchema.extend({
  status: z.enum(StageStatus).optional(),
});

/** PATCH: campos parciais + ações de curadoria. */
export const stageUpdateSchema = stageBaseSchema.partial().extend({
  status: z.enum(StageStatus).optional(),
  /** true = marca como verificado agora (pela pessoa logada). */
  verify: z.boolean().optional(),
});

/* ── Repertórios e ensaios (docs/ensaios.md) ───────────────────────── */

export { MAX_REPERTOIRE_SONGS };

/** Música do repertório. Link do Spotify vira o link canônico + ID da faixa (`spotifyTrackId`). */
const repertoireSongSchema = z
  .object({
    /** Música que já existe (mantém o id: ordem e marcações dos ensaios dependem dele). */
    id: z.string().trim().min(1).max(40).optional(),
    title: requiredText("Informe o nome da música").pipe(z.string().max(200, "Nome da música muito longo")),
    artists: optionalText(300),
    spotifyUrl: optionalText(500),
    imageUrl: optionalText(500),
    durationMs: z
      .number()
      .int()
      .min(0)
      .max(24 * 60 * 60_000)
      .nullable()
      .optional(),
    notes: optionalText(300),
  })
  .transform((song, ctx) => {
    const trackId = song.spotifyUrl ? parseSpotifyTrackId(song.spotifyUrl) : null;
    if (song.spotifyUrl && !trackId) {
      ctx.addIssue({
        code: "custom",
        path: ["spotifyUrl"],
        message: "Link do Spotify inválido (use o link da música)",
      });
      return z.NEVER;
    }
    return {
      id: song.id,
      title: song.title,
      artists: song.artists ?? null,
      spotifyTrackId: trackId,
      spotifyUrl: trackId ? spotifyTrackUrl(trackId) : null,
      imageUrl: trackId ? safeSpotifyImage(song.imageUrl) : null,
      durationMs: song.durationMs ?? null,
      notes: song.notes ?? null,
    };
  });

/** Repertório completo: a ordem de `songs` é a ordem da lista (a rota grava `position`). */
export const repertoireSchema = z.object({
  name: requiredText("Informe o nome do repertório").pipe(z.string().max(120, "Nome muito longo")),
  description: optionalText(1000),
  songs: z.array(repertoireSongSchema).max(MAX_REPERTOIRE_SONGS, `No máximo ${MAX_REPERTOIRE_SONGS} músicas`),
});

export const repertoireUpdateSchema = repertoireSchema.partial();

/** Busca de música no Spotify pelo link. */
export const spotifyLookupSchema = z.object({ url: z.string().trim().min(1, "Cole o link da música").max(500) });

/** Importação de playlist pública do Spotify pelo link. */
export const spotifyPlaylistSchema = z.object({ url: z.string().trim().min(1, "Cole o link da playlist").max(500) });

const rehearsalBaseSchema = z.object({
  name: requiredText("Informe o nome do ensaio").pipe(z.string().max(120, "Nome muito longo")),
  description: optionalText(1000),
  location: requiredText("Informe o local do ensaio").pipe(z.string().max(200, "Local muito longo")),
  date: dateOnly(),
  time: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Horário inválido"),
  recurrence: z.enum(RehearsalRecurrence).default("NONE"),
  recurrenceUntil: optionalDateOnly("Data final inválida"),
  repertoireId: optionalText(64),
});

const untilAfterStart = (d: { date?: string; recurrenceUntil?: string | null; recurrence?: RehearsalRecurrence }) =>
  !d.recurrenceUntil || !d.date || d.recurrence === "NONE" || d.recurrenceUntil >= d.date;
const untilIssue = { message: "A data final precisa ser depois da data do ensaio", path: ["recurrenceUntil"] };

export const rehearsalCreateSchema = rehearsalBaseSchema.refine(untilAfterStart, untilIssue);

/** PATCH parcial: a rota revalida a data final contra o estado final. */
export const rehearsalUpdateSchema = rehearsalBaseSchema.partial();

/** Resposta de presença de um integrante para uma ocorrência do ensaio. */
export const rehearsalAttendanceSchema = z.object({
  occurrenceDate: dateOnly(),
  status: z.enum(AttendanceStatus, "Escolha se vai ou não"),
});

/** Ordem das músicas no ensaio/show (ids das músicas do repertório, todas, na nova ordem). */
export const rehearsalSongOrderSchema = z.object({
  songIds: z.array(z.string().min(1).max(40)).max(MAX_REPERTOIRE_SONGS),
});

/** Marca uma música como ensaiada/que faltou numa data do ensaio (`null` = tira a marcação). */
export const rehearsalSongCheckSchema = z.object({
  songId: z.string().min(1).max(40),
  occurrenceDate: dateOnly(),
  status: z.enum(RehearsalSongStatus).nullable(),
});

// ── Central de notificações / Web Push ────────────────────────────────

export const notificationReadSchema = z.object({ read: z.boolean() });

/** Endpoint de push: só https (serviços de push dos navegadores). */
const pushEndpoint = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => /^https:\/\/[^\s/]+\//.test(v), "Endpoint inválido");

/** `PushSubscription.toJSON()` do navegador. */
export const pushSubscriptionSchema = z.object({
  endpoint: pushEndpoint,
  keys: z.object({
    p256dh: z.string().trim().min(1).max(200),
    auth: z.string().trim().min(1).max(100),
  }),
});

export const pushUnsubscribeSchema = z.object({ endpoint: pushEndpoint });

/**
 * Integrante da formação (Dados da banda). A parte do cachê é normalizada pelo tipo: só o campo do
 * tipo escolhido fica preenchido (o outro vira `null`); sem tipo = sem parte definida.
 * `cacheShareType` ausente (undefined) = não mexer na parte do cachê (quem não edita o Financeiro).
 */
export const lineupMemberSchema = z
  .object({
    name: requiredText("Informe o nome").pipe(z.string().max(120)),
    instrument: optionalText(80),
    memberId: z.string().trim().min(1).max(40).nullable().optional(),
    cacheShareType: z.enum(CacheShareType).nullable().optional(),
    cachePercentBps: z.number().int().min(1, "Porcentagem inválida").max(10_000, "Máximo 100%").nullable().optional(),
    cacheFixedCents: z
      .number()
      .int()
      .min(1, "Informe o valor")
      .max(MAX_CENTS, "Valor muito alto")
      .nullable()
      .optional(),
    /** Chave Pix: tipo vazio = sem chave; ausente (undefined) = não mexer (quem não edita o Financeiro). */
    pixKeyType: z.enum(PixKeyType).nullable().optional(),
    pixKey: z.string().max(200).nullable().optional(),
  })
  .superRefine((d, ctx) => {
    if (d.cacheShareType === "PERCENT" && !d.cachePercentBps) {
      ctx.addIssue({ code: "custom", path: ["cachePercentBps"], message: "Informe a porcentagem do cachê" });
    }
    if (d.cacheShareType === "FIXED" && !d.cacheFixedCents) {
      ctx.addIssue({ code: "custom", path: ["cacheFixedCents"], message: "Informe o valor por show" });
    }
    if (d.pixKeyType) {
      const key = normalizePixKey(d.pixKeyType, d.pixKey ?? "");
      if (!key.ok) ctx.addIssue({ code: "custom", path: ["pixKey"], message: key.error });
    }
  })
  .transform(({ cacheShareType, cachePercentBps, cacheFixedCents, pixKeyType, pixKey, ...rest }) => ({
    ...rest,
    pix:
      pixKeyType === undefined
        ? undefined
        : pixKeyType === null
          ? { pixKeyType: null, pixKey: null }
          : { pixKeyType, pixKey: (normalizePixKey(pixKeyType, pixKey ?? "") as { value: string }).value },
    instrument: rest.instrument ?? null,
    memberId: rest.memberId ?? null,
    share:
      cacheShareType === undefined
        ? undefined
        : {
            cacheShareType,
            cachePercentBps: cacheShareType === "PERCENT" ? (cachePercentBps ?? null) : null,
            cacheFixedCents: cacheShareType === "FIXED" ? (cacheFixedCents ?? null) : null,
          },
  }));

/** Saldo inicial do caixa (Financeiro): valor (pode ser negativo) e data opcional ("" → null). */
export const bandCashSchema = z.object({
  openingCents: z.number().int().min(-MAX_CENTS, "Valor muito alto").max(MAX_CENTS, "Valor muito alto"),
  openingDate: optionalDateOnly("Data inválida"),
});

/** Link de vídeo colado no EPK (YouTube ou Vimeo). */
export const epkVideoLookupSchema = z.object({ url: z.string().trim().min(1, "Cole o link do vídeo").max(500) });

const epkVideoSchema = z
  .object({
    provider: z.enum(VideoProvider),
    videoId: z.string().max(20),
    videoHash: z.string().max(20).nullable().default(null),
    title: requiredText("Informe o título do vídeo").pipe(z.string().max(160)),
    thumbnailUrl: z.string().nullable().default(null).transform(safeVideoThumbnail),
    vertical: z.boolean().default(false),
  })
  .refine(isValidVideoRef, "Vídeo inválido");

/**
 * EPK: a tela salva uma seção por vez, então tudo é opcional (ausente = não mexer). Vídeos e
 * depoimentos chegam como a lista inteira, na ordem de exibição; fotos só mudam de ordem aqui
 * (envio e remoção têm rota própria).
 */
export const epkUpdateSchema = z.object({
  enabled: z.boolean().optional(),
  tagline: optionalText(EPK_LIMITS.tagline),
  showBandType: z.boolean().optional(),
  showRating: z.boolean().optional(),
  coverFocus: z.number().int().min(0).max(100).optional(),
  release: optionalText(EPK_LIMITS.release),
  photoOrder: z.array(z.string().min(1).max(40)).max(EPK_LIMITS.photos).optional(),
  videos: z.array(epkVideoSchema).max(EPK_LIMITS.videos).optional(),
  testimonials: z
    .array(
      z.object({
        quote: requiredText("Escreva o depoimento").pipe(z.string().max(EPK_LIMITS.quote)),
        author: requiredText("Informe quem deu o depoimento").pipe(z.string().max(120)),
        role: optionalText(160).transform((v) => v ?? null),
      }),
    )
    .max(EPK_LIMITS.testimonials)
    .optional(),
});

/** Mensagem de abordagem (criar e alterar enviam os dois campos). */
export const outreachSchema = z.object({
  name: requiredText("Dê um nome para a abordagem").pipe(z.string().max(OUTREACH_LIMITS.name)),
  body: requiredText("Escreva a mensagem").pipe(z.string().max(OUTREACH_LIMITS.body)),
});

export const outreachGenerateSchema = z.object({
  tone: z.enum(OUTREACH_TONES),
  brief: optionalText(OUTREACH_LIMITS.brief).transform((v) => v ?? null),
});

/* ── Contratantes (docs/contratantes.md) ────────────────────────────── */

const contractorName = requiredText("Nome é obrigatório").pipe(z.string().max(120));
const contractorPhone = z
  .string()
  .trim()
  .max(40)
  .refine((v) => v.replace(/\D/g, "").length >= 10, "Informe o telefone com DDD");

/** Cadastro do contratante. A conta só entra depois de confirmar o email. */
export const contractorRegisterSchema = z.object({
  name: contractorName,
  email: email(),
  phone: contractorPhone,
  state: uf,
  city: cityName,
  password,
  acceptTerms: z.literal(true, "Aceite os termos de uso para criar a conta"),
});

/** Minha conta. O email não muda por aqui: ele foi confirmado e é por ele que a banda responde. */
export const contractorAccountSchema = z.object({
  name: contractorName.optional(),
  phone: contractorPhone.optional(),
  state: uf.optional(),
  city: cityName.optional(),
  /** "Agora não" no aviso das casas. */
  hideVenuesNotice: z.literal(true).optional(),
});

const venueCapacity = z
  .number()
  .int()
  .min(1, "Capacidade inválida")
  .max(1_000_000, "Capacidade inválida")
  .nullable()
  .optional();

export const contractorVenueSchema = z.object({
  name: requiredText("Nome da casa é obrigatório").pipe(z.string().max(120)),
  state: uf,
  city: cityName,
  capacity: venueCapacity,
});

const time = z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Horário inválido");

/**
 * Pedir contato a uma banda. Nome, email e WhatsApp vêm da conta, nunca do formulário.
 * Com o tipo "Casa de show", os dados da casa vêm juntos.
 */
export const contactRequestSchema = z
  .object({
    band: z.string().trim().min(1).max(80),
    eventDate: dateOnly(),
    state: uf,
    city: cityName,
    eventType: z.enum(EVENT_TYPES, { error: "Escolha o tipo de evento" }),
    message: optionalText(CONTRACTOR_LIMITS.message).transform((v) => v ?? null),
    venue: z
      .object({
        /** Casa cadastrada em "Minhas casas" de onde os dados vieram (fluxo hoje escondido). */
        id: z.string().trim().min(1).max(40).nullable().optional(),
        name: requiredText("Informe o nome da casa").pipe(z.string().max(120)),
        address: optionalText(200).transform((v) => v ?? null),
        capacity: venueCapacity,
        instagram: instagramHandle,
      })
      .optional(),
  })
  .refine((d) => d.eventType !== VENUE_EVENT_TYPE || d.venue, { message: "Informe os dados da casa", path: ["venue"] })
  // Outro tipo de evento não tem casa, mesmo que o formulário tenha mandado.
  .transform((d) => (d.eventType === VENUE_EVENT_TYPE ? d : { ...d, venue: undefined }));

/** Tirar pedidos da lista ou desfazer. */
export const contactRequestsRemoveSchema = z.object({
  ids: z.array(z.string().trim().min(1).max(40)).min(1).max(200),
  removed: z.boolean(),
});

/** Avaliação de uma banda contratada: nota (0 é nota; vazio = sem nota) e depoimento, os dois opcionais. */
export const bandReviewSchema = z.object({
  bandId: z.string().trim().min(1).max(40),
  stars: z.number().int().min(0).max(MAX_STARS).nullable(),
  quote: optionalText(REVIEW_LIMITS.quote).transform((v) => v ?? null),
  role: optionalText(REVIEW_LIMITS.role).transform((v) => v ?? null),
});

/** Avaliação enviada pelo link do show: nota obrigatória; depoimento opcional, com o nome de quem escreveu. */
export const showReviewSchema = z
  .object({
    stars: z.number({ error: "Escolha uma nota de 0 a 5" }).int().min(0).max(MAX_STARS),
    quote: optionalText(REVIEW_LIMITS.quote).transform((v) => v ?? null),
    author: optionalText(REVIEW_LIMITS.author).transform((v) => v ?? null),
    role: optionalText(REVIEW_LIMITS.role).transform((v) => v ?? null),
  })
  .refine((d) => !d.quote || d.author, { message: "Informe seu nome para enviar o depoimento", path: ["author"] });

/** Resposta da banda a um depoimento. `sentAt` = versão do texto que a pessoa leu. */
export const testimonialShowSchema = z.object({
  show: z.boolean(),
  sentAt: z.iso.datetime(),
});

/** O que ficou combinado com a banda contratada. */
export const hireSchema = z
  .object({
    date: dateOnly(),
    startTime: time,
    endTime: z.preprocess((v) => (v === "" ? null : v), time.nullable().optional()),
    place: requiredText("Informe o local").pipe(z.string().max(200)),
    valueCents: centsSchema.nullable().optional(),
  })
  .refine((d) => d.endTime !== d.startTime, {
    message: "O fim precisa ser diferente do início",
    path: ["endTime"],
  });
