import { NextResponse } from "next/server";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { generateBandLinkNonce } from "@/lib/band-link";
import { PROFILE_NOT_FOUND, profilePlanBlock, resolveMemberAccess } from "@/lib/band-profiles";
import { prisma } from "@/lib/prisma";
import { bandInviteLinkSchema } from "@/lib/validations";

/**
 * Link de convite da banda (grupo) — só administrador.
 * `enabled: false` desativa (o link para de funcionar); `regenerate` (ou ativar um link desligado)
 * cria um novo nonce e invalida o anterior; `role` (+ `profileId`) muda o acesso de quem entrar daqui em diante.
 */
export const PATCH = withBand(async (request, { bandId, plan }) => {
  const parsed = await parseBody(request, bandInviteLinkSchema);
  if (!parsed.ok) return parsed.response;
  const { enabled, role, profileId, regenerate } = parsed.data;
  const access = role ? await resolveMemberAccess(bandId, role, profileId) : undefined;
  if (access === null) return jsonError(400, PROFILE_NOT_FOUND);

  const band = await prisma.band.findUnique({
    where: { id: bandId },
    select: { inviteLinkNonce: true, inviteLinkProfileId: true },
  });
  const blocked = profilePlanBlock(plan, access?.profileId, band?.inviteLinkProfileId);
  if (blocked) return jsonError(403, blocked);
  const nonce = !enabled ? null : regenerate || !band?.inviteLinkNonce ? generateBandLinkNonce() : band.inviteLinkNonce;
  await prisma.band.update({
    where: { id: bandId },
    data: {
      inviteLinkNonce: nonce,
      ...(access ? { inviteLinkRole: access.role, inviteLinkProfileId: access.profileId } : {}),
    },
  });
  return NextResponse.json({ enabled: !!nonce });
}, "admin");
