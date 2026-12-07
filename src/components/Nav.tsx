"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";
import { useMounted } from "@/lib/use-mounted";

const tabs = [
  { href: "/", label: "Collection", icon: HomeIcon, className: "tab" },
  { href: "/catalog", label: "Catalog", icon: CatalogIcon, className: "tab" },
  { href: "/scan", label: "Scan", icon: ScanIcon, className: "tab tab-scan" },
  { href: "/decks", label: "Decks", icon: DecksIcon, className: "tab" },
] as const;

export function Nav() {
  const pathname = usePathname();
  const mounted = useMounted();
  const bar = (
    <nav className="tabbar" aria-label="Primary">
      {tabs.map((tab) => {
        const current = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
        const Icon = tab.icon;
        if (tab.href === "/scan" && current) {
          return (
            <button
              key={tab.href}
              type="button"
              className={tab.className}
              aria-current="page"
              aria-label="Capture card"
              onClick={() => window.dispatchEvent(new Event("riftbound-capture"))}
            >
              <Icon />
            </button>
          );
        }
        return (
          <Link key={tab.href} href={tab.href} className={tab.className} aria-current={current ? "page" : undefined} aria-label={tab.label}>
            <Icon />
          </Link>
        );
      })}
    </nav>
  );
  // The scan camera is a full-screen layer. The bar is portaled so it stays
  // on top of that camera.
  if (!mounted) return bar;
  return createPortal(bar, document.body);
}

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4.5 11.2 12 4.8l7.5 6.4V19a1.4 1.4 0 0 1-1.4 1.4h-4.2v-5.2H10.1v5.2H5.9A1.4 1.4 0 0 1 4.5 19v-7.8Z" />
    </svg>
  );
}

function CatalogIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.2" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2" />
    </svg>
  );
}

function DecksIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M8.2 5.2h10.2a1.2 1.2 0 0 1 1.2 1.2V16" />
      <rect x="4.4" y="7.4" width="12.2" height="12" rx="1.4" />
    </svg>
  );
}

function ScanIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M8 4.5H5.8A1.3 1.3 0 0 0 4.5 5.8V8M16 4.5h2.2a1.3 1.3 0 0 1 1.3 1.3V8M8 19.5H5.8a1.3 1.3 0 0 1-1.3-1.3V16M16 19.5h2.2a1.3 1.3 0 0 0 1.3-1.3V16" />
      <path d="M9 12h6" />
    </svg>
  );
}
