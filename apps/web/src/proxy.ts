import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';
export async function proxy(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith('/scholarships/')) {
    const slug = req.nextUrl.pathname.split('/')[2];
    if (!slug || ['country', 'degree'].includes(slug))
      return NextResponse.next();
    try {
      const r = await fetch(
        `${process.env.API_URL ?? 'http://localhost:4000'}/api/v1/scholarships/${encodeURIComponent(slug)}`,
        {
          method: 'HEAD',
          cache: 'no-store',
          signal: AbortSignal.timeout(10000),
        },
      );
      if (r.status === 410 || r.status === 404) {
        const gone = r.status === 410;
        return new NextResponse(
          `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>${gone ? 'Scholarship closed' : 'Scholarship unavailable'} | Scholara</title></head><body style="font-family:Arial,sans-serif;max-width:700px;margin:12vh auto;padding:24px;color:#143730;background:#f7f9f5"><a href="/">scholara✳</a><h1>${gone ? 'This scholarship has closed.' : 'Scholarship unavailable.'}</h1><p>${gone ? 'The deadline for this opportunity has passed. Explore current funding instead.' : 'This opportunity is unavailable or has not been published.'}</p><a href="/scholarships">Explore open scholarships →</a></body></html>`,
          {
            status: r.status,
            headers: {
              'Content-Type': 'text/html; charset=utf-8',
              'X-Robots-Tag': 'noindex, follow',
              'Cache-Control': 'no-store',
            },
          },
        );
      }
    } catch {
      /* The page error boundary handles an unavailable API. */
    }
    return NextResponse.next();
  }
  if (req.nextUrl.pathname === '/admin/login') return NextResponse.next();
  const token = req.cookies.get('scholara_admin')?.value;
  try {
    if (!token || !process.env.ADMIN_JWT_SECRET) throw new Error();
    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode(process.env.ADMIN_JWT_SECRET),
      {
        issuer: 'scholara-api',
        audience: 'scholara-admin',
        algorithms: ['HS256'],
      },
    );
    if (payload.kind !== 'admin') throw new Error();
    return NextResponse.next();
  } catch {
    return NextResponse.redirect(new URL('/admin/login', req.url));
  }
}
export const config = { matcher: ['/admin/:path*', '/scholarships/:slug'] };
