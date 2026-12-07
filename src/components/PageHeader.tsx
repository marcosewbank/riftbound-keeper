"use client";

import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  lede,
  pinned = false,
  collapsed = false,
  actions,
}: {
  eyebrow: string;
  title: string;
  lede?: string;
  pinned?: boolean;
  collapsed?: boolean;
  actions?: ReactNode;
}) {
  const className = ["page-head", pinned ? "pinned" : "", collapsed ? "collapsed" : ""].filter(Boolean).join(" ");
  return (
    <header className={className}>
      <div className="page-head-row">
        <p className="eyebrow">{eyebrow}</p>
        <AccountMenu />
      </div>
      <h1>{title}</h1>
      {lede || actions ? (
        <div className="page-head-count">
          {lede ? <p className="lede">{lede}</p> : null}
          {actions}
        </div>
      ) : null}
    </header>
  );
}

function AccountMenu() {
  const { data, status } = useSession();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const slotRef = useRef<HTMLDivElement>(null);
  const signedIn = status === "authenticated";

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      const slot = slotRef.current;
      if (slot && event.target instanceof Node && slot.contains(event.target)) return;
      setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (status === "loading") {
    return (
      <span className="account-button" aria-hidden="true">
        <PersonIcon />
      </span>
    );
  }

  if (!signedIn) {
    return (
      <Link className="button account-button" href="/login" aria-label="Sign in" title="Sign in">
        <PersonIcon />
      </Link>
    );
  }

  const name = data?.user?.name?.trim() ?? "";
  const email = data?.user?.email?.trim() ?? "";

  return (
    <div className="account-slot" ref={slotRef}>
      <button
        type="button"
        className="button account-button"
        aria-label="Account"
        title="Account"
        aria-expanded={open}
        aria-controls="account-menu"
        onClick={() => setOpen((value) => !value)}
      >
        <PersonIcon />
      </button>
      {open ? (
        <div className="account-menu stack" id="account-menu">
          {name ? <p className="display">{name}</p> : null}
          <p className="muted">{email || "Signed in"}</p>
          <Link className="button" href="/backup" onClick={() => setOpen(false)}>
            Backup this collection
          </Link>
          <Link className="button" href="/catalog" onClick={() => setOpen(false)}>
            Browse the catalog
          </Link>
          <button
            type="button"
            className="button"
            onClick={() => {
              void signOut({ redirect: false }).then(() => {
                router.push("/login");
                router.refresh();
              });
            }}
          >
            Sign out
          </button>
        </div>
      ) : null}
    </div>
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
