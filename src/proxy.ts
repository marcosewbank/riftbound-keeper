import { getToken } from "next-auth/jwt";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { accessFor } from "./lib/access";

export async function proxy(request: NextRequest) {
  let loggedIn = false;
  const secret = process.env.AUTH_SECRET;
  if (secret) {
    try {
      const token = await getToken({
        req: request,
        secret,
        secureCookie: request.nextUrl.protocol === "https:",
      });
      loggedIn = Boolean(token);
    } catch {
      loggedIn = false;
    }
  }
  const decision = accessFor(request.nextUrl.pathname, loggedIn);
  if (decision === "home") return NextResponse.redirect(sameOrigin(request, "/"));
  if (decision === "login") {
    const login = sameOrigin(request, "/login");
    login.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

function sameOrigin(request: NextRequest, pathname: string): URL {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
  const proto = (request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol).replace(/:$/, "");
  return new URL(pathname, `${proto}://${host}`);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
