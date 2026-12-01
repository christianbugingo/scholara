import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import pinoHttp from 'pino-http';
import { randomUUID } from 'node:crypto';
import { ZodError } from '@scholara/shared';
import { Prisma } from '@prisma/client';
import multer from 'multer';
import { config, allowedOrigins } from './config';
import { logger } from './logger';
import { AppError } from './errors';
import { router } from './routes';
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.TRUST_PROXY_HOPS);
  app.use(
    pinoHttp({
      logger,
      genReqId: () => randomUUID(),
      serializers: {
        req: (req) => ({
          id: req.id,
          method: req.method,
          url: String(req.url).split('?')[0],
        }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
    }),
  );
  app.use((_req, res, next) => {
    res.setHeader('X-Request-Id', String(res.req.id));
    next();
  });
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, cb) =>
        cb(null, !origin || allowedOrigins.includes(origin)),
      credentials: true,
    }),
  );
  app.use(
    rateLimit({
      windowMs: 60000,
      limit: 180,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
    }),
  );
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'scholara-api' });
  });
  app.use(express.json({ limit: '256kb' }));
  app.use(cookieParser());
  app.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    if (
      ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ||
      req.path.startsWith('/api/v1/jobs/')
    )
      return next();
    const origin = req.header('Origin');
    if (!origin || !allowedOrigins.includes(origin))
      return next(new AppError(403, 'Trusted Origin header required'));
    next();
  });
  app.use('/api/v1', router);
  app.use((_req, _res, next) => next(new AppError(404, 'Not found')));
  const handler: express.ErrorRequestHandler = (err, req, res, _next) => {
    let status = 500,
      message = 'Internal server error';
    let issues: unknown;
    if (err instanceof ZodError) {
      status = 400;
      message = 'Validation failed';
      issues = err.flatten();
    } else if (err instanceof AppError) {
      status = err.status;
      message = err.message;
    } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
      status = err.code === 'P2025' ? 404 : err.code === 'P2002' ? 409 : 500;
      message =
        status === 409
          ? 'A scholarship with this slug, source URL or deduplication key already exists'
          : status === 404
            ? 'Not found'
            : message;
    } else if (err instanceof multer.MulterError) {
      status = 400;
      message = 'Invalid upload (maximum 5MB)';
    } else if (
      err &&
      typeof err === 'object' &&
      'type' in err &&
      err.type === 'entity.too.large'
    ) {
      status = 413;
      message = 'Request body exceeds 256KB';
    } else if (err instanceof SyntaxError && 'body' in err) {
      status = 400;
      message = 'Invalid JSON';
    }
    if (status === 500)
      logger.error(
        {
          requestId: req.id,
          errorName: err instanceof Error ? err.name : 'Unknown',
        },
        'Request failed',
      );
    res.status(status).json({
      error: { message, requestId: req.id, ...(issues ? { issues } : {}) },
    });
  };
  app.use(handler);
  return app;
}
