import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { DecksHome } from "@/components/DecksHome";
import { listDecks } from "@/lib/deck-store";

export const metadata = { title: "Decks" };

export const instant = false;

export default async function Page() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?next=/decks");
  const decks = await listDecks(session.user.id);
  return <DecksHome decks={decks} />;
}
