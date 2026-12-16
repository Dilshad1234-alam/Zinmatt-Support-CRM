import express from 'express';
import mongoose from 'mongoose';
import Ticket from '../models/Ticket.js';
import User, { DEPARTMENTS } from '../models/User.js';
import { adminOnly, protect } from '../middleware/authMiddleware.js';
import {
  buildRecentWork,
  computeUserMetrics,
  formatMinutes,
  getResolutionMinutes,
  isSolvedStatus,
  ticketBelongsToUser,
} from '../services/ticketService.js';

const router = express.Router();

// All routes in this file require ADMIN role
router.use(protect, adminOnly);

function serializeAdminUser(u) {
  return {
    id: u._id,
    _id: u._id,
    name: u.name,
    email: u.email,
    role: String(u.role || 'EXECUTIVE').trim().toUpperCase(),
    department: u.department || 'Support Team',
    isActive: u.isActive !== false,
    createdAt: u.createdAt,
  };
}

// GET /api/admin/overview — Global KPIs + charts breakdown
router.get('/overview', async (_req, res) => {
  try {
    const [tickets, users] = await Promise.all([
      Ticket.find({})
        .populate('assignedTo', 'name email department role isActive')
        .sort({ createdAt: -1 }),
      User.find({}).select('-password').sort({ createdAt: -1 }),
    ]);

    const kpis = {
      total: tickets.length,
      open: tickets.filter((t) => t.status === 'Open').length,
      pending: tickets.filter((t) => t.status === 'Pending').length,
      inProgress: tickets.filter((t) => t.status === 'In Progress').length,
      resolved: tickets.filter((t) => isSolvedStatus(t.status)).length,
      overdue: tickets.filter((t) => t.status === 'Overdue').length,
      unassigned: tickets.filter((t) => !t.assignedTo).length,
    };

    const resolvedTickets = tickets.filter((t) => isSolvedStatus(t.status));
    const overallAvgMinutes =
      resolvedTickets.length > 0
        ? Math.round(
            resolvedTickets.reduce(
              (acc, t) => acc + getResolutionMinutes(t),
              0
            ) / resolvedTickets.length
          )
        : 0;

    const employeePerformance = users
      .filter((u) => u.role === 'EXECUTIVE')
      .map((u) => ({
        ...serializeAdminUser(u),
        ...computeUserMetrics(tickets, u._id),
      }));

    const categoryMap = {};
    tickets.forEach((t) => {
      categoryMap[t.category] = (categoryMap[t.category] || 0) + 1;
    });
    const categoryBreakdown = Object.entries(categoryMap)
      .map(([name, count]) => ({
        name,
        count,
        percent:
          tickets.length > 0 ? Math.round((count / tickets.length) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    return res.json({
      kpis,
      overallAvgMinutes,
      overallAvgLabel: formatMinutes(overallAvgMinutes),
      employeePerformance,
      categoryBreakdown,
    });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to compute admin overview.' });
  }
});

// POST /api/admin/users — Admin creates a new team member account
router.post('/users', async (req, res) => {
  try {
    const { name, email, password, department, role } = req.body;

    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        message: 'Full Name, Work Email, and Password are required.',
      });
    }
    if (password.length < 6) {
      return res.status(400).json({
        message: 'Password must be at least 6 characters long.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        message: 'An account with this work email already exists.',
      });
    }

    const safeRole =
      String(role || '').toUpperCase() === 'ADMIN' ? 'ADMIN' : 'EXECUTIVE';

    const safeDepartment =
      safeRole === 'ADMIN'
        ? department && DEPARTMENTS.includes(department)
          ? department
          : 'Administration'
        : DEPARTMENTS.includes(department)
        ? department
        : 'Support Team';

    const newUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: safeRole,
      department: safeDepartment,
      isActive: true,
    });

    return res.status(201).json({
      message:
        safeRole === 'ADMIN'
          ? 'Admin / HOD account created successfully. Share the login email and password securely.'
          : 'Team member account created successfully. Share the login email and password with the team member.',
      credentialsReady: true,
      user: serializeAdminUser(newUser),
    });
  } catch (err) {
    console.error('Admin create user error:', err.message, 'keyValue:', err.keyValue);
    if (err.code === 11000 && err.keyValue?.email) {
      return res.status(409).json({
        message: 'An account with this work email already exists.',
      });
    }
    return res.status(err.code === 11000 ? 400 : 500).json({
      message: err.message || 'Failed to create team member account.',
    });
  }
});

