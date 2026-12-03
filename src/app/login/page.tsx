import { Suspense } from "react";
import { LoginScreen } from "@/components/LoginScreen";

export const metadata = { title: "Sign in" };

export default function Page() {
  return (
    <Suspense fallback={<p className="status">Loading…</p>}>
      <LoginScreen />
    </Suspense>
  );
}
