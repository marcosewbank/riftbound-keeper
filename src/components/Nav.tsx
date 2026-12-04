"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const tabs = [
  { href: "/", label: "Collection", icon: HomeIcon, className: "tab" },
  { href: "/scan", label: "Scan", icon: ScanIcon, className: "tab tab-scan" },
  { href: "/account", label: "Account", icon: PersonIcon, className: "tab" },
] as const;

export function Nav() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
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
  // The scan camera is a full-screen layer. The bar is portaled so home and
  // account stay on top of it on every page.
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

function ScanIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M8 4.5H5.8A1.3 1.3 0 0 0 4.5 5.8V8M16 4.5h2.2a1.3 1.3 0 0 1 1.3 1.3V8M8 19.5H5.8a1.3 1.3 0 0 1-1.3-1.3V16M16 19.5h2.2a1.3 1.3 0 0 0 1.3-1.3V16" />
      <path d="M9 12h6" />
    </svg>
  );
}

function PersonIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="8.2" r="3.1" />
      <path d="M5.6 19.2c1.15-2.9 3.2-4.3 6.4-4.3s5.25 1.4 6.4 4.3" />
    </svg>
  );
}
