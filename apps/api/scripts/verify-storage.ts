import 'dotenv/config';
import sharp from 'sharp';
import { config } from '../src/config';
import { SupabaseImageStorage } from '../src/providers/image-storage';
async function main() {
  if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_KEY)
    throw new Error('Storage credentials are not configured');
  const headers = {
    Authorization: `Bearer ${config.SUPABASE_SERVICE_KEY}`,
    apikey: config.SUPABASE_SERVICE_KEY,
    'Content-Type': 'application/json',
  };
  const bucket = config.SUPABASE_STORAGE_BUCKET;
  const metadata = await fetch(
    `${config.SUPABASE_URL}/storage/v1/bucket/${encodeURIComponent(bucket)}`,
    { headers, signal: AbortSignal.timeout(15000) },
  );
  if (!metadata.ok)
    throw new Error(
      `Storage bucket check failed (HTTP ${metadata.status}). Configure the scholarship banner bucket and service key.`,
    );
  const details: unknown = await metadata.json();
  if (
    !details ||
    typeof details !== 'object' ||
    !('public' in details) ||
    details.public !== true
  )
    throw new Error('Scholarship banners need a public image bucket');
  let objectKey: string | undefined;
  try {
    const bytes = await sharp({
      create: { width: 16, height: 16, channels: 3, background: '#143730' },
    })
      .png()
      .toBuffer();
    const url = await new SupabaseImageStorage().upload(bytes);
    objectKey = decodeURIComponent(new URL(url).pathname.split('/').at(-1)!);
    const image = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!image.ok)
      throw new Error(`Public image read failed (HTTP ${image.status})`);
    const result = await sharp(
      Buffer.from(await image.arrayBuffer()),
    ).metadata();
    if (result.format !== 'webp') throw new Error('Stored image is not WebP');
    console.log(
      'PASS: real Supabase banner upload, public read and WebP conversion.',
    );
  } finally {
    if (objectKey) {
      const cleanup = await fetch(
        `${config.SUPABASE_URL}/storage/v1/object/${encodeURIComponent(bucket)}`,
        {
          method: 'DELETE',
          headers,
          body: JSON.stringify({ prefixes: [objectKey] }),
          signal: AbortSignal.timeout(15000),
        },
      );
      if (!cleanup.ok) {
        console.error(
          `Verification image cleanup failed (HTTP ${cleanup.status})`,
        );
        process.exitCode = 1;
      } else console.log('PASS: temporary verification image removed.');
    }
  }
}
main().catch((error) => {
  console.error(
    error instanceof Error ? error.message : 'Storage verification failed',
  );
  process.exitCode = 1;
});
