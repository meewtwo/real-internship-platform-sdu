import { api, uploadBlob } from './api';

const LIMIT = 300 * 1024;

/**
 * Fits a logo into a 512px box without cropping (logos are often wide), re-encodes to WebP and
 * steps down until it fits the server limit. Transparent PNGs stay transparent.
 */
export async function resizeToLogo(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  try {
    for (let max = 512; max >= 192; max = Math.floor(max * 0.75)) {
      const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const w = Math.max(1, Math.round(bmp.width * scale));
      const h = Math.max(1, Math.round(bmp.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bmp, 0, 0, w, h);
      for (const [type, q] of [['image/webp', 0.9], ['image/webp', 0.75], ['image/png', 1]] as const) {
        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, q));
        if (blob && blob.size <= LIMIT) return blob;
      }
    }
    throw new Error('too large');
  } finally {
    bmp.close();
  }
}

export async function saveCompanyLogo(file: File): Promise<string> {
  return (await uploadBlob('/api/company-logo', await resizeToLogo(file))).updatedAt as string;
}

export const removeCompanyLogo = () => api('DELETE', '/api/company-logo');
