/**
 * SafeRide Bus GPS Simulator (server/simulator.js)
 *
 * Moves a bus smoothly along its assigned route stops (or built-in Bengaluru
 * demo waypoints if fewer than 2 stops exist) and emits live GPS updates via
 * Socket.IO (`driver:location`) so you can demo SafeRide without a real GPS.
 *
 * Usage:
 *   node simulator.js --email driver@saferide.com --password password123
 *   node simulator.js --demo
 *   node simulator.js --help
 */

const path = require('path');

// Load environment variables from server/.env if present
try {
  require('dotenv').config({ path: path.join(__dirname, '.env') });
} catch (_err) {
  // Optional: simulator still works with CLI flags / defaults if dotenv fails
}

// Resolve socket.io-client from server/node_modules, or fall back to client/node_modules
let io;
try {
  ({ io } = require('socket.io-client'));
} catch (_serverPkgErr) {
  try {
    ({ io } = require(path.join(__dirname, '..', 'client', 'node_modules', 'socket.io-client')));
  } catch (_clientPkgErr) {
    console.error(
      '[SIM] Error: Could not find "socket.io-client".\n' +
        '      Run "npm install socket.io-client" inside the server/ folder and try again.'
    );
    process.exit(1);
  }
}

// Built-in Bengaluru demo waypoints (used in --demo mode or if route has < 2 stops)
const BENGALURU_DEMO_STOPS = [
  { name: 'Koramangala 4th Block', lat: 12.9352, lng: 77.6245, sequence: 1 },
  { name: 'Indiranagar', lat: 12.9784, lng: 77.6408, sequence: 2 },
  { name: 'MG Road', lat: 12.9756, lng: 77.6066, sequence: 3 },
  { name: 'Cubbon Park', lat: 12.9763, lng: 77.5929, sequence: 4 },
  { name: 'Vidhana Soudha School', lat: 12.9797, lng: 77.5912, sequence: 5 },
];

const STEPS_PER_SEGMENT = 9; // Intermediate GPS ticks between each pair of stops

// ─── CLI Argument & Config Parsing ───────────────────────────────────────────

function printHelp() {
  console.log(`
SafeRide Bus GPS Simulator
==========================

Usage:
  node simulator.js --email <driverEmail> --password <password> [options]
  node simulator.js --demo [options]

Options:
  --email <email>       Driver email (or set SIM_EMAIL in env)
  --password <pass>     Driver password (or set SIM_PASSWORD in env)
  --url <serverUrl>     Backend base URL (or set SERVER_URL, default: http://localhost:5000)
  --interval <ms>       Update interval in ms (or set SIM_INTERVAL_MS, default: 3000)
  --auto-end            Automatically call POST /api/driver/trip/end on Ctrl+C (SIGINT)
  --demo                Run offline simulation in terminal without connecting to server
  -h, --help            Show this help message and exit

Environment Variables:
  SERVER_URL            Default: http://localhost:5000
  SIM_EMAIL             Default: driver@saferide.com
  SIM_PASSWORD          Default: SafeRide@123
  SIM_INTERVAL_MS       Default: 3000

Examples:
  node simulator.js
  node simulator.js --email driver@saferide.com --password SafeRide@123
  node simulator.js --email driver@saferide.com --password SafeRide@123 --interval 2000 --auto-end
  SIM_EMAIL=driver@saferide.com SIM_PASSWORD=SafeRide@123 node simulator.js
  node simulator.js --demo
`);
}

function parseArgs(argv) {
  const args = {
    serverUrl: process.env.SERVER_URL || 'http://localhost:5000',
    email: process.env.SIM_EMAIL || 'driver@saferide.com',
    password: process.env.SIM_PASSWORD || 'SafeRide@123',
    intervalMs: Number(process.env.SIM_INTERVAL_MS || 3000),
    autoEnd: false,
    demo: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];

    if (token === '--help' || token === '-h') {
      args.help = true;
    } else if (token === '--auto-end') {
      args.autoEnd = true;
    } else if (token === '--demo') {
      args.demo = true;
    } else if (token === '--email' && argv[i + 1]) {
      args.email = argv[++i];
    } else if (token.startsWith('--email=')) {
      args.email = token.slice('--email='.length);
    } else if (token === '--password' && argv[i + 1]) {
      args.password = argv[++i];
    } else if (token.startsWith('--password=')) {
      args.password = token.slice('--password='.length);
    } else if (token === '--interval' && argv[i + 1]) {
      args.intervalMs = Number(argv[++i]);
    } else if (token.startsWith('--interval=')) {
      args.intervalMs = Number(token.slice('--interval='.length));
    } else if (token === '--url' && argv[i + 1]) {
      args.serverUrl = argv[++i];
    } else if (token.startsWith('--url=')) {
      args.serverUrl = token.slice('--url='.length);
    }
  }

  // Strip trailing slash from serverUrl
  args.serverUrl = args.serverUrl.replace(/\/+$/, '');

  if (!Number.isFinite(args.intervalMs) || args.intervalMs < 250) {
    console.warn('[SIM] Invalid interval provided; falling back to 3000 ms.');
    args.intervalMs = 3000;
  }

  return args;
}

