"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/", label: "Collection", icon: CollectionIcon },
  { href: "/catalog", label: "Catalog", icon: CatalogIcon },
  { href: "/scan", label: "Scan", icon: ScanIcon },
  { href: "/backup", label: "Backup", icon: BackupIcon },
] as const;

export function Nav() {
  const pathname = usePathname();
  return (
    <nav className="tabbar" aria-label="Primary">
      {tabs.map((tab) => {
        const current = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
        const Icon = tab.icon;
        return (
          <Link key={tab.href} href={tab.href} className="tab" aria-current={current ? "page" : undefined}>
            <Icon />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

function CollectionIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 6.5h7.5V19H6.2A2.2 2.2 0 0 1 4 16.8V6.5Z" />
      <path d="M20 6.5h-7.5V19h5.3A2.2 2.2 0 0 0 20 16.8V6.5Z" />
    </svg>
  );
}

function CatalogIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="4" y="3.5" width="6.5" height="7" rx="1.2" />
      <rect x="13.5" y="3.5" width="6.5" height="7" rx="1.2" />
      <rect x="4" y="13.5" width="6.5" height="7" rx="1.2" />
      <rect x="13.5" y="13.5" width="6.5" height="7" rx="1.2" />
    </svg>
  );
}

function ScanIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M8 4H5.5A1.5 1.5 0 0 0 4 5.5V8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M16 20h2.5A1.5 1.5 0 0 0 20 18.5V16" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function BackupIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 4v10" />
      <path d="m8.5 11.5 3.5 3.5 3.5-3.5" />
      <path d="M5 18.5h14" />
    </svg>
  );
}
