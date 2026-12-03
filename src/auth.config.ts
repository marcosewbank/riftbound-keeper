import type { NextAuthConfig } from "next-auth";
import { accessFor } from "./lib/access";

export const authConfig = {
  trustHost: true,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const decision = accessFor(request.nextUrl.pathname, Boolean(auth?.user));
      if (decision === "home") return Response.redirect(new URL("/", request.nextUrl));
      return decision === "allow";
    },
  },
} satisfies NextAuthConfig;
