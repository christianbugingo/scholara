import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { config } from '../config';
import { AppError } from '../errors';
export interface ImageStorage {
  upload(bytes: Buffer): Promise<string>;
}
export class SupabaseImageStorage implements ImageStorage {
  async upload(bytes: Buffer) {
    if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_KEY)
      throw new AppError(503, 'Banner storage is not configured');
    let image: Buffer;
    try {
      const decoder = sharp(bytes, { limitInputPixels: 20000000 });
      const metadata = await decoder.metadata();
      if (
        !metadata.format ||
        !['jpeg', 'png', 'webp'].includes(metadata.format)
      )
        throw new Error('Unsupported image format');
      image = await decoder
        .rotate()
        .resize({ width: 1600, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();
    } catch {
      throw new AppError(400, 'Upload a valid JPEG, PNG or WebP image');
    }
    const key = `${randomUUID()}.webp`;
    const path = `${config.SUPABASE_STORAGE_BUCKET}/${key}`;
    const response = await fetch(
      `${config.SUPABASE_URL}/storage/v1/object/${path}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.SUPABASE_SERVICE_KEY}`,
          apikey: config.SUPABASE_SERVICE_KEY,
          'Content-Type': 'image/webp',
          'x-upsert': 'false',
        },
        body: new Uint8Array(image),
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!response.ok) throw new AppError(502, 'Image storage upload failed');
    return `${config.SUPABASE_URL}/storage/v1/object/public/${path}`;
  }
}
export const imageStorage: ImageStorage = new SupabaseImageStorage();
