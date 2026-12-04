"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { addCollectionCopies } from "@/app/actions/collection";
import { CardImage } from "@/components/CardImage";
import { CountStepper } from "@/components/CountStepper";
import { cards, hashedCardCount } from "@/lib/catalog";
import { dHashFromRgba } from "@/lib/dhash";
import { mapCoverCrop, type Box } from "@/lib/frame";
import { CANDIDATE_COUNT, closenessLabel, rankByHash, type RankedCard } from "@/lib/match";
import { MAX_ADD } from "@/lib/backup";

const GUIDE_KEY = "riftbound-keeper-guide-scale";

function clampGuide(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(1, Math.max(0.4, value));
}

function readGuideScale(): number {
  try {
    return clampGuide(Number(localStorage.getItem(GUIDE_KEY)));
  } catch {
    return 1;
  }
}

export function ScanScreen() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [landscape, setLandscape] = useState(false);
  const [guideScale, setGuideScale] = useState(1);
  const [cameraError, setCameraError] = useState("");
  const [ready, setReady] = useState(false);
  const [working, setWorking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState("");
  const [candidates, setCandidates] = useState<RankedCard[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setGuideScale(readGuideScale());
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    let stream: MediaStream | null = null;
    if (!video || !navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
      const message = !window.isSecureContext
        ? "The camera needs HTTPS, or localhost. The catalog still works."
        : "This browser has no camera. Add the card from the catalog instead.";
      const timer = window.setTimeout(() => setCameraError(message), 0);
      return () => window.clearTimeout(timer);
    }
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      })
      .then((next) => {
        if (cancelled) {
          next.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = next;
        video.srcObject = next;
        return video.play();
      })
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch(() => {
        if (!cancelled) setCameraError("Camera permission was blocked. You can still add cards from the catalog.");
      });
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function rememberGuide(next: number) {
    const scale = clampGuide(next);
    setGuideScale(scale);
    try {
      localStorage.setItem(GUIDE_KEY, String(scale));
    } catch {
      // The frame still changes for this visit when storage is blocked.
    }
  }

  function closePanel() {
    setPreview("");
    setCandidates([]);
    setSelectedId(null);
    setQuantity(1);
    setError("");
    setSaving(false);
  }

  async function capture() {
    const video = videoRef.current;
    const frame = frameRef.current;
    if (!video || !frame) return;
    setWorking(true);
    setError("");
    setNotice("");
    const crop = mapCoverCrop(
      { width: video.videoWidth, height: video.videoHeight },
      boxOf(video),
      boxOf(frame),
    );
    if (!crop) {
      setWorking(false);
      setError("Line the card up inside the frame, then try again.");
      return;
    }
    const longest = Math.max(crop.width, crop.height);
    const scale = longest > 720 ? 720 / longest : 1;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(crop.width * scale));
    canvas.height = Math.max(1, Math.round(crop.height * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) {
      setWorking(false);
      return;
    }
    context.drawImage(video, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    // The guide is the card. Hash that crop only, at the guide's own aspect
    // ratio, and compare it with the official card images. Hands, the table,
    // and glare outside the guide stay out of the fingerprint. Nothing is uploaded.
    const hash = dHashFromRgba(image.data, image.width, image.height);
    const ranked = rankByHash(hash, cards);
    setPreview(canvas.toDataURL("image/jpeg", 0.72));
    setCandidates(ranked.slice(0, CANDIDATE_COUNT));
    setSelectedId(null);
    setQuantity(1);
    setWorking(false);
  }

  async function confirmSelected() {
    if (!selectedId || saving) return;
    setSaving(true);
    setError("");
    const result = await addCollectionCopies(selectedId, quantity);
    if (!result.ok) {
      setSaving(false);
      setError(result.message);
      return;
    }
    const card = cards.find((item) => item.id === selectedId);
    setNotice(`Added ${quantity} · ${card?.name ?? selectedId}. You now have ${result.data.count}.`);
    closePanel();
  }

  const selected = candidates.find((item) => item.card.id === selectedId) ?? null;
  const hashed = hashedCardCount();

  return (
    <div className="scan">
      <div className="stage">
        <video ref={videoRef} playsInline muted autoPlay />
        <div
          ref={frameRef}
          className={landscape ? "frame landscape" : "frame"}
          style={{ "--guide-scale": String(guideScale) } as CSSProperties}
          aria-hidden="true"
        >
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>
      <div className="scan-top">
        <button type="button" className="button scan-chip" onClick={() => setLandscape((value) => !value)}>
          {landscape ? "Upright card" : "Battlefield"}
        </button>
        <p className="scan-count">{hashed} of {cards.length} prints have a fingerprint</p>
      </div>
      <div className={preview ? "scan-dock raised" : "scan-dock"}>
        {cameraError ? (
          <p className="error scan-note">
            {cameraError} <Link href="/catalog">Open the catalog</Link>
          </p>
        ) : (
          <button type="button" className="shutter" onClick={() => void capture()} disabled={!ready || working} aria-label="Capture card">
            {working ? "…" : ""}
          </button>
        )}
        {preview ? (
          <div className="scan-sheet">
            <div className="sheet-head">
              <p>{selected ? selected.card.name : "Pick the card"}</p>
              <button type="button" className="sheet-close" onClick={closePanel} aria-label="Close without saving">
                ×
              </button>
            </div>
            {selected ? (
              <>
                <CountStepper label="Copies to add" value={quantity} min={1} max={MAX_ADD} onChange={setQuantity} />
                <button type="button" className="button primary" onClick={() => void confirmSelected()} disabled={saving}>
                  {saving ? "Saving…" : "Confirm"}
                </button>
              </>
            ) : (
              <div className="stack">
                {candidates.map((item) => (
                  <button key={item.card.id} type="button" className="candidate" onClick={() => { setSelectedId(item.card.id); setQuantity(1); }}>
                    <CardImage src={item.card.image} alt="" sizes="64px" landscape={item.card.orientation === "landscape"} />
                    <span>
                      <strong>{item.card.name}</strong>
                      <p className="muted">{item.card.cardCode}</p>
                    </span>
                    <span>
                      {closenessLabel(item.distance)}
                      <p className="muted">{item.distance} bits</p>
                    </span>
                  </button>
                ))}
                {candidates.length === 0 ? <p>No fingerprints are available to compare. Add the card from the catalog.</p> : null}
              </div>
            )}
            {error ? <p className="error">{error}</p> : null}
          </div>
        ) : !cameraError ? (
          <>
            <label className="guide-size">
              Frame
              <input
                type="range"
                min={40}
                max={100}
                value={Math.round(guideScale * 100)}
                aria-label="Card guide size"
                onChange={(event) => rememberGuide(Number(event.target.value) / 100)}
              />
            </label>
            {error ? <p className="error scan-note">{error}</p> : null}
            <p className="scan-note">
              {notice || "Size the frame, then slide a card through it. A photo asks you to confirm before it is saved."}
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
}

function boxOf(element: HTMLElement): Box {
  const rect = element.getBoundingClientRect();
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}
