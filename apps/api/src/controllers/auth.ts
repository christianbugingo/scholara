import type { RequestHandler } from 'express';
import { loginSchema } from '@scholara/shared';
import { login, ADMIN_COOKIE, cookieOptions } from '../services/auth';
export const loginController: RequestHandler = async (req, res) => {
  const input = loginSchema.parse(req.body);
  const result = await login(input.email, input.password);
  res
    .cookie(ADMIN_COOKIE, result.token, {
      ...cookieOptions,
      maxAge: 30 * 60 * 1000,
    })
    .json({ admin: result.admin });
};
export const logoutController: RequestHandler = (_req, res) => {
  res.clearCookie(ADMIN_COOKIE, cookieOptions).status(204).end();
};
export const meController: RequestHandler = (_req, res) => {
  res.json({ admin: res.locals.admin });
};
