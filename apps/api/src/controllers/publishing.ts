import type { RequestHandler } from 'express';
import {
  bulkSchema,
  idSchema,
  filterSchema,
  settingsSchema,
  moderationActionSchema,
} from '@scholara/shared';
import { publishingService as service } from '../services/publishing';
export const sitemap: RequestHandler = async (_req, res) => {
  res.json(await service.sitemap());
};
export const facets: RequestHandler = async (req, res) => {
  res.json(await service.facets(filterSchema.parse(req.query)));
};
export const pending: RequestHandler = async (req, res) => {
  res.json(await service.pending(filterSchema.parse(req.query).limit));
};
export const moderate: RequestHandler = async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const action = moderationActionSchema.parse(req.params.action);
  res.json(await service.moderate([id], action === 'approve', true));
};
export const bulk: RequestHandler = async (req, res) => {
  res.json(await service.moderate(bulkSchema.parse(req.body).ids, true));
};
export const settings: RequestHandler = async (_req, res) => {
  res.json(await service.settings());
};
export const saveSettings: RequestHandler = async (req, res) => {
  res.json(
    await service.saveSettings(settingsSchema.parse(req.body).autoPublish),
  );
};
export const analytics: RequestHandler = async (_req, res) => {
  res.json(await service.analytics());
};
