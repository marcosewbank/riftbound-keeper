import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { DeckBoard } from "@/components/DeckBoard";
import { listEntries } from "@/lib/collection-store";
import { getOwnedDeck } from "@/lib/deck-store";

export const metadata = { title: "Deck" };

export const instant = false;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?next=/decks");
  const { id } = await params;
  const deck = await getOwnedDeck(session.user.id, id);
  if (!deck) {
    return (
      <div className="panel stack">
        <p>That deck is not on this account.</p>
        <Link className="button" href="/decks">
          Back to decks
        </Link>
      </div>
    );
  }
  const entries = await listEntries(session.user.id);
  return (
    <DeckBoard
      deck={deck}
      canEdit
      collection={entries.map((entry) => ({ id: entry.id, count: entry.count }))}
    />
  );
}