// GET /api/admin/users — Executive Team directory + separate Admin / HOD accounts list
router.get('/users', async (_req, res) => {
  try {
    const [executives, adminUsers, tickets] = await Promise.all([
      User.find({ role: { $ne: 'ADMIN' } })
        .select('-password')
        .sort({ createdAt: -1 }),
      User.find({ role: 'ADMIN' })
        .select('-password')
        .sort({ createdAt: -1 }),
      Ticket.find({}).sort({ updatedAt: -1 }),
    ]);

    const directory = executives.map((u) => ({
      ...serializeAdminUser(u),
      ...computeUserMetrics(tickets, u._id),
      recentWork: buildRecentWork(tickets, u).slice(0, 6),
    }));

    const hodTickets = tickets.filter(
      (t) => String(t.createdByRole || '').toUpperCase() === 'ADMIN'
    );
    const admins = adminUsers.map((a) => {
      const aid = String(a._id);
      const ownHodTickets = hodTickets.filter(
        (t) => t.createdBy && String(t.createdBy._id || t.createdBy) === aid
      );
      const hodSolvedCount = ownHodTickets.filter((t) =>
        isSolvedStatus(t.status)
      ).length;
      return {
        ...serializeAdminUser(a),
        hodLoggedCount: ownHodTickets.length,
        hodSolvedCount,
        hodPendingCount: Math.max(0, ownHodTickets.length - hodSolvedCount),
      };
    });

    return res.json({ users: directory, admins });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to load team directory.' });
  }
});

// PATCH /api/admin/users/:id — Change department, activate/deactivate, or update role
router.patch('/users/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(String(req.params.id))) {
      return res.status(400).json({ message: 'Invalid team member ID.' });
    }
    const { department, isActive, role } = req.body;
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'Team member not found.' });
    }

    const validDepartments = [...DEPARTMENTS, 'Administration'];
    if (department && validDepartments.includes(String(department).trim())) {
      user.department = String(department).trim();
    }
    if (typeof isActive === 'boolean') {
      if (String(user._id) === String(req.user._id) && !isActive) {
        return res
          .status(400)
          .json({ message: 'You cannot deactivate your own admin account.' });
      }
      user.isActive = isActive;
    }
    if (typeof role === 'string' && role.trim()) {
      const normalizedRole = role.trim().toUpperCase();
      if (['ADMIN', 'EXECUTIVE'].includes(normalizedRole)) {
        user.role = normalizedRole;
      }
    }

    await user.save();
    return res.json({ user: serializeAdminUser(user) });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to update team member.' });
  }
});

// PATCH /api/admin/users/:id/reset-password — Admin resets a team member's password
router.patch('/users/:id/reset-password', async (req, res) => {
  try {
    const { password } = req.body;
    if (!password || password.length < 6) {
      return res.status(400).json({
        message: 'New password must be at least 6 characters long.',
      });
    }

    const user = await User.findById(req.params.id).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'Team member not found.' });
    }

    user.password = password;
    await user.save();

    return res.json({
      message: `Password updated for ${user.name}. Share the new password with them.`,
      user: serializeAdminUser(user),
    });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to reset password.' });
  }
});

// GET /api/admin/users/:id/tickets — Inspect a specific team member's live queue & recent work
router.get('/users/:id/tickets', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(String(req.params.id))) {
      return res.status(400).json({ message: 'Invalid team member ID.' });
    }
    const [user, allTickets] = await Promise.all([
      User.findById(req.params.id).select('-password'),
      Ticket.find({})
        .populate('assignedTo', 'name email department role isActive')
        .populate('createdBy', 'name email department role')
        .sort({ updatedAt: -1 }),
    ]);

    if (!user) {
      return res.status(404).json({ message: 'Team member not found.' });
    }

    const uid = String(user._id);
    const memberTickets = allTickets.filter((t) =>
      ticketBelongsToUser(t, uid)
    );

    return res.json({
      user: serializeAdminUser(user),
      tickets: memberTickets,
      metrics: computeUserMetrics(allTickets, user._id),
      recentWork: buildRecentWork(allTickets, user),
    });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to inspect member queue.' });
  }
});

export default router;