// ─── Geo & Math Helpers ──────────────────────────────────────────────────────

/**
 * Haversine distance between two coordinates in meters.
 */
function distanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000; // Earth radius in meters
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Find the nearest stop to the current (lat, lng) coordinate.
 */
function findNearestStop(lat, lng, stops) {
  let nearest = stops[0];
  let minDist = Infinity;

  for (const stop of stops) {
    const dist = distanceMeters(lat, lng, stop.lat, stop.lng);
    if (dist < minDist) {
      minDist = dist;
      nearest = stop;
    }
  }

  return { stop: nearest, distanceM: minDist };
}

/**
 * Offset a GPS point ~280 meters laterally (perpendicular to the segment direction)
 * to simulate a realistic route deviation alert.
 */
function applyLateralDeviation(lat, lng, stopA, stopB, offsetMeters = 280) {
  const metersPerDegLat = 111320;
  const metersPerDegLng = 111320 * Math.cos((lat * Math.PI) / 180);

  // Segment direction vector in meters
  const dNorth = (stopB.lat - stopA.lat) * metersPerDegLat;
  const dEast = (stopB.lng - stopA.lng) * metersPerDegLng;
  const length = Math.hypot(dNorth, dEast);

  if (length < 1) {
    // Fallback if consecutive stops have identical coordinates
    return {
      lat: Number((lat + offsetMeters / metersPerDegLat).toFixed(6)),
      lng: Number(lng.toFixed(6)),
    };
  }

  // Unit perpendicular vector (-east, north)
  const perpNorth = -dEast / length;
  const perpEast = dNorth / length;

  return {
    lat: Number((lat + (perpNorth * offsetMeters) / metersPerDegLat).toFixed(6)),
    lng: Number((lng + (perpEast * offsetMeters) / metersPerDegLng).toFixed(6)),
  };
}

/**
 * Random float between min and max, rounded to 1 decimal place.
 */
function randomBetween(min, max) {
  return Number((min + Math.random() * (max - min)).toFixed(1));
}

// ─── HTTP API Helpers ────────────────────────────────────────────────────────

async function apiRequest(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
  } catch (err) {
    throw new Error(`Network error calling ${url}: ${err.message}`);
  }

  const text = await response.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch (_parseErr) {
    json = { message: text };
  }

  return { ok: response.ok, status: response.status, data: json };
}

/**
 * Step 1: Log in as a driver (or admin) to obtain a JWT token.
 */
