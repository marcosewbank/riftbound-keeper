import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { dHashFromRgba } from "../src/lib/dhash";
import type { CatalogFile } from "../src/lib/types";

export const CATALOG_PATH = path.join(process.cwd(), "data", "catalog.json");
export const HASH_IMAGE_WIDTH = 360;
const USER_AGENT = "riftbound-keeper-seed/1.0";

export function hashRequestUrl(imageUrl: string): string {
  const url = new URL(imageUrl);
  url.searchParams.set("w", String(HASH_IMAGE_WIDTH));
  url.searchParams.set("fit", "max");
  return url.toString();
}

export async function dHashImageBytes(bytes: Buffer): Promise<string> {
  const { data, info } = await sharp(bytes)
    .rotate()
    .toColourspace("srgb")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.channels !== 4) {
    throw new Error(`Expected 4 channels, got ${info.channels}`);
  }
  return dHashFromRgba(data, info.width, info.height);
}

export async function fetchImage(url: string): Promise<Buffer> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { "user-agent": USER_AGENT, accept: "image/png,image/jpeg,image/webp,*/*" },
        signal: AbortSignal.timeout(45_000),
      });
      if (response.status === 400 || response.status === 401 || response.status === 403 || response.status === 404) {
        throw new Error(`HTTP ${response.status}`);
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length < 32) throw new Error("Empty image");
      return bytes;
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : "";
      if (/HTTP 40[0134]/.test(message)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Image download failed");
}

export async function readCatalog(): Promise<CatalogFile> {
  const raw = await readFile(CATALOG_PATH, "utf8");
  return JSON.parse(raw) as CatalogFile;
}

export async function writeCatalog(catalog: CatalogFile): Promise<void> {
  await mkdir(path.dirname(CATALOG_PATH), { recursive: true });
  await writeFile(CATALOG_PATH, `${JSON.stringify(catalog, null, 2)}\n`);
}

let writeTail: Promise<void> = Promise.resolve();

export function queueCatalogWrite(catalog: CatalogFile): Promise<void> {
  writeTail = writeTail.then(() => writeCatalog(catalog));
  return writeTail;
}

export async function mapPool<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  async function run(): Promise<void> {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index], index);
    }
  }
  const workers = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: workers }, () => run()));
  return results;
}
