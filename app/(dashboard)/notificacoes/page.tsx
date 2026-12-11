import { MarkAllReadButton, NotificationReadToggle } from "@/components/notifications/NotificationActions";
import { PushToggle } from "@/components/notifications/PushToggle";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { NotificationIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination, pageArgs, parsePage } from "@/components/ui/Pagination";
import { SegmentedLinks } from "@/components/ui/SegmentedLinks";
import { containerNarrowClass, cx } from "@/components/ui/styles";
import { formatDateTimeFull, formatRelative } from "@/lib/format";
import { NOTIFICATION_SELECT, isPushRegisteredHere, visibleNotificationsWhere } from "@/lib/notification-query";
import { NOTIFICATION_TOPIC, NOTIFICATION_TOPIC_LABELS, notificationTone } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { pushPublicKey } from "@/lib/push";
import { getMemberships, requireUserId } from "@/lib/session";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Notificações" };

const PAGE_SIZE = 30;

type PageProps = { searchParams: Promise<{ filtro?: string; pagina?: string }> };

export default async function NotificacoesPage({ searchParams }: PageProps) {
  const userId = await requireUserId();
  const params = await searchParams;
  const unreadOnly = params.filtro === "nao-lidas";
  const page = parsePage(params.pagina);
  const where = visibleNotificationsWhere(userId);
  const listWhere = unreadOnly ? { ...where, readAt: null } : where;
  const publicKey = pushPublicKey();

  const [total, unread, notifications, memberships, registeredHere] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { ...where, readAt: null } }),
    prisma.notification.findMany({
      where: listWhere,
      orderBy: { createdAt: "desc" },
      select: NOTIFICATION_SELECT,
      ...pageArgs(page, PAGE_SIZE),
    }),
    getMemberships(userId),
    publicKey ? isPushRegisteredHere(userId) : false,
  ]);
  const listed = unreadOnly ? unread : total;
  const multiBand = memberships.length > 1;
  const now = new Date();

  return (
    <div className={containerNarrowClass}>
      <PageHeader
        title="Notificações"
        description="Avisos de shows, ensaios, contatos e cachês das suas bandas."
        actions={unread ? <MarkAllReadButton /> : null}
      />

      {publicKey ? <PushToggle publicKey={publicKey} registeredHere={registeredHere} /> : null}

      {total === 0 ? (
        <EmptyState
          icon={NotificationIcon}
          title="Nenhuma notificação ainda"
          description="Quando marcarem um show ou ensaio, chegar um contato novo ou um cachê atrasar, você fica sabendo aqui."
        />
      ) : (
        <>
          <SegmentedLinks
            label="Filtrar notificações"
            options={[
              { href: "/notificacoes", label: "Todas", count: total, current: !unreadOnly },
              { href: "/notificacoes?filtro=nao-lidas", label: "Não lidas", count: unread, current: unreadOnly },
            ]}
          />
          {notifications.length === 0 ? (
            <EmptyState
              icon={NotificationIcon}
              title="Tudo lido por aqui"
              description="Nenhuma notificação não lida."
              action={{ href: "/notificacoes", label: "Ver todas" }}
            />
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
              {notifications.map((n) => {
                const read = n.readAt !== null;
                const topic = NOTIFICATION_TOPIC[n.type];
                return (
                  <li
                    key={n.id}
                    className={cx("relative flex items-start gap-3 p-4", read ? "bg-surface" : "bg-surface-muted")}
                  >
                    <span
                      aria-hidden
                      className={cx("mt-2 size-2 shrink-0 rounded-full", read ? "bg-transparent" : "bg-primary")}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <Badge tone={notificationTone(n.type)}>{NOTIFICATION_TOPIC_LABELS[topic]}</Badge>
                        {multiBand ? <span className="text-xs text-fg-subtle">{n.band.name}</span> : null}
                      </div>
                      {/* <a>: /abrir marca como lida e redireciona (navegação completa atualiza o sino). */}
                      <a
                        href={`/notificacoes/${n.id}/abrir`}
                        className={cx(
                          "block text-sm after:absolute after:inset-0 after:content-[''] hover:underline",
                          read ? "text-fg" : "font-semibold text-fg",
                        )}
                      >
                        {n.title}
                        {read ? null : <span className="sr-only"> (não lida)</span>}
                      </a>
                      {n.body ? <p className="mt-0.5 text-sm text-fg-muted">{n.body}</p> : null}
                      <p className="mt-1 text-xs text-fg-subtle">
                        <time dateTime={n.createdAt.toISOString()} title={formatDateTimeFull(n.createdAt)}>
                          {formatRelative(n.createdAt, now)}
                        </time>
                      </p>
                    </div>
                    <NotificationReadToggle id={n.id} read={read} />
                  </li>
                );
              })}
            </ul>
          )}
          <Pagination
            page={page}
            total={listed}
            pageSize={PAGE_SIZE}
            basePath="/notificacoes"
            searchParams={unreadOnly ? { filtro: "nao-lidas" } : undefined}
          />
        </>
      )}
    </div>
  );
}
