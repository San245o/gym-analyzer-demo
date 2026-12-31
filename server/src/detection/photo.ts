import sharp from 'sharp';

export const MAX_BYTES = 8 * 1024 * 1024;
const LONG_SIDE = 1024;

export class BadPhoto extends Error {}

/**
 * Checks the photo and draws it again as a new JPEG. sharp drops all metadata,
 * the location included, unless it is asked to keep it.
 */
export async function cleanPhoto(bytes: Buffer): Promise<Buffer> {
  if (!bytes.length || bytes.length > MAX_BYTES) throw new BadPhoto();
  try {
    const image = sharp(bytes, { limitInputPixels: 50_000_000 });
    const { format } = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(format ?? '')) throw new BadPhoto();
    return await image
      .rotate()
      .resize(LONG_SIDE, LONG_SIDE, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: 'white' })
      .jpeg({ quality: 85 })
      .toBuffer();
  } catch {
    throw new BadPhoto();
  }
}
