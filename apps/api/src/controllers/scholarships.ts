import type { RequestHandler } from 'express';
import {
  filterSchema,
  idSchema,
  slugSchema,
  scholarshipInputSchema,
} from '@scholara/shared';
import { scholarshipRepository as repo } from '../repositories/scholarships';
import * as service from '../services/scholarships';
import { AppError } from '../errors';
import { imageStorage } from '../providers/image-storage';
export const list =
  (admin = false): RequestHandler =>
  async (req, res) => {
    const f = filterSchema.parse(req.query);
    if (!admin && f.status)
      throw new AppError(400, 'Status filtering is admin-only');
    res.json(await repo.list(f, admin));
  };
export const detail: RequestHandler = async (req, res) => {
  res.json(await service.publicDetail(slugSchema.parse(req.params.slug)));
};
export const adminDetail: RequestHandler = async (req, res) => {
  const item = await repo.byId(idSchema.parse(req.params.id));
  if (!item) throw new AppError(404, 'Scholarship not found');
  res.json(item);
};
export const create: RequestHandler = async (req, res) => {
  res
    .status(201)
    .json(await service.save(scholarshipInputSchema.parse(req.body)));
};
export const update: RequestHandler = async (req, res) => {
  res.json(
    await service.save(
      scholarshipInputSchema.parse(req.body),
      idSchema.parse(req.params.id),
    ),
  );
};
export const remove: RequestHandler = async (req, res) => {
  await service.remove(idSchema.parse(req.params.id));
  res.status(204).end();
};
export const banner: RequestHandler = async (req, res) => {
  if (!req.file) throw new AppError(400, 'Image required');
  res.status(201).json({ url: await imageStorage.upload(req.file.buffer) });
};

export const related: RequestHandler = async (req, res) => {
  res.json(await service.related(slugSchema.parse(req.params.slug)));
};
