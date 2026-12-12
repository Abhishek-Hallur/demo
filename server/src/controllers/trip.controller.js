import * as tripService from '../services/trip.service.js';
import { sendSuccess } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await tripService.listTrips(req.user, req.query);
  return sendSuccess(res, items, 200, meta);
});

export const create = asyncHandler(async (req, res) => {
  const data = await tripService.createTrip(req.user, req.body);
  return sendSuccess(res, data, 201);
});

export const getOne = asyncHandler(async (req, res) => {
  const data = await tripService.getTripById(req.user, req.params.id);
  return sendSuccess(res, data);
});

export const eligibleStudents = asyncHandler(async (req, res) => {
  const students = await tripService.listEligibleTripStudents(req.user, req.params.id);
  return sendSuccess(res, students);
});

export const addStudent = asyncHandler(async (req, res) => {
  const data = await tripService.addTripStudent(req.user, req.params.id, req.body.studentId);
  return sendSuccess(res, data);
});

export const removeStudent = asyncHandler(async (req, res) => {
  const data = await tripService.removeTripStudent(req.user, req.params.id, req.params.studentId);
  return sendSuccess(res, data);
});

export const start = asyncHandler(async (req, res) => {
  const data = await tripService.startTrip(req.user, req.params.id, req.body);
  return sendSuccess(res, data);
});

export const complete = asyncHandler(async (req, res) => {
  const data = await tripService.completeTrip(req.user, req.params.id);
  return sendSuccess(res, data);
});

export const updateLocation = asyncHandler(async (req, res) => {
  const data = await tripService.updateTripLocation(req.user, req.params.id, req.body);
  return sendSuccess(res, data);
});

export const flagDelay = asyncHandler(async (req, res) => {
  const data = await tripService.delayTrip(req.user, req.params.id, req.body);
  return sendSuccess(res, data);
});

export const updateCheckin = asyncHandler(async (req, res) => {
  const data = await tripService.updateStudentCheckin(
    req.user,
    req.params.id,
    req.params.studentId,
    req.body
  );
  return sendSuccess(res, data);
});
