import type { RequestHandler } from 'express';
import { ADMIN_COOKIE, verifyAdmin } from '../services/auth';
import { adminRepository } from '../repositories/admin';
import { AppError } from '../errors';
export const requireAdmin: RequestHandler = async (req, res, next) => {
  try {
    const token = req.cookies?.[ADMIN_COOKIE];
    if (typeof token !== 'string') throw new AppError(401, 'Sign in required');
    const admin = await adminRepository.byId(verifyAdmin(token));
    if (!admin) throw new AppError(401, 'Sign in required');
    res.locals.admin = admin;
    next();
  } catch {
    next(new AppError(401, 'Sign in required'));
  }
};
export const requireOwner: RequestHandler = (_req, res, next) => {
  if (res.locals.admin.role !== 'ADMIN')
    return next(new AppError(403, 'Administrator role required'));
  next();
};
