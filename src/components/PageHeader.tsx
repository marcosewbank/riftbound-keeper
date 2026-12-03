"use client";

import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export function PageHeader({
  eyebrow,
  title,
  lede,
}: {
  eyebrow: string;
  title: string;
  lede?: string;
}) {
  const { data } = useSession();
  const router = useRouter();
  return (
    <header className="page-head">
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
