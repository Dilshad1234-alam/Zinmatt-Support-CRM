import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import authRoutes from './routes/authRoutes.js';
import ticketRoutes from './routes/ticketRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import User from './models/User.js';

const app = express();
const PORT = 5000;
const CLIENT_ORIGIN = (
  process.env.CLIENT_ORIGIN || 'http://localhost:5173'
).trim();
const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/zinmatt_support_crm';

const corsOptions = {
  origin(origin, callback) {
    if (!origin || origin === CLIENT_ORIGIN) {
      return callback(null, true);
    }
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cache-Control'],
};

app.use(cors(corsOptions));
app.options('/{*splat}', cors(corsOptions));
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'Zinmatt Support CRM API',
    dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  });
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

mongoose
  .connect(MONGODB_URI)
  .then(async () => {
    console.log('MongoDB connected successfully');
    const dropped = await User.dropLegacyUniqueIndexes();
    if (dropped.length > 0) {
      console.log('Dropped legacy unique user indexes:', dropped.join(', '));
    }
    app.listen(PORT, () => {
      console.log(`Zinmatt CRM Backend running on http://localhost:${PORT}`);
      console.log(`Allowed CORS origin: ${CLIENT_ORIGIN}`);
    });
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  });