async function loginDriver(serverUrl, email, password) {
  console.log(`[SIM] Logging in as ${email} at ${serverUrl}...`);
  const res = await apiRequest(`${serverUrl}/api/auth/login`, {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok || !res.data.token) {
    const reason =
      res.data.message ||
      (Array.isArray(res.data.errors) ? res.data.errors.map((e) => e.msg).join(', ') : null) ||
      `HTTP ${res.status}`;
    throw new Error(`Login failed: ${reason}`);
  }

  console.log(`[SIM] Authenticated as ${res.data.user?.name || email} (${res.data.user?.role}).`);
  return res.data.token;
}

/**
 * Step 2: Fetch active trip or start a new one automatically.
 * Handles both Phase 1 (`{ data: trip }`, 404 when none) and
 * Phase 2 (`{ data: { trip, bus } }` or `{ trip, bus }`) response shapes.
 */
async function getOrStartTrip(serverUrl, token) {
  const authHeaders = { Authorization: `Bearer ${token}` };

  console.log('[SIM] Checking for an active trip...');
  const activeRes = await apiRequest(`${serverUrl}/api/driver/trip/active`, {
    method: 'GET',
    headers: authHeaders,
  });

  let trip = null;
  let bus = null;

  if (activeRes.ok) {
    const body = activeRes.data?.data ?? activeRes.data;
    if (body && body.trip !== undefined) {
      trip = body.trip;
      bus = body.bus || trip?.busId || null;
    } else if (body && body._id) {
      // Phase 1 shape where `data` is the trip document itself
      trip = body;
      bus = body.busId || null;
    }
  } else if (activeRes.status !== 404) {
    throw new Error(
      `Failed to check active trip: ${activeRes.data?.message || `HTTP ${activeRes.status}`}`
    );
  }

  // No active trip yet -> start one automatically
  if (!trip) {
    console.log('[SIM] No active trip found. Starting a new trip...');
    const startRes = await apiRequest(`${serverUrl}/api/driver/trip/start`, {
      method: 'POST',
      headers: authHeaders,
    });

    if (!startRes.ok) {
      throw new Error(
        `Could not start trip: ${startRes.data?.message || `HTTP ${startRes.status}`}. ` +
          'Make sure this driver has an active bus and route assigned in the Admin dashboard.'
      );
    }

    const startBody = startRes.data?.data ?? startRes.data;
    trip = startBody?.trip || startBody;
    bus = startBody?.bus || bus || trip?.busId || null;

    // Re-fetch /active so we get populated bus & route stops if start returned only IDs
    const refreshRes = await apiRequest(`${serverUrl}/api/driver/trip/active`, {
      method: 'GET',
      headers: authHeaders,
    });
    if (refreshRes.ok) {
      const refreshBody = refreshRes.data?.data ?? refreshRes.data;
      if (refreshBody && refreshBody.trip !== undefined) {
        trip = refreshBody.trip || trip;
        bus = refreshBody.bus || trip?.busId || bus;
      } else if (refreshBody && refreshBody._id) {
        trip = refreshBody;
        bus = refreshBody.busId || bus;
      }
    }
  } else {
    console.log(`[SIM] Resuming existing active trip (${trip._id}).`);
  }

  const tripId = String(trip._id);
  const busObj = typeof bus === 'object' && bus !== null ? bus : trip.busId;
  const busId = String(typeof busObj === 'object' && busObj !== null ? busObj._id : busObj);
  const busNumber =
    (typeof busObj === 'object' && busObj?.busNumber) || 'BUS-SIM';

  // Extract and sort stops by sequence
  const rawRoute =
    (typeof busObj === 'object' && busObj?.routeId && typeof busObj.routeId === 'object'
      ? busObj.routeId
      : null) ||
    (typeof trip.routeId === 'object' ? trip.routeId : null);

  const rawStops = Array.isArray(rawRoute?.stops) ? rawRoute.stops : [];
  const validStops = rawStops
    .filter((s) => s && typeof s.lat === 'number' && typeof s.lng === 'number')
    .sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0));

  return { tripId, busId, busNumber, routeName: rawRoute?.name || null, stops: validStops };
}

// ─── Simulation Loop ─────────────────────────────────────────────────────────

/**
 * Generates the next interpolated GPS coordinate and realistic speed/events.
 */
function createRouteStepper(stops) {
  let segmentIndex = 0;
  let stepInSegment = 0;
  let totalSteps = 0;

  return function nextPoint() {
    totalSteps += 1;

    const stopA = stops[segmentIndex];
    const stopB = stops[segmentIndex + 1];

    // Linear interpolation fraction t in [0, 1]
    const t = stepInSegment / STEPS_PER_SEGMENT;
    let lat = Number((stopA.lat + (stopB.lat - stopA.lat) * t).toFixed(6));
    let lng = Number((stopA.lng + (stopB.lng - stopA.lng) * t).toFixed(6));

    // Normal cruising speed: 22–36 km/h
    let speed = randomBetween(22, 36);

    // ~10% chance: overspeed burst (48–58 km/h)
    const isOverspeed = Math.random() < 0.1;
    if (isOverspeed) {
      speed = randomBetween(48, 58);
      console.log(`[SIM] Overspeed burst! (${speed} km/h)`);
    }

    // ~8% chance: ~280m lateral route deviation
    const isDeviation = Math.random() < 0.08;
    if (isDeviation) {
      const deviated = applyLateralDeviation(lat, lng, stopA, stopB, 280);
      lat = deviated.lat;
      lng = deviated.lng;
      console.log('[SIM] Route deviation simulated! (~280m lateral offset)');
    }

    const { stop: nearestStop, distanceM } = findNearestStop(lat, lng, stops);

    // Advance along segment, then to next segment, looping at the end of the route
    stepInSegment += 1;
    if (stepInSegment > STEPS_PER_SEGMENT) {
      stepInSegment = 0;
      segmentIndex += 1;
      if (segmentIndex >= stops.length - 1) {
        segmentIndex = 0;
        console.log(`[SIM] Reached final stop (${stopB.name}). Looping back to start...`);
      }
    }

    return {
      step: totalSteps,
      lat,
      lng,
      speed,
      nearestStop,
      distanceM,
      timestamp: new Date().toISOString(),
    };
  };
}

function logStep(busNumber, point) {
  const distText =
    point.distanceM >= 1000
      ? `${(point.distanceM / 1000).toFixed(2)} km`
      : `${Math.round(point.distanceM)} m`;

  console.log(
    `[SIM] Step #${point.step} | Bus ${busNumber} | ` +
      `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)} | ` +
      `${point.speed} km/h | Nearest: ${point.nearestStop.name} (${distText})`
  );
}

