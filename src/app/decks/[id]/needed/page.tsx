import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { NeededScreen } from "@/components/NeededScreen";
import { listEntries } from "@/lib/collection-store";
import { getOwnedDeck } from "@/lib/deck-store";

export const metadata = { title: "Cards needed" };

export const instant = false;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?next=/decks");
  const { id } = await params;
  const deck = await getOwnedDeck(session.user.id, id);
  if (!deck) redirect("/decks");
  const entries = await listEntries(session.user.id);
  return <NeededScreen deck={deck} collection={entries.map((entry) => ({ id: entry.id, count: entry.count }))} />;
}
