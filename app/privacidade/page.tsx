import { LegalPage } from "@/components/legal/LegalPage";
import { readLegalDocument } from "@/lib/legal";
import type { Metadata } from "next";

/** Lida no build: o texto de `docs/legal` não vai para o servidor. */
export const dynamic = "force-static";

const FILE = "politica-de-privacidade.md";

export function generateMetadata(): Metadata {
  const { title, isDraft } = readLegalDocument(FILE);
  return { title: { absolute: title }, ...(isDraft && { robots: { index: false } }) };
}

export default function PrivacidadePage() {
  return <LegalPage file={FILE} />;
}
