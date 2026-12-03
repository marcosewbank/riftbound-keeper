"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { redirect } from "next/navigation";
import { signIn } from "@/auth";
import { safeNextPath } from "@/lib/paths";
import { createAccount } from "@/lib/users";

export type FormState = { error: string };

function signInRejected(destination: unknown): boolean {
  if (typeof destination !== "string") return true;
  const query = destination.includes("?") ? destination.slice(destination.indexOf("?") + 1) : "";
  return new URLSearchParams(query).has("error");
}

export async function login(_state: FormState, formData: FormData): Promise<FormState> {
  const next = safeNextPath(String(formData.get("redirectTo") ?? "/"));
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  try {
    const destination = await signIn("credentials", {
      email,
      password,
      redirectTo: next,
      redirect: false,
    });
    if (signInRejected(destination)) return { error: "That email and password didn't match." };
  } catch (error) {
    if (error instanceof CredentialsSignin) {
      return { error: "That email and password didn't match." };
    }
    if (error instanceof AuthError) {
      return { error: "Sign-in is not configured. Set AUTH_SECRET and DATABASE_URL, then restart." };
    }
    throw error;
  }
  redirect(next);
}

export async function register(_state: FormState, formData: FormData): Promise<FormState> {
  const name = String(formData.get("name") ?? "");
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password !== confirm) return { error: "The two passwords don't match." };
  try {
    await createAccount({ name, email, password });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not create the account." };
  }
  const next = safeNextPath(String(formData.get("redirectTo") ?? "/"));
  try {
    const destination = await signIn("credentials", {
      email,
      password,
      redirectTo: next,
      redirect: false,
    });
    if (signInRejected(destination)) {
      return { error: "Account created. Sign in with that email and password." };
    }
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Account created. Sign in with that email and password." };
    }
    throw error;
  }
  redirect(next);
}
