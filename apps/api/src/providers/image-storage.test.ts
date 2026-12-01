import { afterEach, describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
vi.mock('../config', () => ({
  config: {
    SUPABASE_URL: 'https://storage.example.com',
    SUPABASE_SERVICE_KEY: 'test-storage-key',
    SUPABASE_STORAGE_BUCKET: 'banners',
  },
}));
import { SupabaseImageStorage } from './image-storage';
afterEach(() => vi.unstubAllGlobals());
describe('banner storage', () => {
  it('rejects non-image input before calling storage', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(
      new SupabaseImageStorage().upload(Buffer.from('not an image')),
    ).rejects.toMatchObject({ status: 400 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('rejects vector content even when presented as a raster upload', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(
      new SupabaseImageStorage().upload(
        Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>',
        ),
      ),
    ).rejects.toMatchObject({ status: 400 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('re-encodes raster content to WebP with a random object name', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    const bytes = await sharp({
      create: { width: 2, height: 2, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer();
    const url = await new SupabaseImageStorage().upload(bytes);
    expect(url).toMatch(
      /^https:\/\/storage.example.com\/storage\/v1\/object\/public\/banners\/[a-f0-9-]+\.webp$/,
    );
    const sent = fetchMock.mock.calls[0][1];
    expect(sent.headers['Content-Type']).toBe('image/webp');
    expect((await sharp(Buffer.from(sent.body)).metadata()).format).toBe(
      'webp',
    );
  });
  it('surfaces storage failures without exposing credentials', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    const bytes = await sharp({
      create: { width: 1, height: 1, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer();
    await expect(
      new SupabaseImageStorage().upload(bytes),
    ).rejects.toMatchObject({
      status: 502,
      message: 'Image storage upload failed',
    });
  });
});
