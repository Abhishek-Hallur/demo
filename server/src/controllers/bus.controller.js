import * as busService from '../services/bus.service.js';
import { sendSuccess } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await busService.listBuses(req.user, req.query);
  return sendSuccess(res, items, 200, meta);
});

export const getOne = asyncHandler(async (req, res) => {
  const bus = await busService.getBusById(req.params.id, req.user);
  return sendSuccess(res, bus);
});

export const create = asyncHandler(async (req, res) => {
  const bus = await busService.createBus(req.body, req.file);
  return sendSuccess(res, bus, 201);
});

export const update = asyncHandler(async (req, res) => {
  const bus = await busService.updateBus(req.params.id, req.body, req.file);
  return sendSuccess(res, bus);
});

export const remove = asyncHandler(async (req, res) => {
  const result = await busService.deleteBus(req.params.id);
  return sendSuccess(res, result);
});
