import Link from "next/link";

export const NAV_ITEMS = [
  { href: "/saham", label: "Saham" },
  { href: "/screener", label: "Screener" },
  { href: "/backtest", label: "Backtest" },
] as const;

/** Menu utama. `pathname` null dipakai saat prerender, sebelum URL diketahui. */
export function NavLinks({ pathname, account }: { pathname: string | null; account: { href: string; label: string } }) {
  const items = [...NAV_ITEMS, account];
  return (
    <nav aria-label="Navigasi utama">
      <ul className="flex items-center gap-0 sm:gap-3">
        {items.map((item) => {
          const active = pathname !== null && (pathname === item.href || pathname.startsWith(`${item.href}/`));
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center px-1.5 text-[0.9rem] hover:underline hover:underline-offset-4 sm:px-2 sm:text-[0.95rem] ${
                  active ? "font-semibold" : "text-ink-soft hover:text-ink"
                }`}
              >
                {/* Halaman aktif ditandai stabilo + tebal, bukan warna saja. */}
                <span className={active ? "stabilo" : undefined}>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
