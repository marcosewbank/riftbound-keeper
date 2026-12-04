export type Box = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type Crop = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/**
 * Map a guide drawn over a video back to source pixels.
 * `contain` letterboxes. `cover` crops. Both are centered.
 * The scale is uniform, so the card is not stretched to the guide.
 */
export function mapFittedCrop(
  fit: "contain" | "cover",
  video: { width: number; height: number },
  element: Box,
  frame: Box,
): Crop | null {
  if (video.width < 2 || video.height < 2 || element.width < 2 || element.height < 2) {
    return null;
  }
  const scale =
    fit === "cover"
      ? Math.max(element.width / video.width, element.height / video.height)
      : Math.min(element.width / video.width, element.height / video.height);
  const padX = (element.width - video.width * scale) / 2;
  const padY = (element.height - video.height * scale) / 2;
  return clampCrop(
    {
      x: (frame.left - element.left - padX) / scale,
      y: (frame.top - element.top - padY) / scale,
      width: frame.width / scale,
      height: frame.height / scale,
    },
    video.width,
    video.height,
  );
}

/** Map a frame drawn over an object-fit:cover video back to source pixels. */
export function mapCoverCrop(
  video: { width: number; height: number },
  element: Box,
  frame: Box,
): Crop | null {
  return mapFittedCrop("cover", video, element, frame);
}

/** Map a frame drawn over an object-fit:contain video back to source pixels. */
export function mapContainCrop(
  video: { width: number; height: number },
  element: Box,
  frame: Box,
): Crop | null {
  return mapFittedCrop("contain", video, element, frame);
}

export function clampCrop(crop: Crop, videoWidth: number, videoHeight: number): Crop | null {
  let { x, y, width, height } = crop;
  if (x < 0) {
    width += x;
    x = 0;
  }
  if (y < 0) {
    height += y;
    y = 0;
  }
  if (x + width > videoWidth) width = videoWidth - x;
  if (y + height > videoHeight) height = videoHeight - y;
  if (width < 8 || height < 8) return null;
  return { x, y, width, height };
}
