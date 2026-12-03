export const DHASH_SIZE = 16;
export const DHASH_BITS = DHASH_SIZE * DHASH_SIZE;

const POPCOUNT = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];

export function hammingHex(left: string, right: string): number {
  if (left.length !== right.length || left.length === 0) {
    throw new Error("Hashes must be the same non-empty length");
  }
  let distance = 0;
  for (let index = 0; index < left.length; index += 1) {
    const a = Number.parseInt(left[index], 16);
    const b = Number.parseInt(right[index], 16);
    if (Number.isNaN(a) || Number.isNaN(b)) {
      throw new Error("Hash is not hexadecimal");
    }
    distance += POPCOUNT[a ^ b];
  }
  return distance;
}

function boxDownsample(
  source: Float32Array,
  sourceWidth: number,
  sourceHeight: number,
  destWidth: number,
  destHeight: number,
): Float32Array {
  const dest = new Float32Array(destWidth * destHeight);
  for (let y = 0; y < destHeight; y += 1) {
    const y0 = Math.floor((y * sourceHeight) / destHeight);
    const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * sourceHeight) / destHeight));
    for (let x = 0; x < destWidth; x += 1) {
      const x0 = Math.floor((x * sourceWidth) / destWidth);
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * sourceWidth) / destWidth));
      let sum = 0;
      let count = 0;
      for (let yy = y0; yy < y1; yy += 1) {
        const row = yy * sourceWidth;
        for (let xx = x0; xx < x1; xx += 1) {
          sum += source[row + xx];
          count += 1;
        }
      }
      dest[y * destWidth + x] = sum / count;
    }
  }
  return dest;
}

/** 16×16 difference hash of RGBA pixels. Same function runs in the browser and in the seed script. */
export function dHashFromRgba(
  pixels: ArrayLike<number>,
  width: number,
  height: number,
): string {
  if (width < 2 || height < 1) {
    throw new Error("Image is too small to fingerprint");
  }
  const gray = new Float32Array(width * height);
  for (let index = 0, pixel = 0; index < gray.length; index += 1, pixel += 4) {
    gray[index] = pixels[pixel] * 0.299 + pixels[pixel + 1] * 0.587 + pixels[pixel + 2] * 0.114;
  }
  const sampleWidth = DHASH_SIZE + 1;
  const sampleHeight = DHASH_SIZE;
  const small = boxDownsample(gray, width, height, sampleWidth, sampleHeight);
  const bytes = new Uint8Array(DHASH_BITS / 8);
  let bit = 0;
  for (let y = 0; y < sampleHeight; y += 1) {
    const row = y * sampleWidth;
    for (let x = 0; x < DHASH_SIZE; x += 1) {
      if (small[row + x] < small[row + x + 1]) {
        bytes[bit >> 3] |= 1 << (7 - (bit & 7));
      }
      bit += 1;
    }
  }
  let hex = "";
  for (let index = 0; index < bytes.length; index += 1) {
    hex += bytes[index].toString(16).padStart(2, "0");
  }
  return hex;
}
