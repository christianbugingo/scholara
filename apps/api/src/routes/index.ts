import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import multer from 'multer';
import { jobNameSchema } from '@scholara/shared';
import * as auth from '../controllers/auth';
import { event } from '../controllers/events';
import * as scholarships from '../controllers/scholarships';
import { requireAdmin, requireOwner } from '../middleware/auth';
import * as publishing from '../controllers/publishing';
import { AppError } from '../errors';
import { config } from '../config';
import { timingSafeEqual } from 'node:crypto';
import { withJobLock } from '../services/job-lock';
export function equalSecret(a: unknown, b: string) {
  return (
    typeof a === 'string' &&
    Buffer.byteLength(a) === Buffer.byteLength(b) &&
    timingSafeEqual(Buffer.from(a), Buffer.from(b))
  );
}
export const router = Router();
const loginLimit = rateLimit({
  windowMs: 15 * 60000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});
const aiLimit = rateLimit({
  windowMs: 60000,
  limit: 3,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});
router.post('/admin/auth/login', loginLimit, auth.loginController);
router.post('/admin/auth/logout', auth.logoutController);
router.get('/admin/auth/me', requireAdmin, auth.meController);
router.get('/scholarships', scholarships.list());
router.get('/scholarships/:slug', scholarships.detail);
router.get('/scholarships/:slug/related', scholarships.related);
router.post(
  '/scholarships/:slug/events',
  rateLimit({
    windowMs: 60000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  }),
  event,
);
router.get('/sitemap-data', publishing.sitemap);
router.get('/meta/filters', publishing.facets);
const admin = Router();
admin.use(requireAdmin);
admin.get('/scholarships', scholarships.list(true));
admin.post('/scholarships', scholarships.create);
admin.get('/scholarships/:id', scholarships.adminDetail);
admin.put('/scholarships/:id', scholarships.update);
admin.delete('/scholarships/:id', requireOwner, scholarships.remove);
admin.post(
  '/banners',
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
      cb(
        null,
        ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype),
      );
    },
  }).single('image'),
  scholarships.banner,
);
admin.get('/moderation', publishing.pending);
admin.post('/moderation/bulk-approve', requireOwner, publishing.bulk);
admin.post('/moderation/:id/:action', requireOwner, publishing.moderate);
admin.get('/settings', publishing.settings);
admin.put('/settings', requireOwner, publishing.saveSettings);
admin.get('/analytics', publishing.analytics);
admin.post('/ai/magic-paste', aiLimit, (_req, _res) => {
  throw new AppError(501, 'AI Magic Paste is planned for Phase 3');
});
router.use('/admin', admin);
router.post('/jobs/:job', async (req, res) => {
  if (!equalSecret(req.header('X-Cron-Secret'), config.CRON_SECRET))
    throw new AppError(401, 'Invalid job secret');
  const job = jobNameSchema.parse(req.params.job);
  const result = await withJobLock(job, async () => ({
    job,
    status: 'not_implemented',
    phase: job === 'deadline-alerts' ? 4 : 3,
  }));
  res.status(501).json(result);
});
