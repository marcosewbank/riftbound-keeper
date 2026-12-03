"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { login, type FormState } from "@/app/actions/auth";
import { safeNextPath } from "@/lib/paths";

const initial: FormState = { error: "" };

export function LoginScreen() {
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const [state, action, pending] = useActionState(login, initial);
  const urlError =
    params.get("error") === "CredentialsSignin"
      ? "That email and password didn't match."
      : params.get("error") === "Configuration"
        ? "Sign-in is not configured. Set AUTH_SECRET and DATABASE_URL, run npm run db:migrate, then try again."
        : "";
  const error = state.error || urlError;

  return (
    <div className="auth-card stack">
      <p className="eyebrow">Riftbound Keeper</p>
      <h1 className="display">Sign in</h1>
      <p className="muted">Your counts and storage notes are stored for this account. The card catalog is part of the app.</p>
      <form className="stack" action={action}>
        <input type="hidden" name="redirectTo" value={next} />
        <label>
          Email
          <input className="text-input" name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input className="text-input" name="password" type="password" autoComplete="current-password" required />
        </label>
        {error ? <p className="error">{error}</p> : null}
        <button className="button primary" type="submit" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <Link href={`/register?next=${encodeURIComponent(next)}`}>Create an account</Link>
    </div>
  );
}
