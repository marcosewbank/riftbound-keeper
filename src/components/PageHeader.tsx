"use client";

import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export function PageHeader({
  eyebrow,
  title,
  lede,
  pinned = false,
  collapsed = false,
}: {
  eyebrow: string;
  title: string;
  lede?: string;
  pinned?: boolean;
  collapsed?: boolean;
}) {
  const { data } = useSession();
  const router = useRouter();
  const className = ["page-head", pinned ? "pinned" : "", collapsed ? "collapsed" : ""].filter(Boolean).join(" ");
  return (
    <header className={className}>
      <div className="page-head-row">
        <p className="eyebrow">{eyebrow}</p>
        {data?.user ? (
          <button
            type="button"
            className="ghost"
            onClick={() => {
              void signOut({ redirect: false }).then(() => {
                router.push("/login");
                router.refresh();
              });
            }}
          >
            Sign out
          </button>
        ) : (
          <Link className="ghost" href="/login">
            Sign in
          </Link>
        )}
      </div>
      <h1>{title}</h1>
      {lede ? <p className="lede">{lede}</p> : null}
    </header>
  );
}
