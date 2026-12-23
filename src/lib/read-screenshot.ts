"use client";

/** Works on a payment screenshot in the browser: makes a small copy to send, and reads its text. */

const OCR_FILES = "/ocr/v7"; // filled by scripts/copy-ocr.mjs
export const MAX_SCREENSHOT_BYTES = 290_000; // the database takes 300,000

async function openImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("empty picture");
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function draw(image: HTMLImageElement, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { canvas, ctx };
}

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no picture"))), "image/jpeg", quality));

/** A JPEG small enough to store. Redrawing also drops hidden details such as where a photo was taken. */
export async function shrinkScreenshot(file: File): Promise<Blob> {
  const image = await openImage(file);
  let scale = Math.min(1, 1080 / image.naturalWidth, 2400 / image.naturalHeight);
  for (let tries = 0; tries < 6; tries++) {
    const { canvas } = draw(image, scale);
    for (const quality of [0.75, 0.55]) {
      const blob = await toJpeg(canvas, quality);
      if (blob.size <= MAX_SCREENSHOT_BYTES) return blob;
    }
    scale *= 0.75;
  }
  throw new Error("picture too big");
}

/** Dark text on white in shades of grey reads best, so dark-mode screenshots are turned around. */
function prepareForReading(image: HTMLImageElement) {
  const scale = Math.min(1400 / image.naturalWidth, 3600 / image.naturalHeight, 3);
  const { canvas, ctx } = draw(image, scale);
  const picture = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = picture.data;
  let total = 0;
  for (let i = 0; i < d.length; i += 4) {
    const grey = 0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!;
    d[i] = d[i + 1] = d[i + 2] = grey;
    total += grey;
  }
  if (total / (d.length / 4) < 110) {
    for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = 255 - d[i]!;
  }
  ctx.putImageData(picture, 0, 0);
  return canvas;
}

/** The text in the picture. Runs on this device; the first use downloads about 7 MB from our own site. */
export async function readText(file: File): Promise<string> {
  const { createWorker, OEM } = await import("tesseract.js");
  const files = new URL(OCR_FILES, window.location.origin).href;
  const worker = await createWorker("eng", OEM.LSTM_ONLY, {
    workerPath: `${files}/worker.min.js`,
    corePath: files,
    langPath: files,
    workerBlobURL: false,
  });
  try {
    return (await worker.recognize(prepareForReading(await openImage(file)))).data.text;
  } finally {
    await worker.terminate();
  }
}
