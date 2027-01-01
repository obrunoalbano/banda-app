"use client";

import { inputClass } from "@/components/ui/styles";
import { usePathname, useRouter } from "next/navigation";

/** Filtro por casa (estado na URL). `params` = o que mais manter na URL. */
export function VenueSelect({
  venues,
  value,
  params = {},
}: {
  venues: { id: string; name: string }[];
  value: string;
  params?: Record<string, string>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <div className="flex items-center gap-2.5">
      <label htmlFor="filtro-casa" className="text-sm font-medium text-fg">
        Casa
      </label>
      <select
        id="filtro-casa"
        value={value}
        className={`${inputClass} w-52 max-w-full`}
        onChange={(e) => {
          const q = new URLSearchParams({ ...params, ...(e.target.value && { casa: e.target.value }) });
          router.push(q.size ? `${pathname}?${q}` : pathname);
        }}
      >
        <option value="">Todas</option>
        {venues.map((v) => (
          <option key={v.id} value={v.id}>
            {v.name}
          </option>
        ))}
      </select>
    </div>
  );
}
