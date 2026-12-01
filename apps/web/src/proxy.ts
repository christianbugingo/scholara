import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';
export async function proxy(req: NextRequest) {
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
export const config = { matcher: ['/admin/:path*'] };
