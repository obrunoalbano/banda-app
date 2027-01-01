/**
 * Rate limit em memória (janela fixa por chave).
 *
 * Limitação: o estado é por instância. Em serverless (Vercel) cada instância tem o próprio
 * contador, então isso freia abuso casual/brute force simples, mas não é um limite global.
 * Para limite global, trocar a implementação por Redis/Upstash mantendo a mesma assinatura.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_KEYS = 10_000;

export type RateLimitResult = { ok: true } | { ok: false; retryAfterSeconds: number };

export function rateLimit(
  key: string,
  { limit, windowMs }: { limit: number; windowMs: number },
  now: number = Date.now(),
): RateLimitResult {
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    if (buckets.size >= MAX_KEYS) prune(now);
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true };
  }
  if (bucket.count >= limit) {
    return { ok: false, retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000) };
  }
  bucket.count += 1;
  return { ok: true };
}

function prune(now: number) {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  // Ainda cheio (ataque com muitas chaves): descarta tudo em vez de crescer sem limite.
  if (buckets.size >= MAX_KEYS) buckets.clear();
}

/** Só para testes. */
export function resetRateLimits() {
  buckets.clear();
}

export const RATE_LIMITS = {
  /** Tentativas de login por email+IP. */
  login: { limit: 10, windowMs: 15 * 60_000 },
  /** Pedidos de "esqueci minha senha" por IP. */
  forgotPasswordIp: { limit: 5, windowMs: 15 * 60_000 },
  /** Emails de redefinição por conta (evita encher a caixa de alguém). */
  forgotPasswordEmail: { limit: 3, windowMs: 60 * 60_000 },
  /** Tentativas de redefinir a senha com token, por IP. */
  resetPassword: { limit: 10, windowMs: 15 * 60_000 },
  /** Cadastros por IP. */
  register: { limit: 5, windowMs: 60 * 60_000 },
  /** Convites de integrante por banda (cada um pode enviar um email). */
  bandInvite: { limit: 30, windowMs: 60 * 60_000 },
  /** Busca de música no Spotify por banda (Repertórios). */
  spotifyLookup: { limit: 60, windowMs: 60_000 },
  /** Importação de playlist do Spotify por banda (até 2 páginas da Web API cada). */
  spotifyPlaylist: { limit: 10, windowMs: 60_000 },
  /** Ensaios criados por banda (cada um envia email a todos os integrantes). */
  rehearsalCreate: { limit: 20, windowMs: 60 * 60_000 },
  /** Envio de logo da banda (cada um grava até 1 MB). */
  bandLogo: { limit: 20, windowMs: 60 * 60_000 },
  /** Fotos do EPK por banda (cada uma é convertida e gravada no storage). */
  epkImage: { limit: 60, windowMs: 60 * 60_000 },
  /** Busca de vídeo do EPK pelo link, por banda. */
  epkVideo: { limit: 30, windowMs: 60_000 },
  /** Mensagens de abordagem geradas com IA por banda (a cota diária fica no banco — lib/ai-quota.ts). */
  outreachAi: { limit: 5, windowMs: 60_000 },
  /** Ativações de push (inscrição do aparelho) por conta. */
  pushSubscribe: { limit: 20, windowMs: 10 * 60_000 },
  /** Emails de confirmação por endereço (cadastro e reenvio do contratante). */
  contractorVerifyEmail: { limit: 4, windowMs: 60 * 60_000 },
  /** Páginas da busca e das bandas por contratante (anti-raspagem). */
  contractorSearch: { limit: 300, windowMs: 10 * 60_000 },
  /** Pedidos de contato por contratante (cada um vira contato e notificação em uma banda). */
  contactRequest: { limit: 20, windowMs: 60 * 60_000 },
  /** Pedidos do mesmo contratante para a mesma banda. */
  contactRequestBand: { limit: 5, windowMs: 24 * 60 * 60_000 },
  /** Envio da avaliação de um show pelo link, por IP. */
  showReview: { limit: 20, windowMs: 10 * 60_000 },
  /** Avaliações salvas por contratante (depoimento novo avisa a banda). */
  contractorReview: { limit: 30, windowMs: 60 * 60_000 },
  /** Casas cadastradas por contratante. */
  contractorVenue: { limit: 30, windowMs: 60 * 60_000 },
  /** Leads recebidos por token. */
  leadIngest: { limit: 60, windowMs: 60_000 },
  /** Envios do formulário público por IP + banda. */
  publicLeadIp: { limit: 10, windowMs: 10 * 60_000 },
  /** Envios do formulário público por banda (teto contra ataque distribuído). */
  publicLeadBand: { limit: 100, windowMs: 60 * 60_000 },
  /** Leads de teste disparados pela tela de Integrações. */
  testLead: { limit: 5, windowMs: 10 * 60_000 },
  /** Páginas do Explorar Palcos por banda (anti-raspagem da base curada). */
  explore: { limit: 300, windowMs: 10 * 60_000 },
  /** Inclusões no Fluxo de contatos por banda (palcos e contatos). */
  dealAdd: { limit: 60, windowMs: 60 * 60_000 },
  /** Leituras da API pública de agenda por IP (a CDN absorve a maior parte). */
  publicAgenda: { limit: 120, windowMs: 60_000 },
} as const;
