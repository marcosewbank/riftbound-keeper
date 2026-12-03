import { Suspense } from "react";
import { RegisterScreen } from "@/components/RegisterScreen";

export const metadata = { title: "Create account" };

export default function Page() {
  return (
    <Suspense fallback={<p className="status">Loading…</p>}>
      <RegisterScreen />
    </Suspense>
  );
}
