"use client";

import { UserMenu } from "@/components/UserMenu";
import { Brand } from "@/components/ui/Brand";
import { HiredIcon, LeadIcon, SearchIcon, ShowIcon, VenueIcon, type Icon } from "@/components/ui/icons";
import { cx } from "@/components/ui/styles";
import { CONTRACTOR_HOME } from "@/lib/access";
import { CONTRACTOR_REQUESTS } from "@/lib/features";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Sem o fluxo de pedidos, só a busca: um item, no topo em qualquer tamanho, sem a barra de baixo. */
const NAV: { href: string; label: string; short: string; icon: Icon; match: string[]; venuesOnly?: boolean }[] = [
  {
    href: CONTRACTOR_HOME,
    label: "Buscar bandas",
    short: "Buscar",
    icon: SearchIcon,
    match: [CONTRACTOR_HOME, "/contratante/bandas"],
  },
  {
    href: "/contratante/pedidos",
    label: "Meus pedidos",
    short: "Pedidos",
    icon: LeadIcon,
    match: ["/contratante/pedidos"],
  },
  { href: "/contratante/agenda", label: "Agenda", short: "Agenda", icon: ShowIcon, match: ["/contratante/agenda"] },
  {
    href: "/contratante/contratadas",
    label: "Bandas contratadas",
    short: "Contratadas",
    icon: HiredIcon,
    match: ["/contratante/contratadas"],
  },
  // Só depois da primeira casa; antes disso fica no menu da conta.
  {
    href: "/contratante/casas",
    label: "Minhas casas",
    short: "Casas",
    icon: VenueIcon,
    match: ["/contratante/casas"],
    venuesOnly: true,
  },
];

/** Moldura da área do contratante: menu no topo (desktop) e barra de abas embaixo (celular). */
export function ContractorShell({
  name,
  email,
  hasVenues,
  logout,
  children,
}: {
  name: string;
  email: string;
  hasVenues: boolean;
  logout: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const items = NAV.filter(
    (i) => (CONTRACTOR_REQUESTS || i.href === CONTRACTOR_HOME) && (hasVenues || !i.venuesOnly),
  ).map((i) => ({
    ...i,
    active: i.match.some((m) => pathname === m || pathname.startsWith(`${m}/`)),
  }));

  const tabs = items.length > 1;

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-on-primary"
      >
        Pular para o conteúdo
      </a>
      <header className="sticky top-0 z-20 flex h-[calc(3.5rem+env(safe-area-inset-top))] shrink-0 items-center gap-8 border-b border-line bg-canvas px-4 pt-[env(safe-area-inset-top)] md:px-6">
        <Brand href={CONTRACTOR_HOME} />
        <nav aria-label="Principal" className={tabs ? "hidden md:block" : undefined}>
          <ul className="flex gap-1">
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={item.active ? "page" : undefined}
                  className={cx(
                    "flex h-11 items-center rounded-md px-3 text-sm md:h-9",
                    item.active ? "bg-surface-sunken font-medium text-fg" : "text-fg-muted hover:text-fg",
                  )}
                >
                  {/* Entre 768 e 1024 px os nomes completos não cabem em uma linha. */}
                  <span className={tabs ? "lg:hidden" : "hidden"}>{item.short}</span>
                  <span className={tabs ? "hidden lg:inline" : undefined}>{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto">
          <UserMenu area="contractor" name={name} email={email} logout={logout} />
        </div>
      </header>
      <main
        id="conteudo"
        tabIndex={-1}
        className={cx("min-h-0 flex-1 outline-none", tabs && "pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0")}
      >
        {children}
      </main>
      {tabs ? (
        <nav
          aria-label="Atalhos"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-canvas pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          <ul className={cx("mx-auto grid h-16 max-w-lg", items.length === 5 ? "grid-cols-5" : "grid-cols-4")}>
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={item.active ? "page" : undefined}
                  className={cx(
                    "flex h-full flex-col items-center justify-center gap-1 text-[0.7rem] font-medium",
                    item.active ? "text-fg" : "text-fg-subtle",
                  )}
                >
                  <item.icon className="size-5" aria-hidden strokeWidth={item.active ? 2.25 : 1.75} />
                  {item.short}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
