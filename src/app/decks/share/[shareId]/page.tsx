import Link from "next/link";
import { auth } from "@/auth";
import { DeckBoard } from "@/components/DeckBoard";
import { listEntries } from "@/lib/collection-store";
import { getSharedDeck } from "@/lib/deck-store";

export const metadata = { title: "Shared deck" };

export const instant = false;

export default async function Page({ params }: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await params;
  const deck = await getSharedDeck(shareId);
  if (!deck) {
    return (
      <div className="panel stack">
        <p>This link does not match a deck.</p>
        <Link className="button" href="/decks">
          Your decks
        </Link>
      </div>
    );
  }
  const session = await auth();
  const viewer = session?.user?.id;
  const entries = viewer ? await listEntries(viewer) : null;
  return (
    <DeckBoard
      deck={deck}
      canEdit={viewer === deck.ownerId}
      collection={entries ? entries.map((entry) => ({ id: entry.id, count: entry.count })) : null}
    />
  );
}
