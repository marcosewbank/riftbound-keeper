export type GuideRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type GuideHandle = "move" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

export type GuideBounds = {
  width: number;
  height: number;
};

const MIN_WIDTH = 88;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Move or resize a card-shaped guide. Width divided by height stays `aspect`. */
export function resizeCardGuide(
  start: GuideRect,
  dx: number,
  dy: number,
  handle: GuideHandle,
  aspect: number,
  bounds: GuideBounds,
): GuideRect {
  if (bounds.width < 2 || bounds.height < 2 || aspect <= 0) return start;
  if (handle === "move") {
    return {
      left: clamp(start.left + dx, 0, Math.max(0, bounds.width - start.width)),
      top: clamp(start.top + dy, 0, Math.max(0, bounds.height - start.height)),
      width: start.width,
      height: start.height,
    };
  }
  const moveL = handle.includes("w");
  const moveR = handle.includes("e");
  const moveT = handle.includes("n");
  const moveB = handle.includes("s");
  const dw = moveR ? dx : moveL ? -dx : 0;
  const dh = moveB ? dy : moveT ? -dy : 0;
  const fromHeight = dh * aspect;
  const delta = moveL || moveR ? (moveT || moveB ? (dw + fromHeight) / 2 : dw) : fromHeight;
  let width = start.width + delta;
  let height = width / aspect;
  const minWidth = Math.min(MIN_WIDTH, bounds.width, bounds.height * aspect);
  if (width < minWidth) {
    width = minWidth;
    height = width / aspect;
  }
  if (height > bounds.height) {
    height = bounds.height;
    width = height * aspect;
  }
  if (width > bounds.width) {
    width = bounds.width;
    height = width / aspect;
  }
  let left = start.left;
  let top = start.top;
  if (moveL) left = start.left + start.width - width;
  else if (!moveR) left = start.left + (start.width - width) / 2;
  if (moveT) top = start.top + start.height - height;
  else if (!moveB) top = start.top + (start.height - height) / 2;
  return {
    left: clamp(left, 0, Math.max(0, bounds.width - width)),
    top: clamp(top, 0, Math.max(0, bounds.height - height)),
    width,
    height,
  };
}

export function defaultGuide(bounds: GuideBounds, aspect: number): GuideRect {
  let width = bounds.width * 0.7;
  let height = width / aspect;
  if (height > bounds.height * 0.7) {
    height = bounds.height * 0.7;
    width = height * aspect;
  }
  return resizeCardGuide(
    {
      left: (bounds.width - width) / 2,
      top: (bounds.height - height) / 2,
      width,
      height,
    },
    0,
    0,
    "move",
    aspect,
    bounds,
  );
}
