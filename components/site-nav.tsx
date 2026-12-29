"use client";

import { usePathname } from "next/navigation";
import { NavLinks } from "./nav-links";

export function SiteNav() {
  return <NavLinks pathname={usePathname()} />;
}
