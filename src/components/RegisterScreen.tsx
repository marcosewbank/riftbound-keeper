"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { register, type FormState } from "@/app/actions/auth";
import { safeNextPath } from "@/lib/paths";

const initial: FormState = { error: "" };

export function RegisterScreen() {
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const [state, action, pending] = useActionState(register, initial);

  return (
    <div className="auth-card stack">
      <p className="eyebrow">Riftbound Keeper</p>
      <h1 className="display">Create account</h1>
      <p className="muted">The account is a row in your Postgres database. No other service is involved.</p>
      <form className="stack" action={action}>
        <input type="hidden" name="redirectTo" value={next} />
        <label>
          Name
          <input className="text-input" name="name" type="text" autoComplete="name" maxLength={80} />
        </label>
        <label>
          Email
          <input className="text-input" name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input className="text-input" name="password" type="password" autoComplete="new-password" minLength={8} required />
        </label>
        <label>
          Confirm password
          <input className="text-input" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
        </label>
        {state.error ? <p className="error">{state.error}</p> : null}
        <button className="button primary" type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create account"}
        </button>
      </form>
      <Link href={`/login?next=${encodeURIComponent(next)}`}>I already have an account</Link>
    </div>
  );
}
