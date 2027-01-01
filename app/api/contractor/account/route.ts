import { NextResponse } from "next/server";
import { unstable_update } from "@/auth";
import { parseBody, withContractor } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { contractorAccountSchema } from "@/lib/validations";

/** Dados da própria conta e "Agora não" no aviso das casas. */
export const PATCH = withContractor(async (request, { contractorId }) => {
  const parsed = await parseBody(request, contractorAccountSchema);
  if (!parsed.ok) return parsed.response;
  const { hideVenuesNotice, ...data } = parsed.data;
  const contractor = await prisma.contractor.update({
    where: { id: contractorId },
    data: { ...data, ...(hideVenuesNotice && { venuesNoticeHiddenAt: new Date() }) },
    select: { id: true, name: true },
  });
  // Mantém o nome do JWT em sincronia (menu da conta).
  if (data.name) await unstable_update({ user: { name: contractor.name } });
  return NextResponse.json({ id: contractor.id });
});
