import type { RequestHandler } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { jobNameSchema } from '@scholara/shared';
import { config } from '../config';
import { AppError } from '../errors';
import { runJob } from '../services/jobs';
export const job: RequestHandler = async (req, res) => {
  const secret = req.header('X-Cron-Secret');
  if (
    !secret ||
    Buffer.byteLength(secret) !== Buffer.byteLength(config.CRON_SECRET) ||
    !timingSafeEqual(Buffer.from(secret), Buffer.from(config.CRON_SECRET))
  )
    throw new AppError(401, 'Invalid job secret');
  const name = jobNameSchema.parse(req.params.job);
  res.json({ job: name, ...(await runJob(name)) });
};
