import { Suspense } from "react";
import { CardDetail } from "@/components/CardDetail";

export const metadata = { title: "Card" };

export default function Page() {
  return (
    <Suspense fallback={<p className="status">Opening card…</p>}>
      <CardDetail />
    </Suspense>
  );
}
