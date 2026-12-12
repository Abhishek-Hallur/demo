import bcrypt from 'bcryptjs';
import { Bus } from '../models/Bus.js';
import { SystemSetting } from '../models/SystemSetting.js';
import { Student } from '../models/Student.js';
import { Notification } from '../models/Notification.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { Trip } from '../models/Trip.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { sanitizeUser } from './auth.service.js';
import { env } from '../config/env.js';

export async function listUsers(query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};

  if (query.role) filter.role = query.role;
  if (query.approvalStatus) filter.approvalStatus = query.approvalStatus;
  if (typeof query.isActive === 'boolean') filter.isActive = query.isActive;
  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  const usersPromise = env.DATABASE_PROVIDER === 'firestore'
    // Firestore needs a composite index for role + createdAt. Filter by role on
    // the server, then sort and page here so the admin picker still works even
    // before that optional index has finished building.
    ? User.find(filter).lean().then((items) => items
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(skip, skip + limit))
    : User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean();
  const [users, total] = await Promise.all([usersPromise, User.countDocuments(filter)]);

  // Batch driver bus/trip summaries in 2 queries (no N+1)
  const driverIds = users.filter((u) => u.role === 'driver').map((u) => u._id);
  const busByDriver = new Map();
  const tripCountByDriver = new Map();

  if (driverIds.length > 0) {
    const [buses, tripAgg] = await Promise.all([
      Bus.find({ driverId: { $in: driverIds } })
        .select('busNumber plateNumber driverId status')
        .lean(),
      Trip.aggregate([
        { $match: { driverId: { $in: driverIds } } },
        { $group: { _id: '$driverId', count: { $sum: 1 } } }
      ])
    ]);

    for (const b of buses) {
      busByDriver.set(String(b.driverId), b);
    }
    for (const row of tripAgg) {
      tripCountByDriver.set(String(row._id), row.count);
    }
  }

  const items = users.map((u) => {
    const clean = sanitizeUser(u);
    if (clean.role === 'driver') {
      clean.assignedBus = busByDriver.get(String(clean._id)) || null;
      clean.tripCount = tripCountByDriver.get(String(clean._id)) || 0;
    }
    return clean;
  });

  return {
    items,
    meta: buildPaginationMeta({ page, limit, total })
  };
}

export async function listAccountApprovals(status = 'pending') {
  const query = User.find({ role: { $in: ['parent', 'student'] } })
    .populate('registrationStudentId', 'fullName studentCode grade emergencyContact');
  const users = env.DATABASE_PROVIDER === 'firestore'
    ? (await query.lean())
      .filter((user) => ['school_parent', 'college_student'].includes(user.accountType) && user.approvalStatus === status)
      .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0))
    : await User.find({
      role: { $in: ['parent', 'student'] },
      accountType: { $in: ['school_parent', 'college_student'] },
      approvalStatus: status
    })
      .populate('registrationStudentId', 'fullName studentCode grade emergencyContact')
      .sort({ createdAt: 1 })
      .lean();
  return users.map(sanitizeUser);
}

