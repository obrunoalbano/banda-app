import { AttendanceBadge } from "@/components/rehearsals/AttendanceBadge";
import { AttendanceButtons } from "@/components/rehearsals/AttendanceButtons";
import { SetlistSongs } from "@/components/repertoire/SetlistSongs";
import { ShareRepertoireButton } from "@/components/repertoire/ShareRepertoireButton";
import { getBandLogoUrl } from "@/lib/band-logo-query";
import { orderSetlistSongs } from "@/lib/repertoire";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { DangerZone } from "@/components/ui/DangerZone";
import { DetailItem, DetailList } from "@/components/ui/DetailList";
import { EditIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass, linkClass } from "@/components/ui/styles";
import { moduleViewersWhere } from "@/lib/band-profiles";
import { prisma } from "@/lib/prisma";
import { getMemberId } from "@/lib/rehearsal-query";
import { formatOccurrence } from "@/lib/rehearsal-view";
import { attendanceCounts, pastOccurrences, recurrenceDescription, upcomingOccurrences } from "@/lib/rehearsals";
import { formatDateOnly } from "@/lib/format";
import { canAccess } from "@/lib/permissions";
import { requireBandModule } from "@/lib/session";
import { parseDateOnly, todayDateOnly, toDateOnlyString } from "@/lib/shows";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Ensaio" };

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ criado?: string; data?: string }>;
};

