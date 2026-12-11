import * as routeService from '../services/route.service.js';
import { sendSuccess } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await routeService.listRoutes(req.user, req.query);
  return sendSuccess(res, items, 200, meta);
});

export const getOne = asyncHandler(async (req, res) => {
  const route = await routeService.getRouteById(req.user, req.params.id);
  return sendSuccess(res, route);
});

export const create = asyncHandler(async (req, res) => {
  const route = await routeService.createRoute(req.body);
  return sendSuccess(res, route, 201);
});

export const update = asyncHandler(async (req, res) => {
  const route = await routeService.updateRoute(req.params.id, req.body);
  return sendSuccess(res, route);
});

export const remove = asyncHandler(async (req, res) => {
  const result = await routeService.deleteRoute(req.params.id);
  return sendSuccess(res, result);
});
