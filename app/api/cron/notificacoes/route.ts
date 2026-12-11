import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api";
import { runDailyNotifications } from "@/lib/notify-daily";
import { todayDateOnly } from "@/lib/shows";

/**
 * Lembretes diários da central de notificações (show/ensaio amanhã, cachê vencido).
 * Chamado pelo Cron da Vercel (vercel.json) com `Authorization: Bearer <CRON_SECRET>`.
 * Liberado no proxy (sem sessão): a proteção é o segredo. Idempotente (dedupeKey).
 */
export const maxDuration = 60;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  if (!process.env.CRON_SECRET) return jsonError(503, "CRON_SECRET não configurado.");
  if (!authorized(request)) return jsonError(401, "Não autorizado");
  const result = await runDailyNotifications(todayDateOnly());
  return NextResponse.json(result);
}
