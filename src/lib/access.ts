export type Access = "allow" | "home" | "login";

export function accessFor(pathname: string, loggedIn: boolean): Access {
  if (pathname === "/login" || pathname === "/register") {
    return loggedIn ? "home" : "allow";
  }
  if (
    pathname === "/catalog" ||
    pathname.startsWith("/catalog/") ||
    pathname === "/card" ||
    pathname.startsWith("/card/") ||
    pathname.startsWith("/api/auth") ||
    pathname === "/decks/share" ||
    pathname.startsWith("/decks/share/")
  ) {
    return "allow";
  }
  return loggedIn ? "allow" : "login";
}