export async function updateAccountApproval(id, status, reviewerId) {
  const applicant = await User.findById(id).select('name email role accountType approvalStatus registrationStudentId registrationStudentCode').lean();
  if (!applicant || !['parent', 'student'].includes(applicant.role) || !applicant.registrationStudentId) {
    throw new ApiError(404, 'APPROVAL_NOT_FOUND', 'Registration request not found');
  }
  if (applicant.approvalStatus === status) return applicant;

  const student = await Student.findById(applicant.registrationStudentId).select('_id studentCode parentId').lean();
  if (status === 'approved' && (!student || student.studentCode !== applicant.registrationStudentCode)) {
    throw new ApiError(409, 'ROSTER_RECORD_CHANGED', 'The linked school roster record is missing or has changed. Verify the student ID before approving.');
  }

  if (status === 'approved') {
    const linkedStudents = applicant.role === 'parent' && applicant.email
      ? (await Student.find({ guardianEmail: String(applicant.email).toLowerCase() }).select('_id parentId isActive').lean())
        .filter((candidate) => candidate.isActive !== false)
      : [];
    const studentsToLink = new Map([[String(student._id), student]]);
    for (const linked of linkedStudents) studentsToLink.set(String(linked._id), linked);
    for (const linkedStudent of studentsToLink.values()) {
      if (applicant.role === 'parent' && !linkedStudent.parentId) {
        await Student.updateOne(
          { _id: linkedStudent._id, parentId: null },
          { $set: { parentId: applicant._id } }
        );
      }
      await Student.updateOne({ _id: linkedStudent._id }, { $addToSet: { linkedAccountIds: applicant._id } });
    }
  } else if (applicant.approvalStatus === 'approved' && student) {
    const linkedStudents = await Student.find({ linkedAccountIds: applicant._id }).select('_id parentId').lean();
    const studentsToUnlink = new Map([[String(student._id), student], ...linkedStudents.map((item) => [String(item._id), item])]);
    for (const linkedStudent of studentsToUnlink.values()) {
      await Student.updateOne({ _id: linkedStudent._id }, { $pull: { linkedAccountIds: applicant._id } });
      if (applicant.role === 'parent' && String(linkedStudent.parentId || '') === String(applicant._id)) {
        await Student.updateOne({ _id: linkedStudent._id, parentId: applicant._id }, { $set: { parentId: null } });
      }
    }
  }

  const updated = await User.findByIdAndUpdate(
    id,
    { $set: { approvalStatus: status, isActive: true, approvalReviewedBy: reviewerId, approvalReviewedAt: new Date() } },
    { new: true, runValidators: true }
  ).lean();
  await RefreshToken.updateMany({ userId: id, revokedAt: null }, { $set: { revokedAt: new Date() } });

  const stage = {
    pending: ['Waiting for school approval', 'The school will check your account request.'],
    approved: ['Account approved', 'Your student record is linked. Sign in to see bus updates.'],
    rejected: ['Account not approved', 'Please contact the school office to check the student ID and saved mobile number.'],
    suspended: ['Account paused', 'Please contact the school office if you need help.']
  }[status];
  await Notification.create({
    recipientId: updated._id,
    type: 'account_status',
    title: stage[0],
    message: stage[1],
    relatedStudentId: student?._id || applicant.registrationStudentId
  });
  return sanitizeUser(updated);
}

export async function createUserByAdmin(data) {
  const existing = await User.findOne({ email: data.email }).select('_id').lean();
  if (existing) {
    throw new ApiError(409, 'EMAIL_EXISTS', 'An account with this email already exists', {
      email: ['Email is already registered']
    });
  }

  const passwordHash = await bcrypt.hash(data.password, 10);
  const created = await User.create({
    name: data.name,
    email: data.email,
    passwordHash,
    role: data.role,
    phone: data.phone || '',
    isActive: data.isActive ?? true,
    driverMeta: data.driverMeta
  });

  return sanitizeUser(created);
}

export async function updateUserByAdmin(id, data) {
  const updated = await User.findByIdAndUpdate(
    id,
    { $set: data },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) {
    throw new ApiError(404, 'NOT_FOUND', 'User not found');
  }
  return sanitizeUser(updated);
}

export async function getPlatformSettings() {
  let settings = await SystemSetting.findOne({ key: 'platform' }).lean();
  if (!settings) {
    settings = await SystemSetting.create({ key: 'platform' });
  }
  return settings;
}

export async function updatePlatformSettings(userId, data) {
  const updated = await SystemSetting.findOneAndUpdate(
    { key: 'platform' },
    { $set: { ...data, updatedBy: userId } },
    { new: true, upsert: true, runValidators: true }
  ).lean();
  return updated;
}
