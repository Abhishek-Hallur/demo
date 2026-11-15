const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { app, server, connectDB } = require('../index');
const Trip = require('../models/Trip');
const Alert = require('../models/Alert');
const Student = require('../models/Student');
const Bus = require('../models/Bus');

let baseUrl;
let adminToken = '';
let driverToken = '';
let parentToken = '';
let testAdminId = '';
let testDriverId = '';
let testParentId = '';
let testBusId = '';
let testRouteId = '';
let testStopId = '';
let testStudentId = '';

describe('SafeRide System Integration & Security Tests', () => {
  before(async () => {
    await connectDB();
    await new Promise((resolve) => {
      server.listen(0, () => {
        const address = server.address();
        baseUrl = `http://localhost:${address.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    try {
      await Trip.deleteMany({});
      await Alert.deleteMany({});
      await Student.updateMany({}, { boardingStatus: 'waiting', boardedAt: null, deboaredAt: null });
      await Bus.updateMany({}, { tripStatus: 'idle', currentSpeed: 0 });
    } catch {
      // Non-fatal cleanup
    }
    await new Promise((resolve) => {
      server.close(() => resolve());
    });
    await mongoose.disconnect();
  });

  // ── 1. Health Endpoint ───────────────────────────────────────────────────────
  test('GET /api/health returns database status 200', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.db, 'connected');
  });

  // ── 2. Authentication & Credentials ──────────────────────────────────────────
  test('POST /api/auth/login succeeds for Administrator (admin@saferide.com)', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@saferide.com', password: 'SafeRide@123' }),
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.user.role, 'admin');
    assert.ok(json.token);
    adminToken = json.token;
    testAdminId = json.user.id;
  });

  test('POST /api/auth/login succeeds for Driver (driver@saferide.com)', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'driver@saferide.com', password: 'SafeRide@123' }),
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.user.role, 'driver');
    assert.ok(json.token);
    driverToken = json.token;
    testDriverId = json.user.id;
  });

  test('POST /api/auth/login succeeds for Parent (parent@saferide.com)', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'parent@saferide.com', password: 'SafeRide@123' }),
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.user.role, 'parent');
    assert.ok(json.token);
    parentToken = json.token;
    testParentId = json.user.id;
  });

  test('POST /api/auth/login rejects incorrect password with 401', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@saferide.com', password: 'WrongPassword999' }),
    });
    assert.equal(res.status, 401);
    const json = await res.json();
    assert.equal(json.success, false);
  });

  // ── 3. Role-Based Access Control (RBAC) ──────────────────────────────────────
  test('RBAC: Parent is forbidden from accessing Admin buses (403)', async () => {
    const res = await fetch(`${baseUrl}/api/admin/buses`, {
      headers: { Authorization: `Bearer ${parentToken}` },
    });
    assert.equal(res.status, 403);
  });

  test('RBAC: Driver is forbidden from accessing Admin buses (403)', async () => {
    const res = await fetch(`${baseUrl}/api/admin/buses`, {
      headers: { Authorization: `Bearer ${driverToken}` },
    });
    assert.equal(res.status, 403);
  });

  test('RBAC: Unauthenticated request is rejected (401)', async () => {
    const res = await fetch(`${baseUrl}/api/admin/buses`);
    assert.equal(res.status, 401);
  });

  test('RBAC: Parent is forbidden from starting a driver trip (403)', async () => {
    const res = await fetch(`${baseUrl}/api/driver/trip/start`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${parentToken}` },
    });
    assert.equal(res.status, 403);
  });

  // ── 4. User Profile & Account Settings ───────────────────────────────────────
  test('GET /api/auth/me returns current user profile', async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${parentToken}` },
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.user.email, 'parent@saferide.com');
  });

  test('PUT /api/auth/profile updates profile phone successfully', async () => {
    const updatedPhone = '+91 98450 99999';
    const res = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${parentToken}`,
      },
      body: JSON.stringify({ name: 'Priya Sharma Updated', phone: updatedPhone }),
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.user.phone, updatedPhone);
  });

  // ── 5. Admin Fleet Management CRUD ──────────────────────────────────────────
  test('Admin: List buses includes BUS-101', async () => {
    const res = await fetch(`${baseUrl}/api/admin/buses`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(Array.isArray(json.data));
    const bus101 = json.data.find((b) => b.busNumber === 'BUS-101');
    assert.ok(bus101);
    testBusId = bus101._id;
  });

  test('Admin: Create, update, and delete a test Bus', async () => {
    // 1. Create
    const createRes = await fetch(`${baseUrl}/api/admin/buses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        busNumber: 'BUS-TEST-99',
        plateNumber: 'KA-01-TEST-99',
        capacity: 40,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    const tempBusId = created.data._id;

    // 2. Update
    const updateRes = await fetch(`${baseUrl}/api/admin/buses/${tempBusId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ capacity: 48 }),
    });
    assert.equal(updateRes.status, 200);
    const updated = await updateRes.json();
    assert.equal(updated.data.capacity, 48);

    // 3. Delete
    const deleteRes = await fetch(`${baseUrl}/api/admin/buses/${tempBusId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(deleteRes.status, 200);
  });

  test('Admin: Create, update, and delete a test Driver', async () => {
    // 1. Create
    const createRes = await fetch(`${baseUrl}/api/admin/drivers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'Temp Driver',
        email: 'tempdriver@saferide.com',
        password: 'Password123',
        phone: '+91 99999 11111',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    const tempDriverId = created.data._id;

    // 2. Update
    const updateRes = await fetch(`${baseUrl}/api/admin/drivers/${tempDriverId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ name: 'Temp Driver Updated' }),
    });
    assert.equal(updateRes.status, 200);
    const updated = await updateRes.json();
    assert.equal(updated.data.name, 'Temp Driver Updated');

    // 3. Delete
    const deleteRes = await fetch(`${baseUrl}/api/admin/drivers/${tempDriverId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(deleteRes.status, 200);
  });

  test('Admin: Create, update, and delete a Stop', async () => {
    // 1. Create
    const createRes = await fetch(`${baseUrl}/api/admin/stops`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'Test Stop Junction',
        lat: 12.9300,
        lng: 77.6100,
        sequence: 99,
        estimatedArrivalTime: '08:00',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    const tempStopId = created.data._id;

    // 2. Update
    const updateRes = await fetch(`${baseUrl}/api/admin/stops/${tempStopId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ name: 'Test Stop Junction Modified' }),
    });
    assert.equal(updateRes.status, 200);

    // 3. Delete
    const deleteRes = await fetch(`${baseUrl}/api/admin/stops/${tempStopId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(deleteRes.status, 200);
  });

  test('Admin: Attendance endpoint returns correct enrollment counts', async () => {
    const res = await fetch(`${baseUrl}/api/admin/attendance`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(json.data.summary);
    assert.equal(typeof json.data.summary.total, 'number');
    assert.ok(Array.isArray(json.data.students));
  });

  test('Admin: Broadcast Announcement emits alert', async () => {
    const res = await fetch(`${baseUrl}/api/admin/alerts/broadcast`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        message: 'Weather Advisory: School buses departing on regular schedule',
        severity: 'low',
        targetRole: 'all',
      }),
    });
    assert.equal(res.status, 201);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(json.data._id);
  });

  test('Admin: GET /api/admin/drivers/:id returns driver by ID', async () => {
    const res = await fetch(`${baseUrl}/api/admin/drivers/${testDriverId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.data._id, testDriverId);
  });

  test('Admin: GET /api/admin/parents/:id returns parent by ID', async () => {
    const res = await fetch(`${baseUrl}/api/admin/parents/${testParentId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.data._id, testParentId);
  });

  test('Admin: GET /api/admin/stops/:id returns stop by ID', async () => {
    const listRes = await fetch(`${baseUrl}/api/admin/stops`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const listJson = await listRes.json();
    assert.ok(listJson.data.length > 0);
    const firstStopId = listJson.data[0]._id;

    const res = await fetch(`${baseUrl}/api/admin/stops/${firstStopId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.data._id, firstStopId);
  });

  test('Admin: GET /api/admin/reports/summary returns aggregate report metrics', async () => {
    const res = await fetch(`${baseUrl}/api/admin/reports/summary`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(json.data);
    assert.equal(typeof json.data.totalStudents, 'number');
    assert.equal(typeof json.data.totalBuses, 'number');
  });

  // ── 6. Driver Operations & Trip Lifecycle ────────────────────────────────────
  test('Driver: GET /api/driver/students lists assigned students', async () => {
    const res = await fetch(`${baseUrl}/api/driver/students`, {
      headers: { Authorization: `Bearer ${driverToken}` },
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(Array.isArray(json.data));
    assert.ok(json.data.length >= 1);
    testStudentId = json.data[0]._id;
  });

  test('Admin: GET /api/admin/students/:id returns student by ID', async () => {
    const res = await fetch(`${baseUrl}/api/admin/students/${testStudentId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.data._id, testStudentId);
  });

  test('Driver: Start trip successfully', async () => {
    const res = await fetch(`${baseUrl}/api/driver/trip/start`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${driverToken}` },
    });
    assert.equal(res.status, 201);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.data.status, 'active');
  });

  test('Driver: Attempting duplicate trip start returns 409 Conflict', async () => {
    const res = await fetch(`${baseUrl}/api/driver/trip/start`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${driverToken}` },
    });
    assert.equal(res.status, 409);
    const json = await res.json();
    assert.equal(json.success, false);
  });

  test('Driver: Board student via /api/driver/boarding', async () => {
    const res = await fetch(`${baseUrl}/api/driver/boarding`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${driverToken}`,
      },
      body: JSON.stringify({
        studentId: testStudentId,
        action: 'board',
      }),
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.student.boardingStatus, 'boarded');
  });

  test('Driver: Deboard student via /api/driver/boarding', async () => {
    const res = await fetch(`${baseUrl}/api/driver/boarding`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${driverToken}`,
      },
      body: JSON.stringify({
        studentId: testStudentId,
        action: 'deboard',
      }),
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.student.boardingStatus, 'deboarded');
  });

  test('Driver: End trip rejected with 400 when busEmptyConfirmed is missing or false', async () => {
    const res = await fetch(`${baseUrl}/api/driver/trip/end`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${driverToken}`,
      },
      body: JSON.stringify({ busEmptyConfirmed: false }),
    });
    assert.equal(res.status, 400);
    const json = await res.json();
    assert.equal(json.success, false);
    assert.match(json.message, /busEmptyConfirmed/i);
  });

  test('Driver: End trip successfully with busEmptyConfirmed', async () => {
    const res = await fetch(`${baseUrl}/api/driver/trip/end`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${driverToken}`,
      },
      body: JSON.stringify({ busEmptyConfirmed: true }),
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
  });

  // ── 7. Parent Tracking Operations ───────────────────────────────────────────
  test('Parent: GET /api/parent/child returns child and bus info', async () => {
    const res = await fetch(`${baseUrl}/api/parent/child`, {
      headers: { Authorization: `Bearer ${parentToken}` },
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(json.data);
    assert.ok(json.children);
  });

  test('Parent: GET /api/parent/trips returns completed trips for child bus', async () => {
    const res = await fetch(`${baseUrl}/api/parent/trips`, {
      headers: { Authorization: `Bearer ${parentToken}` },
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(Array.isArray(json.data));
    assert.ok(json.data.length >= 1);
  });

  // ── 8. Error Paths & Boundary Values ─────────────────────────────────────────
  test('Edge Case: Invalid ObjectId in admin endpoint returns 400', async () => {
    const res = await fetch(`${baseUrl}/api/admin/buses/invalid-id-12345`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(res.status, 400);
  });

  test('Edge Case: Non-existent Bus ID returns 404', async () => {
    const fakeId = '507f1f77bcf86cd799439011';
    const res = await fetch(`${baseUrl}/api/admin/buses/${fakeId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(res.status, 404);
  });
});