// ─── Main Entrypoint ─────────────────────────────────────────────────────────

async function main() {
  if (typeof fetch !== 'function') {
    console.error('[SIM] Node.js 18+ is required (built-in fetch not found).');
    process.exit(1);
  }

  const config = parseArgs(process.argv.slice(2));

  if (config.help) {
    printHelp();
    process.exit(0);
  }

  // Offline demo mode (no server login or Socket.IO connection required)
  if (config.demo) {
    console.log('[SIM] Running in offline --demo mode (no backend/Socket.IO connection).');
    console.log('[SIM] Pass --email and --password to stream live updates to SafeRide.');
    console.log(`[SIM] Interval: ${config.intervalMs} ms | Route: Bengaluru Demo (5 stops)\n`);

    const nextPoint = createRouteStepper(BENGALURU_DEMO_STOPS);
    const tick = () => logStep('DEMO-BUS', nextPoint());
    tick();
    const timer = setInterval(tick, config.intervalMs);

    process.on('SIGINT', () => {
      clearInterval(timer);
      console.log('\n[SIM] Demo simulator stopped.');
      process.exit(0);
    });
    return;
  }

  // Require credentials when not in --demo mode
  if (!config.email || !config.password) {
    console.error('[SIM] Missing driver credentials.\n');
    console.error('Provide --email and --password (or SIM_EMAIL / SIM_PASSWORD env vars),');
    console.error('or run with --demo for an offline terminal simulation.\n');
    printHelp();
    process.exit(1);
  }

  // Step 1: Login
  const token = await loginDriver(config.serverUrl, config.email, config.password);

  // Step 2: Check active trip or start a new one
  const tripInfo = await getOrStartTrip(config.serverUrl, token);

  // Step 3: Select route stops or fall back to Bengaluru demo waypoints
  let stops = tripInfo.stops;
  if (stops.length < 2) {
    console.log(
      '[SIM] Route has fewer than 2 stops in DB; falling back to built-in Bengaluru demo waypoints.'
    );
    stops = BENGALURU_DEMO_STOPS;
  }

  console.log(
    `[SIM] Trip ready: tripId=${tripInfo.tripId}, bus=${tripInfo.busNumber} (${tripInfo.busId})`
  );
  console.log(
    `[SIM] Route: ${tripInfo.routeName || 'Bengaluru Demo'} (${stops.length} stops) | Interval: ${config.intervalMs} ms`
  );

  // Step 4: Connect to Socket.IO with JWT auth and emit driver:location every intervalMs
  const socket = io(config.serverUrl, {
    auth: { token },
    transports: ['websocket', 'polling'],
  });

  const nextPoint = createRouteStepper(stops);
  let intervalId = null;
  let isShuttingDown = false;

  const emitLocation = () => {
    if (!socket.connected) return;
    const point = nextPoint();
    const payload = {
      tripId: tripInfo.tripId,
      busId: tripInfo.busId,
      lat: point.lat,
      lng: point.lng,
      speed: point.speed,
      timestamp: point.timestamp,
    };

    socket.emit('driver:location', payload);
    logStep(tripInfo.busNumber, point);
  };

  socket.on('connect', () => {
    console.log(`[SIM] Socket.IO connected (${socket.id}). Streaming live GPS updates...\n`);
    socket.emit('join:bus', tripInfo.busId);

    // Emit first update immediately, then on interval
    if (!intervalId) {
      emitLocation();
      intervalId = setInterval(emitLocation, config.intervalMs);
    }
  });

  socket.on('connect_error', (err) => {
    console.error(`[SIM] Socket.IO connection error: ${err.message}`);
  });

  socket.on('disconnect', (reason) => {
    if (!isShuttingDown) {
      console.warn(`[SIM] Socket.IO disconnected: ${reason}`);
    }
  });

  // Clean shutdown on Ctrl+C (SIGINT) or SIGTERM
  const shutdown = async () => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    console.log('\n[SIM] Stopping simulator...');
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }

    if (config.autoEnd) {
      try {
        console.log('[SIM] --auto-end enabled: ending active trip...');
        const endRes = await apiRequest(`${config.serverUrl}/api/driver/trip/end`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (endRes.ok) {
          console.log('[SIM] Trip ended cleanly on server.');
        } else {
          console.warn(
            `[SIM] Could not end trip automatically: ${endRes.data?.message || `HTTP ${endRes.status}`}`
          );
        }
      } catch (err) {
        console.warn(`[SIM] Error ending trip: ${err.message}`);
      }
    }

    socket.disconnect();
    console.log('[SIM] Disconnected. Goodbye!');
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(`[SIM] Fatal error: ${err.message}`);
  process.exit(1);
});
