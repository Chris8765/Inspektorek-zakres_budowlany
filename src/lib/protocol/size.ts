import { PHOTO_BUDGET_BYTES } from "./constants";
import { dataUrlBytes, recompress } from "./images";
import type { Photo, ProtocolData } from "./types";

export function allPhotos(data: ProtocolData): Photo[] {
  const out: Photo[] = [];
  if (data.building.photo) out.push(data.building.photo);
  if (data.inspection.signature) out.push(data.inspection.signature);
  out.push(...data.inspection.attachments);
  for (const item of data.items) out.push(...item.photos);
  return out;
}

export function photosBytes(photos: Photo[]): number {
  return photos.reduce((sum, p) => sum + dataUrlBytes(p.data), 0);
}

/** Estimated size of the exported file: all images plus a fixed allowance for text and fonts. */
export const TEXT_ALLOWANCE_BYTES = 200 * 1024;

export function estimateBytes(data: ProtocolData): number {
  return photosBytes(allPhotos(data)) + TEXT_ALLOWANCE_BYTES;
}

export function replacePhotos(data: ProtocolData, map: Map<string, Photo>): ProtocolData {
  const swap = (p: Photo) => map.get(p.id) ?? p;
  return {
    building: { ...data.building, photo: data.building.photo ? swap(data.building.photo) : null },
    inspection: {
      ...data.inspection,
      signature: data.inspection.signature ? swap(data.inspection.signature) : null,
      attachments: data.inspection.attachments.map(swap),
    },
    items: data.items.map((i) => ({ ...i, photos: i.photos.map(swap) })),
  };
}

export const SQUEEZE_LEVELS: { maxDim: number; quality: number }[] = [
  { maxDim: 1400, quality: 0.7 },
  { maxDim: 1200, quality: 0.6 },
  { maxDim: 1000, quality: 0.52 },
  { maxDim: 850, quality: 0.45 },
  { maxDim: 700, quality: 0.4 },
  { maxDim: 560, quality: 0.35 },
  { maxDim: 440, quality: 0.3 },
];

/**
 * Tightens compression step by step until the photos fit the budget.
 * Returns the replaced photos (by id) and whether the budget was met.
 */
export async function squeezeToBudget(
  data: ProtocolData,
  budget = PHOTO_BUDGET_BYTES,
): Promise<{ replaced: Map<string, Photo>; fits: boolean }> {
  const replaced = new Map<string, Photo>();
  let photos = allPhotos(data);
  for (const level of SQUEEZE_LEVELS) {
    if (photosBytes(photos) <= budget) break;
    const next: Photo[] = [];
    for (const p of photos) {
      const r = await recompress(p, level.maxDim, level.quality);
      if (r !== p) replaced.set(p.id, r);
      next.push(r);
    }
    photos = next;
  }
  return { replaced, fits: photosBytes(photos) <= budget };
}

export function formatMb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}
