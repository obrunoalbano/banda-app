import { linkClass } from "@/components/ui/styles";

/*
 * Links para os documentos legais. Abrem em outra aba: quem está no meio de um cadastro não perde o
 * que já digitou.
 */
function LegalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener" className={linkClass}>
      {children}
    </a>
  );
}

export const TermsLink = () => <LegalLink href="/termos">termos de uso</LegalLink>;

export const PrivacyLink = ({ children = "política de privacidade" }: { children?: React.ReactNode }) => (
  <LegalLink href="/privacidade">{children}</LegalLink>
);

/** "Termos de uso · Política de privacidade" no fim de Minha conta (banda e contratante). */
export function AccountLegalNote() {
  return (
    <p className="mt-10 text-sm text-fg-subtle">
      Leia os <TermsLink /> e a <PrivacyLink />.
    </p>
  );
}
