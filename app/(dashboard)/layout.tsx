import { DashboardShell } from "@/components/DashboardShell";
import { LogoutButton } from "@/components/LogoutButton";
import { BAND_ROLE_SHORT } from "@/lib/band-roles";
import { getNotificationSummary } from "@/lib/notification-query";
import { canAccess } from "@/lib/permissions";
import { planLabel } from "@/lib/plans";
import { pendingRehearsalCount } from "@/lib/rehearsal-query";
import { todayDateOnly } from "@/lib/shows";
import { getBandContext, getMemberships, getSession } from "@/lib/session";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Deduplicados por request: a página reaproveita o mesmo resultado.
  const [session, ctx] = await Promise.all([getSession(), getBandContext()]);
  // Ensaios sem resposta do usuário (selo no menu). Falha aqui não pode derrubar o app inteiro.
  const userId = "reason" in ctx ? (session?.user?.role === "user" ? session.user.id : null) : ctx.userId;
  const [pendingRehearsals, summary] = await Promise.all([
    "reason" in ctx || !canAccess(ctx.access, "administrativo")
      ? 0
      : pendingRehearsalCount(ctx.bandId, ctx.userId, todayDateOnly()).catch(() => 0),
    // Sino do header (todas as bandas da pessoa).
    userId ? getNotificationSummary(userId).catch(() => null) : null,
  ]);
  // Nome da banda em cada notificação só faz sentido para quem está em mais de uma.
  const multiBand = userId ? (await getMemberships(userId)).length > 1 : false;
  const notifications = summary
    ? {
        unread: summary.unread,
        recent: summary.recent.map((n) => ({
          id: n.id,
          title: n.title,
          body: n.body,
          bandName: multiBand ? n.band.name : null,
          read: n.readAt !== null,
          createdAt: n.createdAt.toISOString(),
        })),
      }
    : undefined;
  const band =
    "reason" in ctx
      ? null
      : {
          name: ctx.bandName,
          roleLabel: `${ctx.profileName ?? BAND_ROLE_SHORT[ctx.role]} · ${planLabel(ctx.plan)}`,
          isAdmin: ctx.isAdmin,
          access: ctx.memberAccess,
          isFree: !ctx.plan.isPro,
          badges: pendingRehearsals ? { "/ensaios": pendingRehearsals } : undefined,
        };

  return (
    <DashboardShell
      userName={session?.user?.name}
      userEmail={session?.user?.email}
      band={band}
      logout={<LogoutButton variant="menu" />}
      notifications={notifications}
    >
      {children}
    </DashboardShell>
  );
}
