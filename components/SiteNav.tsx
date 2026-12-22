"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Overview" },
  { href: "/alerts", label: "Alerts" },
  { href: "/about", label: "About" },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname.startsWith(href);
}

export default function SiteNav() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-20 border-b bg-surface" style={{ borderColor: "var(--color-border)" }}>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-md text-xs font-bold tracking-tight text-white"
            style={{ backgroundColor: "var(--color-accent-solid)" }}
          >
            SL
          </span>
          <span className="text-sm font-semibold tracking-tight text-text-primary">Malaria Dashboard</span>
        </Link>
        <nav className="flex gap-1 text-sm" aria-label="Main">
          {LINKS.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3 py-1.5 transition-colors ${
                  active ? "font-semibold text-text-primary" : "font-medium text-text-secondary hover:text-text-primary"
                }`}
                style={active ? { backgroundColor: "var(--color-accent-soft)" } : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
