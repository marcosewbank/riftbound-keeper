"use client";

import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

// Login and registration set the cookie from a server action, so the client
// session from the signed-out page stays empty until we ask again.
export function SessionRefresh() {
  const pathname = usePathname();
  const { update } = useSession();
  const updateRef = useRef(update);
  const first = useRef(true);

  useEffect(() => {
    updateRef.current = update;
  }, [update]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    void updateRef.current();
  }, [pathname]);

  return null;
}
