"use client";

import { useState } from "react";
import { exportCollection, importCollection } from "@/app/actions/collection";
import { PageHeader } from "@/components/PageHeader";
import { parseBackup } from "@/lib/backup";

export function BackupScreen() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pendingFile, setPendingFile] = useState<{ text: string; cards: number; copies: number } | null>(null);

  async function download() {
    setError("");
    setMessage("");
    const result = await exportCollection();
    if (!result.ok) {
      setError(result.message);
      return;
    }
    const blob = new Blob([JSON.stringify(result.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const day = result.data.exportedAt.slice(0, 10);
    link.href = url;
    link.download = `riftbound-collection-${day}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage("Downloaded this account's collection. The catalog is not in that file.");
  }

  async function chooseFile(file: File | undefined) {
    setError("");
    setMessage("");
    setPendingFile(null);
    if (!file) return;
    const text = await file.text();
    try {
      const cards = parseBackup(JSON.parse(text));
      const copies = cards.reduce((sum, card) => sum + card.count, 0);
      setPendingFile({ text, cards: cards.length, copies });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not read that file.");
    }
  }

  async function restore() {
    if (!pendingFile) return;
    const result = await importCollection(pendingFile.text);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setPendingFile(null);
    setMessage(`Replaced this account's collection with ${result.data.cards} cards.`);
  }

  return (
    <>
      <PageHeader
        eyebrow="This account"
        title="Backup"
        lede="A JSON file of your counts and storage notes. The catalog stays in the app."
      />
      <div className="panel stack">
        <button type="button" className="button primary" onClick={() => void download()}>
          Download collection
        </button>
        <label>
          Choose a backup to restore
          <input
            className="file"
            type="file"
            accept="application/json,.json"
            onChange={(event) => void chooseFile(event.target.files?.[0])}
          />
        </label>
        {pendingFile ? (
          <div className="stack">
            <p>
              This file has {pendingFile.cards} cards and {pendingFile.copies} copies. Restoring replaces what this
              account has stored.
            </p>
            <button type="button" className="button primary" onClick={() => void restore()}>
              Replace collection
            </button>
          </div>
        ) : null}
        {message ? <p className="ok">{message}</p> : null}
        {error ? <p className="error">{error}</p> : null}
      </div>
    </>
  );
}
