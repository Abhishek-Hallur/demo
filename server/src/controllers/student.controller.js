import * as studentService from '../services/student.service.js';
import { sendSuccess } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await studentService.listStudents(req.query);
  return sendSuccess(res, items, 200, meta);
});

export const create = asyncHandler(async (req, res) => {
  const student = await studentService.createStudent(req.body);
  return sendSuccess(res, student, 201);
});

export const update = asyncHandler(async (req, res) => {
  const student = await studentService.updateStudent(req.params.id, req.body);
  return sendSuccess(res, student);
});

export const remove = asyncHandler(async (req, res) => {
  const result = await studentService.deleteStudent(req.params.id);
  return sendSuccess(res, result);
});

export const parentOverview = asyncHandler(async (req, res) => {
  const overview = await studentService.getParentOverview(req.user._id);
  return sendSuccess(res, overview);
});

export const updateParentChild = asyncHandler(async (req, res) => {
  const student = await studentService.updateParentChild(req.user._id, req.params.id, req.body);
  return sendSuccess(res, student);
});
