import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

function signToken(userId) {
  return jwt.sign(
    { id: userId },
    process.env.JWT_SECRET || 'zinmatt_crm_super_secret_jwt_key_2026',
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function serializeUser(user) {
  return {
    id: user._id,
    _id: user._id,
    name: user.name,
    email: user.email,
    role: String(user.role || 'EXECUTIVE').trim().toUpperCase(),
    department: user.department || 'Support Team',
    isActive: user.isActive !== false,
    createdAt: user.createdAt,
  };
}

// POST /api/auth/register — Public self-registration is disabled; only Admins create accounts via /api/admin/users
router.post('/register', (_req, res) => {
  return res.status(403).json({
    message:
      'Self-registration is disabled. Please ask your Admin / HOD for your login email and password.',
  });
});

// POST /api/auth/login — Reads fresh user & role directly from MongoDB
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email?.trim() || !password) {
      return res
        .status(400)
        .json({ message: 'Work email and password are required.' });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select('+password');

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({
        message: 'Your account is currently deactivated. Contact your HOD.',
      });
    }

    const token = signToken(user._id);
    return res.json({
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Login failed.' });
  }
});

// GET /api/auth/me — Always fetches latest user document & role from MongoDB
router.get('/me', protect, async (req, res) => {
  try {
    const freshUser = await User.findById(req.user._id).select('-password');
    if (!freshUser) {
      return res.status(401).json({ message: 'Account no longer exists.' });
    }
    res.set('Cache-Control', 'no-store');
    return res.json({ user: serializeUser(freshUser) });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to verify session.' });
  }
});

// PATCH /api/auth/profile — Update logged-in user's name, email, and/or password
router.patch('/profile', protect, async (req, res) => {
  try {
    const { name, email, currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'Account not found.' });
    }

    if (typeof name === 'string') {
      const trimmedName = name.trim();
      if (!trimmedName) {
        return res.status(400).json({ message: 'Full Name cannot be empty.' });
      }
      user.name = trimmedName;
    }

    if (typeof email === 'string' && email.trim()) {
      const normalizedEmail = email.trim().toLowerCase();
      if (normalizedEmail !== user.email) {
        const duplicate = await User.findOne({
          email: normalizedEmail,
          _id: { $ne: user._id },
        });
        if (duplicate) {
          return res.status(409).json({
            message: 'This work email is already in use by another account.',
          });
        }
        user.email = normalizedEmail;
      }
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({
          message: 'Please enter your current password to set a new password.',
        });
      }
      const isMatch = await user.matchPassword(currentPassword);
      if (!isMatch) {
        return res
          .status(400)
          .json({ message: 'Current password is incorrect.' });
      }
      if (String(newPassword).length < 6) {
        return res.status(400).json({
          message: 'New password must be at least 6 characters long.',
        });
      }
      user.password = String(newPassword);
    }

    await user.save();

    return res.json({
      message: newPassword
        ? 'Profile and password updated successfully.'
        : 'Profile settings updated successfully.',
      user: serializeUser(user),
    });
  } catch (err) {
    if (err.code === 11000 && err.keyValue?.email) {
      return res.status(409).json({
        message: 'This work email is already in use by another account.',
      });
    }
    return res
      .status(500)
      .json({ message: err.message || 'Failed to update account settings.' });
  }
});

export default router;