export default async function EnsaioPage({ params, searchParams }: PageProps) {
  const { bandId, bandName, userId, access } = await requireBandModule("administrativo");
  const canEdit = canAccess(access, "administrativo", "edit");
  const { id } = await params;
  const query = await searchParams;
  const created = query.criado === "1";
  const today = todayDateOnly();

  const [rehearsal, members, memberId, logoUrl] = await Promise.all([
    prisma.rehearsal.findFirst({
      where: { id, bandId },
      select: {
        id: true,
        name: true,
        description: true,
        location: true,
        date: true,
        time: true,
        recurrence: true,
        recurrenceUntil: true,
        songOrder: true,
        repertoire: {
          select: {
            id: true,
            name: true,
            songs: {
              orderBy: { position: "asc" },
              select: {
                id: true,
                title: true,
                artists: true,
                spotifyUrl: true,
                imageUrl: true,
                durationMs: true,
                notes: true,
              },
            },
          },
        },
      },
    }),
    // Presença: só quem vê ensaios (perfil de acesso com o módulo Administrativo).
    prisma.bandMember.findMany({
      where: { bandId, userId: { not: null }, ...moduleViewersWhere("administrativo") },
      orderBy: { name: "asc" },
      select: { id: true, name: true, user: { select: { name: true } } },
    }),
    getMemberId(bandId, userId),
    getBandLogoUrl(bandId),
  ]);
  if (!rehearsal) notFound();

  const occurrences = upcomingOccurrences(rehearsal, today, 4);
  const next = occurrences[0] ?? null;
  // Músicas na ordem DESTE ensaio (a mesma da lista e do Compartilhar).
  const setlist = rehearsal.repertoire ? orderSetlistSongs(rehearsal.repertoire.songs, rehearsal.songOrder) : [];
  const responses = next
    ? await prisma.rehearsalAttendance.findMany({
        where: { rehearsalId: rehearsal.id, occurrenceDate: next },
        select: { memberId: true, status: true },
      })
    : [];
  const statusBy = new Map(responses.map((r) => [r.memberId, r.status]));

  // Músicas: data a marcar = a escolhida (?data=) entre as que já chegaram, ou a mais recente.
  const past = rehearsal.repertoire ? pastOccurrences(rehearsal, today, 12) : [];
  const requested = query.data ? parseDateOnly(query.data) : null;
  const checkDate = past.find((d) => requested && d.getTime() === requested.getTime()) ?? past[0] ?? null;
  const songChecks =
    checkDate && rehearsal.repertoire
      ? await prisma.rehearsalSongCheck.findMany({
          where: { rehearsalId: rehearsal.id, occurrenceDate: checkDate },
          select: { songId: true, status: true },
        })
      : [];
  const counts = attendanceCounts(
    members.map((m) => m.id),
    responses,
  );
  const recurring = rehearsal.recurrence !== "NONE";

  return (
    <div className={containerClass}>
      <PageHeader
        title={rehearsal.name}
        description={rehearsal.description ?? undefined}
        back={{ href: "/ensaios", label: "Voltar à listagem" }}
        actions={
          canEdit ? (
            <ButtonLink href={`/ensaios/${rehearsal.id}/editar`} icon={EditIcon}>
              Alterar
            </ButtonLink>
          ) : null
        }
      >
        {!next ? <Badge>Já aconteceu</Badge> : recurring ? <Badge tone="info">Recorrente</Badge> : null}
      </PageHeader>

      {created ? (
        <div className="mb-6 max-w-2xl">
          <Alert tone="success" title="Ensaio criado">
            Avisamos os integrantes por email. As respostas aparecem aqui conforme cada um confirma.
          </Alert>
        </div>
      ) : null}

      <DetailList>
        <DetailItem label={next ? "Próximo ensaio" : "Quando"} wide>
          {formatOccurrence(next ?? rehearsal.date, rehearsal.time)}
        </DetailItem>
        <DetailItem label="Local" wide>
          {rehearsal.location}
        </DetailItem>
        <DetailItem label="Repetição">
          {recurrenceDescription(rehearsal.recurrence, rehearsal.date)}
          {recurring && rehearsal.recurrenceUntil ? ` até ${formatDateOnly(rehearsal.recurrenceUntil)}` : ""}
        </DetailItem>
        <DetailItem label="Repertório">
          {rehearsal.repertoire ? (
            <Link href={`/repertorios/${rehearsal.repertoire.id}`} className={linkClass}>
              {rehearsal.repertoire.name}
            </Link>
          ) : (
            "Sem repertório"
          )}
        </DetailItem>
      </DetailList>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card
          title="Presença"
          collapseId="ensaio:presenca"
          description={next ? `No ensaio de ${formatOccurrence(next, rehearsal.time)}.` : "Este ensaio já aconteceu."}
        >
          {next ? (
            <div className="flex flex-col gap-4">
              {memberId ? (
                <div>
                  <p className="mb-2 text-sm font-medium text-fg">Você vai?</p>
                  <AttendanceButtons
                    rehearsalId={rehearsal.id}
                    occurrenceDate={toDateOnlyString(next)}
                    current={statusBy.get(memberId) ?? null}
                  />
                </div>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Badge tone="success">
                  {counts.CONFIRMED} {counts.CONFIRMED === 1 ? "confirmado" : "confirmados"}
                </Badge>
                <Badge tone="danger">
                  {counts.DECLINED} {counts.DECLINED === 1 ? "não vai" : "não vão"}
                </Badge>
                <Badge tone="warning">{counts.PENDING} sem resposta</Badge>
              </div>
              <ul className="divide-y divide-line text-sm">
                {members.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="truncate">
                      {m.user?.name ?? m.name}
                      {m.id === memberId ? <span className="text-fg-subtle"> (você)</span> : null}
                    </span>
                    <AttendanceBadge status={statusBy.get(m.id)} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>

        {recurring && occurrences.length > 1 ? (
          <Card title="Próximas datas" collapseId="ensaio:datas" description="Cada data tem sua própria confirmação.">
            <ul className="flex flex-col gap-1 text-sm">
              {occurrences.map((d) => (
                <li key={d.toISOString()} className="tabular">
                  {formatOccurrence(d, rehearsal.time)}
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>

      {rehearsal.repertoire ? (
        <CollapsibleSection
          bare
          collapseId="ensaio:musicas"
          className="mt-8"
          title={
            <>
              Músicas do ensaio{" "}
              <span className="font-normal text-fg-subtle">
                ({rehearsal.repertoire.songs.length} · repertório {rehearsal.repertoire.name})
              </span>
            </>
          }
          actions={
            setlist.length ? (
              <ShareRepertoireButton
                bandName={bandName}
                logoUrl={logoUrl}
                name={rehearsal.repertoire.name}
                description={`Ensaio: ${rehearsal.name} · ${formatOccurrence(next ?? rehearsal.date, rehearsal.time)}`}
                songs={setlist}
              />
            ) : null
          }
        >
          <SetlistSongs
            noun="ensaio"
            orderEndpoint={`/api/rehearsals/${rehearsal.id}/songs`}
            songs={setlist}
            repertoireOrder={rehearsal.repertoire.songs.map((s) => s.id)}
            customOrder={rehearsal.songOrder.length > 0}
            canEdit={canEdit}
            marking={{
              endpoint: `/api/rehearsals/${rehearsal.id}/song-checks`,
              occurrences: past.map((d) => ({
                value: toDateOnlyString(d),
                label: formatOccurrence(d, rehearsal.time),
              })),
              occurrence: checkDate ? toDateOnlyString(checkDate) : null,
              checks: Object.fromEntries(songChecks.map((c) => [c.songId, c.status])),
            }}
          />
        </CollapsibleSection>
      ) : null}
      {canEdit ? (
        <DangerZone
          title="Remover ensaio"
          description="As respostas de presença e as marcações das músicas também são removidas. Esta ação não pode ser desfeita."
        >
          <ConfirmDeleteButton
            successMessage="Ensaio removido."
            endpoint={`/api/rehearsals/${rehearsal.id}`}
            redirectTo="/ensaios"
            itemLabel={`o ensaio "${rehearsal.name}"${recurring ? " e todas as datas dele" : ""}`}
          />
        </DangerZone>
      ) : null}
    </div>
  );
}
