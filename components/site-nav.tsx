"use client";

import { usePathname } from "next/navigation";
import { useAuth } from "./account/auth-provider";
import { NavLinks } from "./nav-links";

export function SiteNav() {
  const { user } = useAuth();
  return (
    <NavLinks pathname={usePathname()} account={user ? { href: "/akun", label: "Akun" } : { href: "/masuk", label: "Masuk" }} />
  );
}
