import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { adminRepository } from '../repositories/admin';
import { AppError } from '../errors';
export const ADMIN_COOKIE = 'scholara_admin';
export const cookieOptions = {
  httpOnly: true,
  secure: config.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
};
export function signAdmin(id: string) {
  return jwt.sign({ kind: 'admin' }, config.ADMIN_JWT_SECRET, {
    subject: id,
    issuer: 'scholara-api',
    audience: 'scholara-admin',
    expiresIn: '30m',
  });
}
export function verifyAdmin(token: string) {
  const p = jwt.verify(token, config.ADMIN_JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: 'scholara-api',
    audience: 'scholara-admin',
  });
  if (typeof p === 'string' || p.kind !== 'admin' || !p.sub)
    throw new AppError(401, 'Invalid session');
  return p.sub;
}
let dummyHash: Promise<string> | undefined;
export async function login(email: string, password: string) {
  const admin = await adminRepository.byEmail(email);
  dummyHash ??= argon2.hash('unusable-dummy-password', {
    type: argon2.argon2id,
  });
  const valid = await argon2.verify(
    admin?.passwordHash ?? (await dummyHash),
    password,
  );
  if (!admin || !valid) throw new AppError(401, 'Invalid email or password');
  await adminRepository.login(admin.id);
  return {
    token: signAdmin(admin.id),
    admin: { id: admin.id, email: admin.email, role: admin.role },
  };
}
