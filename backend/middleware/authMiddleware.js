import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res
        .status(401)
        .json({ message: 'Unauthorized: No authentication token provided.' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || 'zinmatt_crm_super_secret_jwt_key_2026'
    );

    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res
        .status(401)
        .json({ message: 'Unauthorized: Account no longer exists.' });
    }
    if (!user.isActive) {
      return res.status(403).json({
        message: 'Your account has been deactivated by an Administrator.',
      });
    }

    req.user = user;
    next();
  } catch {
    return res
      .status(401)
      .json({ message: 'Unauthorized: Invalid or expired session token.' });
  }
}

export function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== 'ADMIN') {
    return res
      .status(403)
      .json({ message: 'Forbidden: Administrator / HOD privileges required.' });
  }
  next();
}
