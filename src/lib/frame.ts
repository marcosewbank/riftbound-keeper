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

/** Map a frame drawn over an object-fit:cover video back to source pixels. */
export function mapCoverCrop(
  video: { width: number; height: number },
  element: Box,
  frame: Box,
): Crop | null {
  if (video.width < 2 || video.height < 2 || element.width < 2 || element.height < 2) {
    return null;
  }
  const scale = Math.max(element.width / video.width, element.height / video.height);
  const offsetX = (video.width * scale - element.width) / 2;
  const offsetY = (video.height * scale - element.height) / 2;
  return clampCrop(
    {
      x: (frame.left - element.left + offsetX) / scale,
      y: (frame.top - element.top + offsetY) / scale,
      width: frame.width / scale,
      height: frame.height / scale,
    },
    video.width,
    video.height,
  );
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
