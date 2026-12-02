import type { RequestHandler } from 'express';
import {
  scholarshipEventSchema,
  slugSchema,
  isoCountry,
} from '@scholara/shared';
import { recordEvent } from '../services/events';
import { config } from '../config';
export const event: RequestHandler = async (req, res) => {
  const { type } = scholarshipEventSchema.parse(req.body);
  const rawCountry =
    config.TRUST_PROXY_HOPS > 0 ? req.header('cf-ipcountry') : undefined;
  const country = isoCountry.safeParse(rawCountry);
  await recordEvent(
    slugSchema.parse(req.params.slug),
    type,
    country.success ? country.data : null,
  );
  res.status(204).end();
};
