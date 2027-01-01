"use client";

import { DropdownMenu, DropdownMenuHeader, DropdownMenuLink, DropdownMenuSeparator } from "@/components/ui/DropdownMenu";
import { AccountIcon, KeyIcon, SwitchBandIcon, VenueIcon, type Icon } from "@/components/ui/icons";
import { CONTRACTOR_REQUESTS } from "@/lib/features";
import { initials } from "@/lib/format";

type UserMenuLink = { href: string; label: string; icon: Icon };

/** Atalhos da conta por área (app da banda × painel superadmin × contratante). */
const USER_MENU_LINKS: Record<"band" | "admin" | "contractor", UserMenuLink[]> = {
  band: [
    { href: "/conta", label: "Minha conta", icon: AccountIcon },
    { href: "/conta/senha", label: "Alterar senha", icon: KeyIcon },
    { href: "/bandas", label: "Minhas bandas", icon: SwitchBandIcon },
  ],
  admin: [{ href: "/admin/senha", label: "Alterar senha", icon: KeyIcon }],
  contractor: [
    { href: "/contratante/conta", label: "Minha conta", icon: AccountIcon },
    ...(CONTRACTOR_REQUESTS ? [{ href: "/contratante/casas", label: "Minhas casas", icon: VenueIcon }] : []),
    { href: "/contratante/conta/senha", label: "Alterar senha", icon: KeyIcon },
  ],
};

/**
 * Avatar do usuário no header: abre o menu com as configurações da conta e "Sair".
 * `logout` vem do servidor (<LogoutButton variant="menu" />, server action).
 */
export function UserMenu({
  name,
  email,
  area,
  logout,
}: {
  name: string | null | undefined;
  email: string | null | undefined;
  /** App da banda, painel superadmin ou contratante (`USER_MENU_LINKS`). */
  area: keyof typeof USER_MENU_LINKS;
  logout: React.ReactNode;
}) {
  const display = name?.trim() || email || "Sua conta";
  return (
    <DropdownMenu
      align="end"
      label={`Menu da conta: ${display}`}
      triggerClassName="flex size-11 items-center justify-center rounded-full outline-none sm:size-9 focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
      trigger={
        <span
          aria-hidden
          className="flex size-9 select-none items-center justify-center rounded-full border border-line bg-surface-sunken text-sm font-semibold text-fg hover:border-line-strong"
        >
          {initials(name, email)}
        </span>
      }
    >
      <DropdownMenuHeader>
        <p className="truncate text-sm font-medium text-fg">{display}</p>
        {email && email !== display ? <p className="truncate text-xs text-fg-subtle">{email}</p> : null}
      </DropdownMenuHeader>
      <DropdownMenuSeparator />
      {USER_MENU_LINKS[area].map((link) => (
        <DropdownMenuLink key={link.href} href={link.href} icon={link.icon}>
          {link.label}
        </DropdownMenuLink>
      ))}
      <DropdownMenuSeparator />
      {logout}
    </DropdownMenu>
  );
}
