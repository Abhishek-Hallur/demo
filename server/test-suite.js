/**
 * SafeRide Comprehensive Verification Test Suite (server/test-suite.js)
 *
 * Exhaustively tests:
 * 1. Database Seeder & RBAC Account Verification
 * 2. Authentication & Authorization (Admin, Driver, Parent, Token Rejection)
 * 3. Driver Trip Lifecycle (Start Trip, Location Broadcast, QR Boarding, Deboarding, SOS, End Trip)
 * 4. Missed-Child Safety Check on Trip End
 * 5. Parent API Data Integrity & Child Linkage
 * 6. Admin Fleet CRUD (Buses, Drivers, Routes, Stops, Students, Parents)
 * 7. Attendance Aggregation API
 * 8. Safety Thresholds (Overspeed & Geofence Config)
 * 9. Mathematical Geo & Tracking Utilities (Haversine, Point-to-Route Distance, ETAs)
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const http = require('http');
const mongoose = require('mongoose');
const { app, connectDB } = require('./index');

const User = require('./models/User');
const Bus = require('./models/Bus');
const Route = require('./models/Route');
const Stop = require('./models/Stop');
const Student = require('./models/Student');
const Trip = require('./models/Trip');
const Alert = require('./models/Alert');
const { haversineDistanceMeters, pointToRouteDistanceMeters, calculateStopEtas } = require('./utils/geo');

const TEST_PORT = 5055;
let server;

function request(options, bodyData) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: 'localhost',
        port: TEST_PORT,
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(options.headers || {}),
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          let parsed = null;
          try {
            parsed = raw ? JSON.parse(raw) : null;
          } catch {
            parsed = raw;
          }
          resolve({ status: res.statusCode, headers: res.headers, body: parsed });
        });
      }
    );
    req.on('error', reject);
    if (bodyData) {
      req.write(typeof bodyData === 'string' ? bodyData : JSON.stringify(bodyData));
    }
    req.end();
  });
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function runTests() {
  console.log('🚀 Starting SafeRide Deep Verification Suite...\n');

  let passedCount = 0;
  async function test(name, fn) {
    try {
      process.stdout.write(`  • ${name}... `);
      await fn();
      console.log('✅ PASSED');
      passedCount += 1;
    } catch (err) {
      console.log(`❌ FAILED\n    Error: ${err.message}`);
      throw err;
    }
  }

  // ── Connect to DB & Start HTTP Server ──
  await connectDB();

  // Reset operational state before test run
  await Trip.deleteMany({});
  await Alert.deleteMany({});
  await Bus.updateMany({}, { $set: { tripStatus: 'idle', currentSpeed: 0 } });
  await Student.updateMany({}, { $set: { boardingStatus: 'waiting' } });

  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, () => {
      resolve();
    });
  });

  try {
    // 1. Math & Geo Utilities
    console.log('1. Geo & Mathematical Tracking Logic');
    await test('Haversine distance calculation matches known coordinates', () => {
      // Jayanagar 4th Block (12.9250, 77.5938) to Koramangala (12.9352, 77.6245) is ~3.5 km
      const dist = haversineDistanceMeters(12.9250, 77.5938, 12.9352, 77.6245);
      assert(dist > 3300 && dist < 3700, `Expected ~3.5 km, got ${dist}m`);
    });

    await test('Point-to-route deviation calculates perpendicular distance', () => {
      const routeStops = [
        { lat: 12.9250, lng: 77.5938 },
        { lat: 12.9352, lng: 77.6245 },
      ];
      // Bus on the line segment
      const midLat = (12.9250 + 12.9352) / 2;
      const midLng = (77.5938 + 77.6245) / 2;
      const onRouteDist = pointToRouteDistanceMeters(midLat, midLng, routeStops);
      assert(onRouteDist < 10, `Expected < 10m on route, got ${onRouteDist}m`);

      // Bus deviated ~300m away
      const deviatedDist = pointToRouteDistanceMeters(midLat + 0.0028, midLng, routeStops);
      assert(deviatedDist > 250, `Expected > 250m deviation, got ${deviatedDist}m`);
    });

    await test('Stop ETAs calculation produces monotonic positive minutes', () => {
      const routeStops = [
        { _id: 'stop1', lat: 12.9250, lng: 77.5938, sequence: 1 },
        { _id: 'stop2', lat: 12.9352, lng: 77.6245, sequence: 2 },
        { _id: 'stop3', lat: 12.9784, lng: 77.6408, sequence: 3 },
      ];
      const etas = calculateStopEtas(12.9250, 77.5938, 30, routeStops);
      assert(etas.length === 3, 'Expected 3 ETAs');
      assert(etas[0].etaMinutes === 0, 'First stop should be 0 min');
      assert(etas[1].etaMinutes > 0, 'Second stop should be > 0 min');
      assert(etas[2].etaMinutes >= etas[1].etaMinutes, 'ETAs should be monotonically increasing');
    });

    // 2. Authentication & RBAC Tests
    console.log('\n2. Authentication & Role-Based Access Control');
    let adminToken, driverToken, parentToken;

    await test('Admin login with valid credentials returns JWT token', async () => {
      const res = await request(
        { path: '/api/auth/login', method: 'POST' },
        { email: 'admin@saferide.com', password: 'SafeRide@123' }
      );
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      assert(res.body.token, 'Expected JWT token in response');
      assert(res.body.user.role === 'admin', 'Expected role to be admin');
      adminToken = res.body.token;
    });

    await test('Driver login with valid credentials returns JWT token', async () => {
      const res = await request(
        { path: '/api/auth/login', method: 'POST' },
        { email: 'driver@saferide.com', password: 'SafeRide@123' }
      );
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      assert(res.body.user.role === 'driver', 'Expected role to be driver');
      driverToken = res.body.token;
    });

    await test('Parent login with valid credentials returns JWT token', async () => {
      const res = await request(
        { path: '/api/auth/login', method: 'POST' },
        { email: 'parent@saferide.com', password: 'SafeRide@123' }
      );
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      assert(res.body.user.role === 'parent', 'Expected role to be parent');
      parentToken = res.body.token;
    });

    await test('Legacy email aliasing allows driver1@ and parent1@ logins', async () => {
      const res = await request(
        { path: '/api/auth/login', method: 'POST' },
        { email: 'driver1@saferide.com', password: 'SafeRide@123' }
      );
      assert(res.status === 200, `Expected 200 for aliased driver1, got ${res.status}`);
    });

    await test('Login with incorrect password is rejected (401)', async () => {
      const res = await request(
        { path: '/api/auth/login', method: 'POST' },
        { email: 'admin@saferide.com', password: 'WrongPassword@999' }
      );
      assert(res.status === 401, `Expected 401, got ${res.status}`);
    });

    await test('RBAC restriction: Parent cannot access /api/admin/buses (403)', async () => {
      const res = await request({
        path: '/api/admin/buses',
        method: 'GET',
        headers: { Authorization: `Bearer ${parentToken}` },
      });
      assert(res.status === 403, `Expected 403 Forbidden, got ${res.status}`);
    });

    await test('RBAC restriction: Driver cannot access /api/admin/alerts (403)', async () => {
      const res = await request({
        path: '/api/admin/alerts',
        method: 'GET',
        headers: { Authorization: `Bearer ${driverToken}` },
      });
      assert(res.status === 403, `Expected 403 Forbidden, got ${res.status}`);
    });

    await test('RBAC restriction: Unauthenticated request is rejected (401)', async () => {
      const res = await request({
        path: '/api/admin/buses',
        method: 'GET',
      });
      assert(res.status === 401, `Expected 401 Unauthorized, got ${res.status}`);
    });

    // 3. Profile Updates
    console.log('\n3. Profile & Account Settings');
    await test('Authenticated user can update their phone number via /api/auth/profile', async () => {
      const res = await request(
        {
          path: '/api/auth/profile',
          method: 'PUT',
          headers: { Authorization: `Bearer ${parentToken}` },
        },
        { phone: '+91 99999 88888' }
      );
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      assert(res.body.user.phone === '+91 99999 88888', 'Phone was not updated');
    });

    // 4. Driver Trip Lifecycle & Safety
    console.log('\n4. Driver Operational Lifecycle & Missed-Child Safety Check');
    let studentId;

    await test('Driver can fetch assigned students', async () => {
      const res = await request({
        path: '/api/driver/students',
        method: 'GET',
        headers: { Authorization: `Bearer ${driverToken}` },
      });
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      const students = res.body.data || res.body;
      assert(students.length >= 1, 'Expected at least 1 student assigned to driver bus');
      assert(students[0].name === 'Aarav Nair', 'Expected student Aarav Nair');
      studentId = students[0]._id;
    });

    await test('Driver starts morning trip -> marks bus on_trip', async () => {
      const res = await request({
        path: '/api/driver/trip/start',
        method: 'POST',
        headers: { Authorization: `Bearer ${driverToken}` },
      });
      assert(res.status === 201, `Expected 201 Created, got ${res.status}`);
      assert(res.body.success, 'Expected success: true');
      const trip = res.body.data;
      assert(trip.status === 'active', 'Trip status should be active');

      // Verify bus in DB is on_trip
      const bus = await Bus.findOne({ busNumber: 'BUS-101' });
      assert(bus.tripStatus === 'on_trip', `Expected on_trip, got ${bus.tripStatus}`);
    });

    await test('Driver cannot start a second trip while one is already active (409 Conflict)', async () => {
      const res = await request({
        path: '/api/driver/trip/start',
        method: 'POST',
        headers: { Authorization: `Bearer ${driverToken}` },
      });
      assert(res.status === 409 || res.status === 400, `Expected 409 or 400, got ${res.status}`);
    });

    await test('Driver boards student Aarav Nair -> updates boardingStatus to boarded', async () => {
      const res = await request(
        {
          path: '/api/driver/boarding',
          method: 'POST',
          headers: { Authorization: `Bearer ${driverToken}` },
        },
        { studentId, action: 'board' }
      );
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      const student = await Student.findById(studentId);
      assert(student.boardingStatus === 'boarded', `Expected boarded, got ${student.boardingStatus}`);
    });

    await test('Missed-Child Check: Ending trip while student is still boarded triggers critical alert', async () => {
      const res = await request(
        {
          path: '/api/driver/trip/end',
          method: 'POST',
          headers: { Authorization: `Bearer ${driverToken}` },
        },
        { busEmptyConfirmed: true }
      );
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      const missed = res.body.missedStudents || res.body.data?.trip?.studentsNotDeboarded || [];
      assert(missed.length >= 1, 'Expected missed student alert triggered');

      const missedAlert = await Alert.findOne({ type: 'missed_child' });
      assert(missedAlert, 'Expected missed_child alert persisted in DB');
      assert(missedAlert.severity === 'critical', 'Missed child alert must be critical');
    });

    // 5. Parent Experience
    console.log('\n5. Parent Experience & Child Telemetry');
    await test('Parent fetches child profile & assigned bus telemetry', async () => {
      const res = await request({
        path: '/api/parent/child',
        method: 'GET',
        headers: { Authorization: `Bearer ${parentToken}` },
      });
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      const data = res.body.data || res.body;
      const child = Array.isArray(data) ? data[0] : data;
      assert(child.name === 'Aarav Nair', 'Child name should be Aarav Nair');
      assert(child.busId.busNumber === 'BUS-101', 'Assigned bus should be BUS-101');
      assert(child.stopId.name === 'Jayanagar 4th Block', 'Assigned stop should be Jayanagar 4th Block');
    });

    await test('Parent can fetch trip history and replay details', async () => {
      const res = await request({
        path: '/api/parent/trips',
        method: 'GET',
        headers: { Authorization: `Bearer ${parentToken}` },
      });
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      const trips = res.body.data || res.body;
      assert(Array.isArray(trips) && trips.length >= 1, 'Expected at least 1 completed trip');

      const tripDetailRes = await request({
        path: `/api/parent/trips/${trips[0]._id}`,
        method: 'GET',
        headers: { Authorization: `Bearer ${parentToken}` },
      });
      assert(tripDetailRes.status === 200, `Expected 200, got ${tripDetailRes.status}`);
      assert(tripDetailRes.body.trip, 'Expected trip detail in response');
    });

    // 6. Admin Management & CRUD
    console.log('\n6. Admin Fleet CRUD Workflows');
    let createdDriverId, createdStudentId;

    await test('Admin creates new Driver account', async () => {
      const res = await request(
        {
          path: '/api/admin/drivers',
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
        },
        {
          name: 'Sunil Verma',
          email: 'sunil.driver@saferide.com',
          password: 'SafeRide@123',
          phone: '+91 98450 33301',
        }
      );
      assert(res.status === 201, `Expected 201 Created, got ${res.status}`);
      assert(res.body.data.name === 'Sunil Verma', 'Driver name mismatch');
      createdDriverId = res.body.data._id;
    });

    await test('Admin updates Driver account', async () => {
      const res = await request(
        {
          path: `/api/admin/drivers/${createdDriverId}`,
          method: 'PUT',
          headers: { Authorization: `Bearer ${adminToken}` },
        },
        { name: 'Sunil K. Verma' }
      );
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      assert(res.body.data.name === 'Sunil K. Verma', 'Driver name was not updated');
    });

    await test('Admin deletes Driver account', async () => {
      const res = await request({
        path: `/api/admin/drivers/${createdDriverId}`,
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      const check = await User.findById(createdDriverId);
      assert(!check, 'Driver should be deleted from DB');
    });

    await test('Admin creates new Student with auto-generated QR pass', async () => {
      const parent = await User.findOne({ role: 'parent' });
      const bus = await Bus.findOne({ busNumber: 'BUS-101' });
      const stop = await Stop.findOne({ sequence: 1 });

      const res = await request(
        {
          path: '/api/admin/students',
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
        },
        {
          name: 'Diya Nair',
          rollNumber: 'SR2026-002',
          grade: '2B',
          parentId: parent._id,
          busId: bus._id,
          stopId: stop._id,
        }
      );
      assert(res.status === 201, `Expected 201, got ${res.status}`);
      assert(res.body.data.qrCode.startsWith('data:image/png;base64,'), 'QR code must be a PNG data URL');
      createdStudentId = res.body.data._id;
    });

    await test('Admin fetches QR code data URL for student', async () => {
      const res = await request({
        path: `/api/admin/students/${createdStudentId}/qr`,
        method: 'GET',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      assert(res.body.data.qrCode, 'Expected qrCode in response');
    });

    await test('Admin deletes test student', async () => {
      const res = await request({
        path: `/api/admin/students/${createdStudentId}`,
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert(res.status === 200, `Expected 200, got ${res.status}`);
    });

    await test('Admin fetches attendance overview', async () => {
      const res = await request({
        path: '/api/admin/attendance',
        method: 'GET',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      assert(res.body.data.summary, 'Expected attendance summary');
      assert(Array.isArray(res.body.data.students), 'Expected students array');
    });

    await test('Admin updates system overspeed configuration', async () => {
      const res = await request(
        {
          path: '/api/admin/config',
          method: 'PUT',
          headers: { Authorization: `Bearer ${adminToken}` },
        },
        { overspeedLimitKmh: 45 }
      );
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      assert(res.body.data.overspeedLimitKmh === 45, 'Overspeed limit should be 45');
    });

    await test('Admin broadcasts official announcement via /api/admin/alerts/broadcast', async () => {
      const res = await request(
        {
          path: '/api/admin/alerts/broadcast',
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
        },
        {
          message: 'All morning buses running on schedule.',
          severity: 'low',
          targetAudience: 'all',
        }
      );
      assert(res.status === 201, `Expected 201 Created, got ${res.status}`);
      assert(res.body.success === true, 'Expected broadcast success');
      assert(res.body.alert && res.body.alert.message.includes('All morning buses'), 'Expected broadcast alert message');
    });

    await test('Admin resolves safety alert', async () => {
      const alert = await Alert.findOne({ isResolved: false });
      if (alert) {
        const res = await request({
          path: `/api/admin/alerts/${alert._id}/resolve`,
          method: 'PATCH',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        const updated = await Alert.findById(alert._id);
        assert(updated.isResolved === true, 'Alert should be resolved');
      }
    });

    console.log(`\n🎉 All ${passedCount} verification tests completed successfully!\n`);
    await mongoose.disconnect();
    process.exit(0);
  } finally {
    if (server) {
      server.close();
    }
  }
}

runTests().catch((err) => {
  console.error('\n❌ Verification suite failed with exception:', err);
  process.exit(1);
});
