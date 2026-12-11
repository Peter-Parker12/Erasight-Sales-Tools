"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, count, children }: { href: string; count?: number; children: React.ReactNode }) {
  const path = usePathname();
  const active = href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);

  return (
    <Link href={href} className={`nav${active ? " on" : ""}`}>
      {children}
      {count !== undefined && <span>{count}</span>}
    </Link>
  );
}
