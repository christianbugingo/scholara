import { timingSafeEqual } from 'node:crypto';
import { revalidateTag, revalidatePath } from 'next/cache';
export async function POST(req: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  const value = req.headers.get('X-Revalidate-Secret');
  if (
    !secret ||
    !value ||
    Buffer.byteLength(value) !== Buffer.byteLength(secret) ||
    !timingSafeEqual(Buffer.from(value), Buffer.from(secret))
  )
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  revalidateTag('scholarships', { expire: 0 });
  revalidatePath('/', 'layout');
  return Response.json({ revalidated: true });
}
