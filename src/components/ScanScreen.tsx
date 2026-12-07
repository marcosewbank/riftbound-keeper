"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { addCollectionCopies, loadEntry } from "@/app/actions/collection";
import { CardImage } from "@/components/CardImage";
import { CountStepper } from "@/components/CountStepper";
import { SelectedCardHeading } from "@/components/SelectedCardHeading";
import { cards, hashedCardCount } from "@/lib/catalog";
import { dHashFromRgba } from "@/lib/dhash";
import { mapCoverCrop, type Box } from "@/lib/frame";
import { defaultGuide, resizeCardGuide, type GuideHandle, type GuideRect } from "@/lib/guide";
import { CANDIDATE_COUNT, closenessLabel, rankByHash, type RankedCard } from "@/lib/match";
import { MAX_ADD } from "@/lib/backup";

const GUIDE_KEY = "riftbound-keeper-guide";
const PORTRAIT_ASPECT = 744 / 1039;
const LANDSCAPE_ASPECT = 1039 / 744;
const HANDLES: GuideHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

type SavedGuide = { x: number; y: number; w: number };
type SavedGuides = { portrait?: SavedGuide; landscape?: SavedGuide };

function readGuides(): SavedGuides {
  try {
    const parsed = JSON.parse(localStorage.getItem(GUIDE_KEY) ?? "") as SavedGuides;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeGuides(next: SavedGuides) {
  try {
    localStorage.setItem(GUIDE_KEY, JSON.stringify(next));
  } catch {
    // The frame still stays where he put it for this visit.
  }
}

export function ScanScreen() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const guideRef = useRef<GuideRect | null>(null);
  const dragging = useRef(false);
  const [landscape, setLandscape] = useState(false);
  const [guide, setGuide] = useState<GuideRect | null>(null);
  const [cameraError, setCameraError] = useState("");
  const [ready, setReady] = useState(false);
  const [working, setWorking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState("");
  const [candidates, setCandidates] = useState<RankedCard[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [ownedCount, setOwnedCount] = useState<number | null>(null);
  const [quantityReady, setQuantityReady] = useState(false);
  const quantityRequest = useRef(0);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const place = () => {
      if (dragging.current) return;
      const bounds = { width: stage.clientWidth, height: stage.clientHeight };
      if (bounds.width < 2 || bounds.height < 2) return;
      const aspect = landscape ? LANDSCAPE_ASPECT : PORTRAIT_ASPECT;
      const saved = landscape ? readGuides().landscape : readGuides().portrait;
      const next = saved
        ? resizeCardGuide(
            {
              left: saved.x * bounds.width,
              top: saved.y * bounds.height,
              width: saved.w * bounds.width,
              height: (saved.w * bounds.width) / aspect,
            },
            0,
            0,
            "e",
            aspect,
            bounds,
          )
        : defaultGuide(bounds, aspect);
      guideRef.current = next;
      setGuide(next);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [landscape]);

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

  function rememberGuide(next: GuideRect) {
    const stage = stageRef.current;
    if (!stage || stage.clientWidth < 2 || stage.clientHeight < 2) return;
    const saved = readGuides();
    const norm = { x: next.left / stage.clientWidth, y: next.top / stage.clientHeight, w: next.width / stage.clientWidth };
    writeGuides(landscape ? { ...saved, landscape: norm } : { ...saved, portrait: norm });
  }

  function dragGuide(event: ReactPointerEvent<HTMLElement>, handle: GuideHandle) {
    const stage = stageRef.current;
    const current = guideRef.current;
    if (!stage || !current) return;
    event.preventDefault();
    event.stopPropagation();
    const bounds = { width: stage.clientWidth, height: stage.clientHeight };
    const aspect = landscape ? LANDSCAPE_ASPECT : PORTRAIT_ASPECT;
    const startX = event.clientX;
    const startY = event.clientY;
    const start = current;
    const target = event.currentTarget;
    dragging.current = true;
    target.setPointerCapture(event.pointerId);
    const move = (ev: PointerEvent) => {
      const next = resizeCardGuide(start, ev.clientX - startX, ev.clientY - startY, handle, aspect, bounds);
      guideRef.current = next;
      setGuide(next);
    };
    const end = (ev: PointerEvent) => {
      dragging.current = false;
      const next = resizeCardGuide(start, ev.clientX - startX, ev.clientY - startY, handle, aspect, bounds);
      guideRef.current = next;
      setGuide(next);
      rememberGuide(next);
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", end);
      target.removeEventListener("pointercancel", end);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", end);
    target.addEventListener("pointercancel", end);
  }

  function closePanel() {
    quantityRequest.current += 1;
    setPreview("");
    setCandidates([]);
    setSelectedId(null);
    setQuantity(1);
    setOwnedCount(null);
    setQuantityReady(false);
    setError("");
    setSaving(false);
  }

  function chooseCandidate(id: string) {
    const request = ++quantityRequest.current;
    setSelectedId(id);
    setOwnedCount(null);
    setQuantity(1);
    setQuantityReady(false);
    setError("");
    void loadEntry(id).then((result) => {
      if (quantityRequest.current !== request) return;
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setOwnedCount(result.data.entry?.count ?? 0);
      setQuantity(1);
      setQuantityReady(true);
    });
  }

  async function capture() {
    const video = videoRef.current;
    const frame = frameRef.current;
    if (!video || !frame || !ready || working) return;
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
    quantityRequest.current += 1;
    setSelectedId(null);
    setQuantity(1);
    setOwnedCount(null);
    setQuantityReady(false);
    setWorking(false);
  }

  async function confirmSelected() {
    if (!selectedId || saving || !quantityReady) return;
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

  const captureRef = useRef(capture);
  useEffect(() => {
    captureRef.current = capture;
  });
  useEffect(() => {
    const onCapture = () => {
      void captureRef.current();
    };
    window.addEventListener("riftbound-capture", onCapture);
    return () => window.removeEventListener("riftbound-capture", onCapture);
  }, []);

  const selected = candidates.find((item) => item.card.id === selectedId) ?? null;
  const hashed = hashedCardCount();

  return (
    <div className="scan">
      <div className="stage" ref={stageRef}>
        <video ref={videoRef} playsInline muted autoPlay />
        {guide ? (
          <div
            ref={frameRef}
            className="frame"
            style={{ left: guide.left, top: guide.top, width: guide.width, height: guide.height }}
            onPointerDown={(event) => dragGuide(event, "move")}
          >
            <span />
            <span />
            <span />
            <span />
            {HANDLES.map((handle) => (
              <button
                key={handle}
                type="button"
                className={`frame-handle ${handle}`}
                aria-label={`Resize ${handle}`}
                onPointerDown={(event) => dragGuide(event, handle)}
              />
            ))}
          </div>
        ) : null}
      </div>
      <div className="scan-top">
        <button
          type="button"
          className="button scan-chip"
          onClick={() => {
            if (guide) rememberGuide(guide);
            setLandscape((value) => !value);
          }}
        >
          {landscape ? "Upright card" : "Battlefield"}
        </button>
        <p className="scan-count">{hashed} of {cards.length} prints have a fingerprint</p>
      </div>
      <div className={preview ? "scan-dock raised" : "scan-dock"}>
        {cameraError ? (
          <p className="error scan-note">
            {cameraError} <Link href="/catalog">Open the catalog</Link>
          </p>
        ) : null}
        {preview ? (
          <div className="scan-sheet">
            <div className="sheet-head">
              {selected ? (
                <SelectedCardHeading
                  name={selected.card.name}
                  image={selected.card.image}
                  landscape={selected.card.orientation === "landscape"}
                />
              ) : (
                <p>Pick the card</p>
              )}
              <button type="button" className="sheet-close" onClick={closePanel} aria-label="Close without saving">
                ×
              </button>
            </div>
            {selected ? (
              <>
                {quantityReady && ownedCount !== null ? (
                  <>
                    <p className="owned-line">You have {ownedCount}</p>
                    <p className="sheet-label">Copies to add</p>
                    <CountStepper label="Copies to add" value={quantity} min={1} max={MAX_ADD} onChange={setQuantity} />
                  </>
                ) : (
                  <p className="muted">Checking your copies…</p>
                )}
                <button type="button" className="button primary" onClick={() => void confirmSelected()} disabled={saving || !quantityReady}>
                  {saving ? "Saving…" : "Confirm"}
                </button>
              </>
            ) : (
              <div className="stack">
                {candidates.map((item) => (
                  <button key={item.card.id} type="button" className="candidate" onClick={() => chooseCandidate(item.card.id)}>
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
            {error ? <p className="error scan-note">{error}</p> : null}
            <p className="scan-note">
              {notice || "Drag the frame, or its edges, until the card fits. The blue button takes the photo."}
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
