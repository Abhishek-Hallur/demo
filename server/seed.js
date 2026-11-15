/**
 * SafeRide Database Seeder (server/seed.js)
 *
 * Operational seed dataset conforming to SafeRide child safety data integrity principles:
 * - Exactly 1 Administrator, 1 Driver, and 1 Parent account
 * - 1 Assigned Bus (BUS-101) and 1 Real Bengaluru Route with 5 ordered stops
 * - 1 Registered Student (Aarav Nair) with high-error-correction QR code
 * - Zero fake/fabricated trip histories or simulated analytics
 *
 * Usage:
 *   npm run seed
 *   node seed.js
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const mongoose = require('mongoose');
const QRCode = require('qrcode');

const User = require('./models/User');
const Stop = require('./models/Stop');
const Route = require('./models/Route');
const Bus = require('./models/Bus');
const Student = require('./models/Student');
const Trip = require('./models/Trip');
const Alert = require('./models/Alert');

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'SafeRide@123';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/saferide';

async function seedDatabase() {
  console.log(`🔌 Connecting to MongoDB: ${MONGODB_URI}`);
  await mongoose.connect(MONGODB_URI);

  // 1. Clear existing collections cleanly
  console.log('🧹 Clearing existing SafeRide collections...');
  await Promise.all([
    Alert.deleteMany({}),
    Trip.deleteMany({}),
    Student.deleteMany({}),
    Bus.deleteMany({}),
    Route.deleteMany({}),
    Stop.deleteMany({}),
    User.deleteMany({}),
  ]);

  // 2. Create Users (Strictly 1 Admin, 1 Driver, 1 Parent)
  console.log('👥 Creating operational accounts (1 Admin, 1 Driver, 1 Parent)...');
  const admin = await User.create({
    name: 'Ananya Sharma',
    email: 'admin@saferide.com',
    password: DEMO_PASSWORD,
    role: 'admin',
    phone: '+91 98450 10001',
    isActive: true,
  });

  const driver = await User.create({
    name: 'Ramesh Kumar',
    email: 'driver@saferide.com',
    password: DEMO_PASSWORD,
    role: 'driver',
    phone: '+91 98450 11101',
    isActive: true,
  });

  const parent = await User.create({
    name: 'Priya Nair',
    email: 'parent@saferide.com',
    password: DEMO_PASSWORD,
    role: 'parent',
    phone: '+91 98450 22201',
    isActive: true,
  });

  // 3. Create Real Bengaluru Stops & Route
  console.log('📍 Creating Bengaluru stops and South-Central Loop route...');
  const stops = await Stop.create([
    { name: 'Jayanagar 4th Block', lat: 12.9250, lng: 77.5938, sequence: 1, estimatedArrivalTime: '07:30' },
    { name: 'Koramangala 4th Block', lat: 12.9352, lng: 77.6245, sequence: 2, estimatedArrivalTime: '07:42' },
    { name: 'Indiranagar 100ft Road', lat: 12.9784, lng: 77.6408, sequence: 3, estimatedArrivalTime: '07:54' },
    { name: 'MG Road Metro', lat: 12.9756, lng: 77.6066, sequence: 4, estimatedArrivalTime: '08:02' },
    { name: 'Vidhana Soudha Public School', lat: 12.9797, lng: 77.5912, sequence: 5, estimatedArrivalTime: '08:10' },
  ]);

  const route = await Route.create({
    name: 'South-Central Loop',
    stops: stops.map((s) => s._id),
    totalDistanceKm: 12.5,
    estimatedDurationMin: 35,
  });

  // 4. Create Fleet Bus positioned at the starting stop
  console.log('🚌 Creating fleet bus BUS-101...');
  const bus = await Bus.create({
    busNumber: 'BUS-101',
    plateNumber: 'KA-01-SR-101',
    driverId: driver._id,
    routeId: route._id,
    capacity: 35,
    currentLat: stops[0].lat,
    currentLng: stops[0].lng,
    currentSpeed: 0,
    tripStatus: 'idle',
    lastUpdated: new Date(),
    isActive: true,
  });

  // 5. Create Child Student assigned to Parent and Bus
  console.log('🎒 Creating student Aarav Nair with QR code...');
  const student = await Student.create({
    name: 'Aarav Nair',
    parentId: parent._id,
    stopId: stops[0]._id,
    busId: bus._id,
    grade: '4A',
    rollNumber: 'SR2026-001',
    boardingStatus: 'waiting',
  });

  student.qrCode = await QRCode.toDataURL(student._id.toString(), {
    errorCorrectionLevel: 'H',
    width: 300,
    margin: 2,
  });
  await student.save();

  console.log('\n✅ SafeRide database initialized with operational data!\n');
  console.log('Summary:');
  console.log(`  • Admin:    ${admin.name} (${admin.email})`);
  console.log(`  • Driver:   ${driver.name} (${driver.email}) -> Bus ${bus.busNumber}`);
  console.log(`  • Parent:   ${parent.name} (${parent.email}) -> Child: ${student.name} (${student.rollNumber})`);
  console.log(`  • Route:    ${route.name} (${stops.length} stops, ${route.totalDistanceKm} km)`);
  console.log(`  • Bus:      ${bus.busNumber} (${bus.plateNumber})`);
  console.log(`  • Trips:    0 (clean operational state; trips created on driver start)`);
  console.log(`  • Alerts:   0 (clean operational state)\n`);
  console.log(`Login Credentials (Password for all: ${DEMO_PASSWORD}):`);
  console.log('  ┌────────┬─────────────────────────┬──────────────────┐');
  console.log('  │ Role   │ Email                   │ Name             │');
  console.log('  ├────────┼─────────────────────────┼──────────────────┤');
  console.log(`  │ Admin  │ ${admin.email.padEnd(23)} │ ${admin.name.padEnd(16)} │`);
  console.log(`  │ Driver │ ${driver.email.padEnd(23)} │ ${driver.name.padEnd(16)} │`);
  console.log(`  │ Parent │ ${parent.email.padEnd(23)} │ ${parent.name.padEnd(16)} │`);
  console.log('  └────────┴─────────────────────────┴──────────────────┘\n');

  await mongoose.disconnect();
  process.exit(0);
}

if (require.main === module) {
  seedDatabase().catch(async (err) => {
    console.error('❌ Seed failed:', err);
    try {
      await mongoose.disconnect();
    } catch (_e) {
      // Ignore disconnect errors
    }
    process.exit(1);
  });
}

module.exports = { seedDatabase };
