import "server-only";
import { sendEmailResult } from "@/lib/email";
import { emailLinkBaseUrl } from "@/lib/password-reset";
import { prisma } from "@/lib/prisma";
import { teamEmail, type TeamEvent } from "@/lib/team-email";

/**
 * Avisa por email todas as contas ativas do painel. Use dentro de `after()`: nunca lança erro, e uma
 * falha de envio não desfaz a ação (a pendência continua na Visão geral do painel).
 */
export async function notifyTeam(bandId: string, event: TeamEvent): Promise<void> {
  try {
    // Só fora de produção cai no endereço local (em produção vale a variável de ambiente).
    const base = emailLinkBaseUrl("http://localhost:3000");
    if (!base) return console.error("[equipe] endereço do app ausente — email não enviado.");
    const [band, admins] = await Promise.all([
      prisma.band.findUnique({ where: { id: bandId }, select: { name: true } }),
      prisma.adminUser.findMany({ where: { disabledAt: null }, select: { email: true } }),
    ]);
    if (!band) return;
    const email = teamEmail(event, band.name, `${base}/admin/usuarios/bandas/${bandId}`);
    const results = await Promise.all(admins.map((a) => sendEmailResult({ to: a.email, ...email })));
    const failed = results.filter((r) => !r.ok).length;
    if (failed) console.error(`[equipe] ${failed} de ${results.length} emails não enviados (${event.type}, banda ${bandId}).`);
  } catch (error) {
    console.error("[equipe] falha ao avisar:", error instanceof Error ? error.message : error);
  }
}
