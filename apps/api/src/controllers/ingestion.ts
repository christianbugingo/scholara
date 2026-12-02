import type { RequestHandler } from 'express';
import {
  magicPasteSchema,
  ingestionSourceSchema,
  idSchema,
} from '@scholara/shared';
import { ingestionAdminService as service } from '../services/ingestion-admin';
import { magicPaste } from '../services/extraction';
export const magic: RequestHandler = async (req, res) => {
  res.json(await magicPaste(magicPasteSchema.parse(req.body)));
};
export const sources: RequestHandler = async (_req, res) => {
  res.json(await service.sources());
};
export const runs: RequestHandler = async (_req, res) => {
  res.json(await service.runs());
};
export const create: RequestHandler = async (req, res) => {
  const input = ingestionSourceSchema.parse(req.body);
  res.status(201).json(await service.save(input));
};
export const update: RequestHandler = async (req, res) => {
  const input = ingestionSourceSchema.parse(req.body);
  res.json(await service.save(input, idSchema.parse(req.params.id)));
};
export const remove: RequestHandler = async (req, res) => {
  await service.remove(idSchema.parse(req.params.id));
  res.status(204).end();
};
