import { tAccount } from '../account.i18n';
/** Accepted picture files, before resizing. */
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const PHOTO_MAX_INPUT = 15 * 1024 * 1024;

/** Why a chosen file cannot be used, in French, or '' when it is fine. */
export function photoProblem(file: { type: string; size: number }): string {
  if (!PHOTO_TYPES.includes(file.type)) return tAccount('pf.badType');
  if (file.size > PHOTO_MAX_INPUT) return tAccount('pf.tooBig');
  return '';
}

/** The centred square to keep from a width × height picture. */
export function centerSquare(width: number, height: number) {
  const side = Math.min(width, height);
  return { x: Math.round((width - side) / 2), y: Math.round((height - side) / 2), side };
}

/** The centred area with the given width/height ratio to keep from a picture. */
export function centerCrop(width: number, height: number, ratio: number) {
  const w = Math.min(width, height * ratio);
  const h = w / ratio;
  return { x: Math.round((width - w) / 2), y: Math.round((height - h) / 2), w: Math.round(w), h: Math.round(h) };
}

/** Profile photo: centred square, 256 px. */
export const squarePhoto = (file: Blob) => cropImage(file, 256, 256);
/** Cover image: centred 3:1 band, 1200 × 400 px. */
export const coverImage = (file: Blob) => cropImage(file, 1200, 400);

/** Crops the centre of the picture to width × height and encodes it as WebP (JPEG if WebP is unavailable). */
export async function cropImage(file: Blob, width: number, height: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const area = centerCrop(bitmap.width, bitmap.height, width / height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas');
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, area.x, area.y, area.w, area.h, 0, 0, width, height);
  bitmap.close();
  const encode = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.86));
  const webp = await encode('image/webp');
  const blob = webp?.type === 'image/webp' ? webp : await encode('image/jpeg');
  if (!blob) throw new Error('encode');
  return blob;
}
