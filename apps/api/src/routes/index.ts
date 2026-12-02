import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import multer from 'multer';
import { job } from '../controllers/jobs';
import * as ingestion from '../controllers/ingestion';
import * as auth from '../controllers/auth';
import { event } from '../controllers/events';
import * as scholarships from '../controllers/scholarships';
import { requireAdmin, requireOwner } from '../middleware/auth';
import * as publishing from '../controllers/publishing';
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
admin.post('/ai/magic-paste', aiLimit, ingestion.magic);
admin.get('/ingestion/sources', requireOwner, ingestion.sources);
admin.post('/ingestion/sources', requireOwner, ingestion.create);
admin.put('/ingestion/sources/:id', requireOwner, ingestion.update);
admin.delete('/ingestion/sources/:id', requireOwner, ingestion.remove);
admin.get('/ingestion/runs', requireOwner, ingestion.runs);
router.use('/admin', admin);
router.post('/jobs/:job', job);
