import type { Photo } from "./types";

export function dataUrlBytes(dataUrl: string): number {
  const i = dataUrl.indexOf(",");
  return Math.floor(((dataUrl.length - i - 1) * 3) / 4);
}

export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const bin = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Nie udało się wczytać obrazu"));
    img.src = src;
  });
}

function drawToJpeg(
  source: CanvasImageSource,
  sw: number,
  sh: number,
  maxDim: number,
  quality: number,
): { data: string; w: number; h: number } {
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Brak obsługi canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(source, 0, 0, w, h);
  return { data: canvas.toDataURL("image/jpeg", quality), w, h };
}

export async function compressSource(src: string, maxDim: number, quality: number) {
  const img = await loadImage(src);
  return drawToJpeg(img, img.naturalWidth, img.naturalHeight, maxDim, quality);
}

/** Compresses an image file with Canvas before it is stored. */
export async function fileToPhoto(file: File, maxDim = 1600, quality = 0.8): Promise<Photo> {
  const url = URL.createObjectURL(file);
  try {
    const out = await compressSource(url, maxDim, quality);
    return { id: crypto.randomUUID(), ...out };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Re-compresses a stored photo; keeps the original when the result is not smaller. */
export async function recompress(photo: Photo, maxDim: number, quality: number): Promise<Photo> {
  const out = await compressSource(photo.data, maxDim, quality);
  if (out.data.length >= photo.data.length) return photo;
  return { ...photo, ...out };
}

/** Renders each page of a PDF attachment to a compressed JPEG. */
export async function pdfFileToPhotos(file: File): Promise<Photo[]> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const photos: Photo[] = [];
  const count = pdf.numPages;
  for (let n = 1; n <= count; n++) {
    const page = await pdf.getPage(n);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Brak obsługi canvas");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    const out = drawToJpeg(canvas, canvas.width, canvas.height, 1600, 0.75);
    photos.push({ id: crypto.randomUUID(), ...out });
  }
  return photos;
}
