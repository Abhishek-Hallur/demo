// ─── Load environment variables first ────────────────────────────────────────
require('dotenv').config();

/**
 * Validate required environment variables synchronously before booting.
 * Exits immediately if critical secrets/URIs are missing, or if production
 * uses an insecure/short JWT_SECRET.
 */
function validateEnv() {
  const missing = [];
  if (!process.env.MONGODB_URI || !process.env.MONGODB_URI.trim()) {
    missing.push('MONGODB_URI');
  }
  if (!process.env.JWT_SECRET || !process.env.JWT_SECRET.trim()) {
    missing.push('JWT_SECRET');
  }
  if (missing.length > 0) {
    console.error(`❌ Missing required environment variable(s): ${missing.join(', ')}`);
    process.exit(1);
  }

  if (process.env.NODE_ENV === 'production') {
    const secret = process.env.JWT_SECRET.trim();
    const placeholders = new Set([
      'your_super_secret_jwt_key_change_this',
      'changeme',
      'secret',
      'jwt_secret',
    ]);
    if (secret.length < 32 || placeholders.has(secret.toLowerCase())) {
      console.error(
        '❌ JWT_SECRET must be a strong random string of at least 32 characters in production.'
      );
      process.exit(1);
    }
  }
}

validateEnv();

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');

// ─── Database connection ──────────────────────────────────────────────────────
const connectDB = require('./config/db');

// ─── Route modules ────────────────────────────────────────────────────────────
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const driverRoutes = require('./routes/driver');
const parentRoutes = require('./routes/parent');

// ─── Socket.IO tracking module ────────────────────────────────────────────────
const setupTrackingSocket = require('./socket/tracking');

// ─── Bootstrap app ────────────────────────────────────────────────────────────
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const server = http.createServer(app);

// ─── Socket.IO setup ─────────────────────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Store io on the Express app so route handlers can emit real-time events via req.app.get('io')
app.set('io', io);

// ─── Middleware ───────────────────────────────────────────────────────────────

// Security headers (allow cross-origin resource loading for local client/assets)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Gzip response compression
app.use(compression());

// Cross-Origin Resource Sharing — allow requests from the React client
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);

// Parse incoming JSON and URL-encoded bodies with bounded payload size
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Rate limiters
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again later.',
  },
});

const sosLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many SOS requests, please wait before sending another.',
  },
});

app.use('/api', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/driver/sos', sosLimiter);

// Attach the io instance to req so routes can emit events if needed
app.use((req, _res, next) => {
  req.io = io;
  next();
});

// ─── API Routes ───────────────────────────────────────────────────────────────

app.use('/api/auth', authRoutes);     // Login, register, /me
app.use('/api/admin', adminRoutes);   // Admin CRUD operations
app.use('/api/driver', driverRoutes); // Driver trip management
app.use('/api/parent', parentRoutes); // Parent tracking & alerts

// Health check endpoint — verifies MongoDB readiness
app.get('/api/health', (_req, res) => {
  const isConnected = mongoose.connection.readyState === 1;
  res.status(isConnected ? 200 : 503).json({
    success: isConnected,
    status: isConnected ? 'ok' : 'degraded',
    db: isConnected ? 'connected' : 'disconnected',
    uptime: Math.round(process.uptime()),
    timestamp: new Date(),
  });
});

// 404 JSON handler for unknown /api/* routes and unmatched paths
app.use('/api/*', (_req, res) => {
  res.status(404).json({ success: false, message: 'API route not found' });
});

app.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Central Express error handler — logs full error server-side without leaking 500 internals
app.use((err, req, res, _next) => {
  console.error(`❌ Unhandled error on ${req.method} ${req.originalUrl}:`, err);
  const status = err.status || err.statusCode || 500;
  const message = status < 500 && err.message ? err.message : 'Internal server error';
  res.status(status).json({
    success: false,
    message,
  });
});

// ─── Socket.IO event handlers ─────────────────────────────────────────────────

// Delegate Socket.IO JWT auth, room auto-joining, and live GPS tracking
setupTrackingSocket(io);

// ─── Connect to DB then start server ─────────────────────────────────────────

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  connectDB().then(() => {
    server.listen(PORT, () => {
      console.log(`🚀 SafeRide server running on http://localhost:${PORT}`);
    });
  });
}

module.exports = { app, server, io, connectDB };

// ─── Graceful Shutdown & Process Error Handling ──────────────────────────────

let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`\n🛑 Received ${signal}. Shutting down gracefully...`);

  const forceTimer = setTimeout(() => {
    console.error('⚠️ Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
  forceTimer.unref();

  try {
    await new Promise((resolve) => {
      io.close(() => resolve());
    });
    await new Promise((resolve) => {
      if (!server.listening) return resolve();
      server.close((err) => {
        if (err && err.code !== 'ERR_SERVER_NOT_RUNNING') {
          console.error('HTTP server close error:', err.message);
        }
        resolve();
      });
    });
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    clearTimeout(forceTimer);
    console.log('✅ Graceful shutdown complete');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error during shutdown:', err);
    clearTimeout(forceTimer);
    process.exit(1);
  }
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  console.error('❌ Unhandled Promise Rejection:', reason);
});

