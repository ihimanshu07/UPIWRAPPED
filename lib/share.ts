import { toPng } from 'html-to-image';
import { colors } from './design-tokens';

/**
 * Card -> 1080x1920 PNG -> Web Share sheet (or a download).
 *
 * Everything happens on a local canvas. Nothing is uploaded: the blob goes
 * straight to the OS share sheet or to a download link.
 */

export const EXPORT_WIDTH = 1080;
export const EXPORT_HEIGHT = 1920;

/** Lets the browser paint pending style changes before we snapshot. */
export function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

/**
 * Renders `node` and letterboxes it into an exact 1080x1920 canvas, so the
 * output is always a story-shaped image whatever the device's aspect ratio is.
 */
export async function cardToBlob(node: HTMLElement): Promise<Blob> {
  const width = node.offsetWidth || 420;
  const height = node.offsetHeight || 746;

  const dataUrl = await toPng(node, {
    backgroundColor: colors.ink,
    width,
    height,
    canvasWidth: width * 2,
    canvasHeight: height * 2,
    pixelRatio: 1,
    // Never try to fetch anything while rendering.
    skipFonts: false,
    cacheBust: false,
  });

  const image = await loadImage(dataUrl);

  const canvas = document.createElement('canvas');
  canvas.width = EXPORT_WIDTH;
  canvas.height = EXPORT_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not create a canvas for the image.');

  ctx.fillStyle = colors.ink;
  ctx.fillRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT);

  // Contain, centred — no stretching, no cropping.
  const scale = Math.min(EXPORT_WIDTH / image.width, EXPORT_HEIGHT / image.height);
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  ctx.drawImage(
    image,
    (EXPORT_WIDTH - drawWidth) / 2,
    (EXPORT_HEIGHT - drawHeight) / 2,
    drawWidth,
    drawHeight,
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not turn the card into an image.'));
    }, 'image/png');
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not read the rendered card.'));
    image.src = src;
  });
}

export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled';

/**
 * Web Share API where files are supported, download everywhere else.
 * Returns what actually happened so the UI can say so.
 */
export async function shareBlob(blob: Blob, filename: string): Promise<ShareOutcome> {
  const file = new File([blob], filename, { type: 'image/png' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file], title: 'UPI Wrapped' });
      return 'shared';
    } catch (err) {
      // The user dismissing the sheet is not an error.
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
      // Anything else: fall through to a download.
    }
  }

  download(blob, filename);
  return 'downloaded';
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser a moment to start the download before revoking.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function cardFilename(cardId: string, year: number | null): string {
  return `upi-wrapped-${year ?? 'year'}-${cardId}.png`;
}
