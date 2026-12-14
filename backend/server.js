import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import authRoutes from './routes/authRoutes.js';
import ticketRoutes from './routes/ticketRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import User from './models/User.js';

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/zinmatt_support_crm';

const allowedOrigins = new Set(
  [
    'http://localhost:5173',
    process.env.CLIENT_ORIGIN,
    ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : []),
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : null,
  ]
    .map((origin) => origin?.trim().replace(/\/+$/, ''))
    .filter(Boolean)
);

function isAllowedOrigin(origin) {
  if (!origin) return true;
  const normalized = origin.trim().replace(/\/+$/, '');
  if (allowedOrigins.has(normalized)) return true;

  try {
    const { protocol, hostname } = new URL(normalized);
    if (protocol === 'https:' && hostname.endsWith('.vercel.app')) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

const corsOptions = {
  origin(origin, callback) {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cache-Control'],
};

let dbConnectionPromise = null;
let legacyIndexesChecked = false;

async function connectToDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!dbConnectionPromise) {
    dbConnectionPromise = mongoose
      .connect(MONGODB_URI, {
        serverSelectionTimeoutMS: 10000,
      })
      .then(async (conn) => {
        if (!legacyIndexesChecked) {
          legacyIndexesChecked = true;
          const dropped = await User.dropLegacyUniqueIndexes();
          if (dropped.length > 0) {
            console.log('Dropped legacy unique user indexes:', dropped.join(', '));
          }
        }
        return conn;
      })
      .catch((err) => {
        dbConnectionPromise = null;
        throw err;
      });
  }

  return dbConnectionPromise;
}

app.use(cors(corsOptions));
app.options('/{*splat}', cors(corsOptions));
app.use(express.json());

app.get('/api/health', async (_req, res) => {
  try {
    await connectToDatabase();
  } catch (err) {
    console.error('Health check MongoDB connection error:', err.message);
  }

  res.json({
    ok: true,
    service: 'Zinmatt Support CRM API',
    dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  });
});

app.use('/api', async (_req, _res, next) => {
  try {
    await connectToDatabase();
    return next();
  } catch (err) {
    err.status = 503;
    return next(err);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/admin', adminRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({
    message: err.message || 'Internal Server Error',
  });
});

const isDirectRun =
  Boolean(process.argv[1]) &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (!process.env.VERCEL && isDirectRun) {
  connectToDatabase()
    .then(() => {
      console.log('MongoDB connected successfully');
      app.listen(PORT, () => {
        console.log(`Zinmatt CRM Backend running on http://localhost:${PORT}`);
        console.log(
          `Allowed CORS origins: ${Array.from(allowedOrigins).join(', ')}, https://*.vercel.app`
        );
      });
    })
    .catch((err) => {
      console.error('MongoDB connection error:', err.message);
      process.exit(1);
    });
}

export default app;
