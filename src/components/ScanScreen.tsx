"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { addCollectionCopies } from "@/app/actions/collection";
import { CardImage } from "@/components/CardImage";
import { CountStepper } from "@/components/CountStepper";
import { cards, hashedCardCount } from "@/lib/catalog";
import { dHashFromRgba } from "@/lib/dhash";
import { mapContainCrop, type Box } from "@/lib/frame";
import { CANDIDATE_COUNT, closenessLabel, isClearMatch, rankByHash, type RankedCard } from "@/lib/match";
import { MAX_ADD } from "@/lib/backup";

export function ScanScreen() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [landscape, setLandscape] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [ready, setReady] = useState(false);
  const [working, setWorking] = useState(false);
  const [preview, setPreview] = useState("");
  const [candidates, setCandidates] = useState<RankedCard[]>([]);
  const [clearMatch, setClearMatch] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const video = videoRef.current;
    const stage = stageRef.current;
    let stream: MediaStream | null = null;
    const fitStage = () => {
      if (!video || !stage || video.videoWidth < 2 || video.videoHeight < 2) return;
      stage.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
    };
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
        video.addEventListener("loadedmetadata", fitStage);
        video.addEventListener("resize", fitStage);
        return video.play();
      })
      .then(() => {
        if (cancelled) return;
        fitStage();
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setCameraError("Camera permission was blocked. You can still add cards from the catalog.");
      });
    return () => {
      cancelled = true;
      video.removeEventListener("loadedmetadata", fitStage);
      video.removeEventListener("resize", fitStage);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function reset() {
    setPreview("");
    setCandidates([]);
    setClearMatch(false);
    setSelectedId(null);
    setQuantity(1);
    setMessage("");
    setError("");
  }

  async function capture() {
    const video = videoRef.current;
    const frame = frameRef.current;
    if (!video || !frame) return;
    setWorking(true);
    setError("");
    setMessage("");
    const crop = mapContainCrop(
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
    const clear = isClearMatch(ranked);
    setPreview(canvas.toDataURL("image/jpeg", 0.72));
    setCandidates(ranked.slice(0, CANDIDATE_COUNT));
    setClearMatch(clear);
    setSelectedId(clear ? (ranked[0]?.card.id ?? null) : null);
    setQuantity(1);
    setWorking(false);
  }

  async function addSelected() {
    if (!selectedId) return;
    setError("");
    const result = await addCollectionCopies(selectedId, quantity);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    const card = cards.find((item) => item.id === selectedId);
    setMessage(`Added ${quantity} · ${card?.name ?? selectedId}. You now have ${result.data.count}.`);
  }

  const selected = candidates.find((item) => item.card.id === selectedId) ?? null;
  const hashed = hashedCardCount();

  return (
    <div className="scan">
      <div className="stage" ref={stageRef}>
        <video ref={videoRef} playsInline muted autoPlay />
        <div ref={frameRef} className={landscape ? "frame landscape" : "frame"} aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>
      <div className="scan-sheet">
        <div className="split">
          <button type="button" className="button" onClick={() => setLandscape((value) => !value)}>
            {landscape ? "Upright card" : "Battlefield"}
          </button>
          <p className="muted">{hashed} of {cards.length} prints have a fingerprint</p>
        </div>
        {cameraError ? (
          <p className="error">
            {cameraError} <Link href="/catalog">Open the catalog</Link>
          </p>
        ) : (
          <button type="button" className="shutter" onClick={() => void capture()} disabled={!ready || working} aria-label="Capture card">
            {working ? "…" : ""}
          </button>
        )}
        {preview ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="preview" src={preview} alt="The captured card" />
            {clearMatch && selected ? (
              <p>This looks like {selected.card.name}{selected.card.subtitle ? `, ${selected.card.subtitle}` : ""}.</p>
            ) : (
              <p>Not a confident match. Pick the card if you see it.</p>
            )}
            {selected ? (
              <>
                <CardImage src={selected.card.image} alt="" sizes="160px" landscape={selected.card.orientation === "landscape"} />
                <p>
                  {selected.card.name} · {selected.card.cardCode}
                </p>
                <CountStepper label="Copies to add" value={quantity} min={1} max={MAX_ADD} onChange={setQuantity} />
                <button type="button" className="button primary" onClick={() => void addSelected()}>
                  Add to collection
                </button>
                {clearMatch ? (
                  <button type="button" className="button" onClick={() => setSelectedId(null)}>
                    Choose a different card
                  </button>
                ) : null}
              </>
            ) : null}
            {!selected || !clearMatch ? (
              <div className="stack">
                {candidates.map((item) => (
                  <button key={item.card.id} type="button" className="candidate" onClick={() => setSelectedId(item.card.id)}>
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
            ) : null}
            <button type="button" className="button" onClick={reset}>
              Scan another
            </button>
          </>
        ) : (
          <p className="muted">Put one whole card inside the guides, then capture. A close match is filed for you. Anything less, you confirm.</p>
        )}
        {message ? <p className="ok">{message}</p> : null}
        {error ? <p className="error">{error}</p> : null}
      </div>
    </div>
  );
}

function boxOf(element: HTMLElement): Box {
  const rect = element.getBoundingClientRect();
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}
