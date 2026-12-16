import express from 'express';
import mongoose from 'mongoose';
import Ticket, {
  normalizeActorRole,
  normalizeForwardValue,
  normalizeTicketStatus,
} from '../models/Ticket.js';
import User, { DEPARTMENTS } from '../models/User.js';
import { adminOnly, protect } from '../middleware/authMiddleware.js';
import {
  computeUserMetrics,
  isSolvedStatus,
  notifyWebhook,
} from '../services/ticketService.js';

const router = express.Router();

const POPULATE_ASSIGNEE = [
  {
    path: 'assignedTo',
    select: 'name email role department isActive',
  },
  {
    path: 'createdBy',
    select: 'name email role department',
  },
];

function isValidObjectId(id) {
  return Boolean(id) && mongoose.Types.ObjectId.isValid(String(id));
}

function buildCreatedAtRangeFilter({ period, from, to } = {}) {
  const range = {};
  const p = String(period || '').trim().toLowerCase();

  if (p && p !== 'all' && p !== 'all_time') {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const year = Number(parts.find((x) => x.type === 'year')?.value);
    const month = Number(parts.find((x) => x.type === 'month')?.value);
    const day = Number(parts.find((x) => x.type === 'day')?.value);
    const pad = (n) => String(n).padStart(2, '0');
    const istMidnight = (y, m, d) =>
      new Date(`${y}-${pad(m)}-${pad(d)}T00:00:00+05:30`);

    if (p === 'day' || p === 'today') {
      range.$gte = istMidnight(year, month, day);
    } else if (p === 'week') {
      const todayStart = istMidnight(year, month, day);
      const weekday = new Date(todayStart.getTime() + 5.5 * 3600000).getUTCDay();
      const offsetDays = weekday === 0 ? 6 : weekday - 1;
      range.$gte = new Date(todayStart.getTime() - offsetDays * 86400000);
    } else if (p === 'month') {
      range.$gte = istMidnight(year, month, 1);
    } else if (p === 'year') {
      range.$gte = istMidnight(year, 1, 1);
    }
  }

  if (from) {
    const parsedFrom = new Date(from);
    if (!Number.isNaN(parsedFrom.getTime())) {
      range.$gte = parsedFrom;
    }
  }
  if (to) {
    const parsedTo = new Date(to);
    if (!Number.isNaN(parsedTo.getTime())) {
      range.$lte = parsedTo;
    }
  }

  return Object.keys(range).length > 0 ? range : null;
}

function deriveSubjectFromProblem(problemText = '') {
  const clean = String(problemText).trim().replace(/\s+/g, ' ');
  if (!clean) return 'Student Call Doubt';
  return clean.length > 60 ? `${clean.slice(0, 57)}...` : clean;
}

function canModifyTicket(ticket, user) {
  if (!ticket || !user) return false;
  if (user.role === 'ADMIN') return true;
  const uid = String(user._id);
  const isAssignee =
    ticket.assignedTo && String(ticket.assignedTo) === uid;
  const isCreator =
    ticket.createdBy && String(ticket.createdBy) === uid;
  const isSameDept =
    Boolean(user.department) &&
    (ticket.department === user.department ||
      ticket.forwardedTo === user.department);
  return Boolean(isAssignee || isCreator || isSameDept);
}

// GET /api/tickets/student-history?mobile=... — Full doubt history for a student by mobile number
router.get('/student-history', protect, async (req, res) => {
  try {
    const rawMobile = String(req.query.mobile || '').trim();
    const digits = rawMobile.replace(/\D/g, '');
    if (digits.length < 10) {
      return res.json({ count: 0, student: null, tickets: [] });
    }

    const last10 = digits.slice(-10);
    const flexiblePattern = last10.split('').join('[\\s\\-()+]*');
    const regex = new RegExp(`${flexiblePattern}$`);

    const tickets = await Ticket.find({ studentPhone: { $regex: regex } })
      .populate(POPULATE_ASSIGNEE)
      .sort({ createdAt: -1 });

    const latest = tickets[0] || null;
    const student = latest
      ? {
          studentName: latest.studentName,
          studentPhone: latest.studentPhone,
          batch: latest.batch || latest.courseBatch || '',
          course: latest.course || '',
        }
      : null;

    return res.json({
      count: tickets.length,
      student,
      tickets,
    });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to load student doubt history.' });
  }
});

// GET /api/tickets/executives — Active executives list for transfer/assignment
router.get('/executives', protect, async (_req, res) => {
  try {
    const executives = await User.find({
      role: { $ne: 'ADMIN' },
      isActive: true,
    })
      .select('name email role department isActive')
      .sort({ name: 1 });
    return res.json({ executives });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to load executives list.' });
  }
});

// GET /api/tickets/my — Logged-in executive's strictly scoped student doubts
router.get('/my', protect, async (req, res) => {
  try {
    const { status, search, period, from, to } = req.query;
    const ownershipFilter = {
      $or: [
        { assignedTo: req.user._id },
        { assignedTo: null, createdBy: req.user._id },
      ],
    };
    const filter = { ...ownershipFilter };
    if (status && status !== 'ALL') {
      const normalized = normalizeTicketStatus(status);
      filter.status = normalized || status;
    }
    const createdAtRange = buildCreatedAtRangeFilter({ period, from, to });
    if (createdAtRange) {
      filter.createdAt = createdAtRange;
    }

    let tickets = await Ticket.find(filter)
      .populate(POPULATE_ASSIGNEE)
      .sort({ createdAt: -1 });

    if (search?.trim()) {
      const q = search.trim().toLowerCase();
      tickets = tickets.filter((t) =>
        [
          t.ticketCode,
          t.studentName,
          t.studentPhone,
          t.studentEmail,
          t.course,
          t.batch,
          t.courseBatch,
          t.courseName,
          t.callResponse,
          t.forwardedTo,
          t.subject,
          t.description,
          t.solutionGiven,
          t.category,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q)
      );
    }

    const allMyTickets = await Ticket.find(ownershipFilter);
    const metrics = computeUserMetrics(allMyTickets, req.user._id);

    return res.json({ tickets, metrics });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to load your doubts.' });
  }
});

// GET /api/tickets/department — Unassigned Team doubts or forwarded doubts matching the executive's department
router.get('/department', protect, async (req, res) => {
  try {
    const filter =
      req.user.role === 'ADMIN'
        ? { assignedTo: null }
        : {
            $or: [
              { forwardedTo: req.user.department },
              {
                department: req.user.department,
                assignedTo: null,
                createdByRole: 'EXECUTIVE',
              },
            ],
          };

    const tickets = await Ticket.find(filter)
      .populate(POPULATE_ASSIGNEE)
      .sort({ createdAt: -1 });

    return res.json({ tickets });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to load department queue.' });
  }
});

// GET /api/tickets/all — Admin master database across all departments
router.get('/all', protect, adminOnly, async (req, res) => {
  try {
    const {
      department,
      assignedTo,
      status,
      priority,
      source,
      search,
      period,
      from,
      to,
    } = req.query;
    const filter = {};

    if (department && department !== 'ALL') filter.department = department;
    if (status && status !== 'ALL') {
      filter.status = normalizeTicketStatus(status) || status;
    }
    if (priority && priority !== 'ALL') filter.priority = priority;
    if (source && String(source).toUpperCase() !== 'ALL') {
      filter.createdByRole = normalizeActorRole(String(source), 'EXECUTIVE');
    }
    if (assignedTo && assignedTo !== 'ALL') {
      if (assignedTo === 'UNASSIGNED') {
        filter.assignedTo = null;
      } else if (isValidObjectId(assignedTo)) {
        filter.assignedTo = assignedTo;
      }
    }
    const createdAtRange = buildCreatedAtRangeFilter({ period, from, to });
    if (createdAtRange) {
      filter.createdAt = createdAtRange;
    }

    let tickets = await Ticket.find(filter)
      .populate(POPULATE_ASSIGNEE)
      .sort({ createdAt: -1 });

    if (search?.trim()) {
      const q = search.trim().toLowerCase();
      tickets = tickets.filter((t) =>
        [
          t.ticketCode,
          t.studentName,
          t.studentPhone,
          t.studentEmail,
          t.course,
          t.batch,
          t.courseBatch,
          t.courseName,
          t.department,
          t.callResponse,
          t.forwardedTo,
          t.category,
          t.subject,
          t.description,
          t.solutionGiven,
          t.assignedTo?.name || 'unassigned',
        ]
          .join(' ')
          .toLowerCase()
          .includes(q)
      );
    }

    return res.json({ tickets });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to load ticket database.' });
  }
});

// POST /api/tickets — Create new student doubt & solution (8-field streamlined workflow)
router.post('/', protect, async (req, res) => {
  try {
    const {
      studentName,
      studentEmail,
      studentPhone,
      studentMobile,
      mobile,
      course,
      batch,
      courseBatch,
      callResponse,
      response,
      forward,
      forwardedTo,
      department,
      category,
      subject,
      description,
      studentProblem,
      problem,
      solutionGiven,
      studentSolution,
      solution,
      priority,
      status,
      assignedTo,
    } = req.body;

    const rawPhone = String(studentPhone ?? studentMobile ?? mobile ?? '').trim();
    const rawProblem = String(description ?? studentProblem ?? problem ?? '').trim();
    const rawSolution = String(
      solutionGiven ?? studentSolution ?? solution ?? ''
    ).trim();
    const rawBatch = String(batch ?? '').trim();
    const rawResponse = String(callResponse ?? response ?? 'Yes').trim() || 'Yes';
    const rawForward = String(forward ?? '').trim();

    if (!studentName?.trim() || !rawPhone || !rawBatch || !rawProblem) {
      return res.status(400).json({
        message:
          'Student Name, Student Mobile, Batch, and Student Problem are required.',
      });
    }

    const phoneDigits = rawPhone.replace(/\D/g, '');
    if (phoneDigits.length < 10) {
      return res.status(400).json({
        message: 'Please enter a valid 10-digit Student Mobile number.',
      });
    }

    const resolvedStatus =
      normalizeTicketStatus(status) || (rawSolution ? 'Solved' : 'Not solved');

    if (isSolvedStatus(resolvedStatus) && !rawSolution) {
      return res.status(400).json({
        message:
          'Please enter the Student Solution when Status is set to Solved.',
      });
    }

    const actorRole = normalizeActorRole(req.user.role, 'EXECUTIVE');
    let assigneeId = actorRole === 'EXECUTIVE' ? req.user._id : null;
    let resolvedDepartment =
      department?.trim() ||
      (actorRole === 'EXECUTIVE'
        ? req.user.department
        : req.user.department || 'Administration');
    let resolvedForwardLabel = normalizeForwardValue(forwardedTo);
    let forwardLogMessage = '';

    if (rawForward && normalizeForwardValue(rawForward) !== 'None') {
      if (rawForward.startsWith('DEPT:')) {
        const targetDept = rawForward.slice(5).trim();
        if (targetDept) {
          resolvedDepartment = targetDept;
          assigneeId = null;
          resolvedForwardLabel = targetDept;
          forwardLogMessage = `Forwarded to ${targetDept} department queue.`;
        }
      } else if (rawForward.startsWith('EXEC:')) {
        const targetExecId = rawForward.slice(5).trim();
        if (isValidObjectId(targetExecId)) {
          const targetExec = await User.findOne({
            _id: targetExecId,
            role: { $ne: 'ADMIN' },
            isActive: true,
          });
          if (targetExec) {
            assigneeId = targetExec._id;
            resolvedDepartment = targetExec.department;
            resolvedForwardLabel = `${targetExec.name} (${targetExec.department})`;
            forwardLogMessage = `Forwarded to ${targetExec.name} (${targetExec.department}).`;
          }
        }
      } else if (DEPARTMENTS.includes(rawForward)) {
        resolvedDepartment = rawForward;
        assigneeId = null;
        resolvedForwardLabel = rawForward;
        forwardLogMessage = `Forwarded to ${rawForward} department queue.`;
      } else {
        resolvedForwardLabel = rawForward;
        forwardLogMessage = `Forwarded to ${rawForward}.`;
      }
    } else if (assignedTo !== undefined) {
      if (req.user.role === 'ADMIN') {
        assigneeId = isValidObjectId(assignedTo) ? assignedTo : null;
      } else if (assignedTo === '' || assignedTo === null) {
        assigneeId = null;
      } else if (
        assignedTo !== 'self' &&
        String(assignedTo) !== String(req.user._id) &&
        isValidObjectId(assignedTo)
      ) {
        const targetExec = await User.findOne({
          _id: assignedTo,
          role: { $ne: 'ADMIN' },
          isActive: true,
        });
        if (targetExec) {
          assigneeId = targetExec._id;
          resolvedDepartment = targetExec.department;
          resolvedForwardLabel = `${targetExec.name} (${targetExec.department})`;
          forwardLogMessage = `Forwarded to ${targetExec.name} (${targetExec.department}).`;
        }
      }
    }

    const safeCourse = course?.trim() || '';
    const formattedCourseBatch =
      courseBatch?.trim() ||
      (safeCourse ? `${safeCourse} — ${rawBatch}` : rawBatch);
    const derivedSubject =
      subject?.trim() || deriveSubjectFromProblem(rawProblem);

    const initialReplies = [
      {
        senderName: req.user.name,
        senderRole:
          req.user.role === 'ADMIN' ? 'HOD / Admin' : resolvedDepartment,
        isInternal: true,
        isSystem: true,
        message: `Call logged by ${req.user.name} · Response: ${rawResponse} · Status: ${resolvedStatus}.`,
      },
    ];

    if (forwardLogMessage) {
      initialReplies.push({
        senderName: req.user.name,
        senderRole:
          req.user.role === 'ADMIN' ? 'HOD / Admin' : req.user.department,
        isInternal: true,
        isSystem: true,
        message: forwardLogMessage,
      });
    }

    if (rawSolution) {
      initialReplies.push({
        senderName: req.user.name,
        senderRole: req.user.role === 'ADMIN' ? 'ADMIN' : 'EXECUTIVE',
        isInternal: false,
        isSystem: false,
        message: rawSolution,
      });
    }

    const ticket = await Ticket.create({
      studentName: studentName.trim(),
      studentEmail: studentEmail?.trim().toLowerCase() || '',
      studentPhone: rawPhone,
      course: safeCourse,
      batch: rawBatch,
      courseBatch: formattedCourseBatch,
      courseName: formattedCourseBatch,
      callResponse: rawResponse,
      forwardedTo: resolvedForwardLabel,
      department: resolvedDepartment,
      category: category || 'Course Doubt',
      subject: derivedSubject,
      description: rawProblem,
      solutionGiven: rawSolution,
      priority: priority || 'High',
      status: resolvedStatus,
      assignedTo: assigneeId,
      createdBy: req.user._id,
      createdByRole: actorRole,
      lastUpdatedByRole: actorRole,
      resolvedAt: isSolvedStatus(resolvedStatus) ? new Date() : null,
      replies: initialReplies,
    });

    const populated = await Ticket.findById(ticket._id).populate(
      POPULATE_ASSIGNEE
    );
    notifyWebhook('ticket.created', populated);
    return res.status(201).json({ ticket: populated });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to create student doubt.' });
  }
});

// PATCH /api/tickets/:id — General ticket update (student details, problem, solution, status, forward)
router.patch('/:id', protect, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid ticket ID.' });
    }
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found.' });
    }

    if (!canModifyTicket(ticket, req.user)) {
      return res.status(403).json({
        message: 'You do not have permission to update this student doubt.',
      });
    }

    const {
      studentName,
      studentPhone,
      studentMobile,
      mobile,
      course,
      batch,
      courseBatch,
      callResponse,
      response,
      forward,
      forwardedTo,
      department,
      category,
      priority,
      status,
      description,
      studentProblem,
      problem,
      solutionGiven,
      studentSolution,
      solution,
      assignedTo,
    } = req.body;

    const incomingPhone = studentPhone ?? studentMobile ?? mobile;
    const incomingResponse = callResponse ?? response;
    const incomingProblem = description ?? studentProblem ?? problem;
    const incomingSolution = solutionGiven ?? studentSolution ?? solution;

    const changes = [];
    let forwardHandledDepartment = false;

    if (
      typeof studentName === 'string' &&
      studentName.trim() &&
      studentName.trim() !== ticket.studentName
    ) {
      ticket.studentName = studentName.trim();
      changes.push(`Student Name → ${ticket.studentName}`);
    }

    if (
      typeof incomingPhone === 'string' &&
      incomingPhone.trim() &&
      incomingPhone.trim() !== (ticket.studentPhone || '')
    ) {
      const digits = incomingPhone.replace(/\D/g, '');
      if (digits.length < 10) {
        return res.status(400).json({
          message: 'Please enter a valid 10-digit Student Mobile number.',
        });
      }
      ticket.studentPhone = incomingPhone.trim();
      changes.push(`Mobile → ${ticket.studentPhone}`);
    }

    if (typeof course === 'string' && course.trim() !== (ticket.course || '')) {
      ticket.course = course.trim();
      if (ticket.course) changes.push(`Course → ${ticket.course}`);
    }

    if (typeof batch === 'string' && batch.trim() !== (ticket.batch || '')) {
      ticket.batch = batch.trim();
      changes.push(`Batch → ${ticket.batch || 'Cleared'}`);
    }

    if (typeof courseBatch === 'string' && courseBatch.trim()) {
      ticket.courseBatch = courseBatch.trim();
      ticket.courseName = courseBatch.trim();
    } else if (typeof course === 'string' || typeof batch === 'string') {
      const formatted = ticket.course?.trim()
        ? ticket.batch?.trim()
          ? `${ticket.course.trim()} — ${ticket.batch.trim()}`
          : ticket.course.trim()
        : ticket.batch?.trim() || '';
      ticket.courseBatch = formatted;
      ticket.courseName = formatted;
    }

    if (
      typeof incomingResponse === 'string' &&
      incomingResponse.trim() &&
      incomingResponse.trim() !== (ticket.callResponse || '')
    ) {
      ticket.callResponse = incomingResponse.trim();
      changes.push(`Response → ${ticket.callResponse}`);
    }

    if (
      typeof incomingProblem === 'string' &&
      incomingProblem.trim() &&
      incomingProblem.trim() !== (ticket.description || '')
    ) {
      ticket.description = incomingProblem.trim();
      ticket.subject = deriveSubjectFromProblem(ticket.description);
      changes.push('Problem updated');
    }

    if (typeof forward === 'string' && forward.trim()) {
      const fVal = forward.trim();
      if (normalizeForwardValue(fVal) === 'None') {
        if ((ticket.forwardedTo || 'None') !== 'None') {
          ticket.forwardedTo = 'None';
          if (req.user.role === 'EXECUTIVE') {
            ticket.assignedTo = req.user._id;
            ticket.department = req.user.department;
            forwardHandledDepartment = true;
          }
          changes.push('Forward → None');
        }
      } else if (fVal.startsWith('DEPT:')) {
        const targetDept = fVal.slice(5).trim();
        if (targetDept) {
          ticket.department = targetDept;
          ticket.assignedTo = null;
          ticket.forwardedTo = targetDept;
          forwardHandledDepartment = true;
          changes.push(`Forwarded to ${targetDept}`);
        }
      } else if (fVal.startsWith('EXEC:')) {
        const targetExecId = fVal.slice(5).trim();
        if (!isValidObjectId(targetExecId)) {
          return res
            .status(400)
            .json({ message: 'Invalid target team member ID.' });
        }
        const targetUser = await User.findById(targetExecId);
        if (!targetUser) {
          return res
            .status(404)
            .json({ message: 'Target team member not found.' });
        }
        ticket.assignedTo = targetUser._id;
        ticket.department = targetUser.department;
        ticket.forwardedTo = `${targetUser.name} (${targetUser.department})`;
        forwardHandledDepartment = true;
        changes.push(
          `Forwarded to ${targetUser.name} (${targetUser.department})`
        );
      } else if (DEPARTMENTS.includes(fVal)) {
        ticket.department = fVal;
        ticket.assignedTo = null;
        ticket.forwardedTo = fVal;
        forwardHandledDepartment = true;
        changes.push(`Forwarded to ${fVal}`);
      } else if (fVal !== (ticket.forwardedTo || 'None')) {
        ticket.forwardedTo = fVal;
        changes.push(`Forwarded to ${fVal}`);
      }
    } else if (typeof forwardedTo === 'string') {
      const normalizedFwd = normalizeForwardValue(forwardedTo);
      if (normalizedFwd !== (ticket.forwardedTo || 'None')) {
        ticket.forwardedTo = normalizedFwd;
        changes.push(`Forward → ${ticket.forwardedTo}`);
      }
    }

    if (
      !forwardHandledDepartment &&
      typeof department === 'string' &&
      department.trim() &&
      department.trim() !== ticket.department
    ) {
      ticket.department = department.trim();
      changes.push(`Department → ${ticket.department}`);
    }

    if (
      typeof category === 'string' &&
      category.trim() &&
      category.trim() !== ticket.category
    ) {
      ticket.category = category.trim();
      changes.push(`Category → ${ticket.category}`);
    }

    const allowedPriorities = ['Low', 'Medium', 'High', 'Urgent'];
    if (
      typeof priority === 'string' &&
      allowedPriorities.includes(priority) &&
      priority !== ticket.priority
    ) {
      ticket.priority = priority;
      changes.push(`Priority → ${ticket.priority}`);
    }

    if (
      typeof incomingSolution === 'string' &&
      incomingSolution.trim() !== (ticket.solutionGiven || '')
    ) {
      ticket.solutionGiven = incomingSolution.trim();
      changes.push('Solution updated');
    }

    if (typeof status === 'string' && status.trim()) {
      const normalizedStatus = normalizeTicketStatus(status);
      if (!normalizedStatus) {
        return res.status(400).json({ message: 'Invalid ticket status.' });
      }
      if (normalizedStatus !== ticket.status) {
        const prevStatus = ticket.status;
        ticket.status = normalizedStatus;
        ticket.resolvedAt = isSolvedStatus(normalizedStatus)
          ? ticket.resolvedAt || new Date()
          : null;
        changes.push(`Status: ${prevStatus} → ${normalizedStatus}`);
      }
    }

    if (assignedTo !== undefined && canModifyTicket(ticket, req.user)) {
      const currentAssigneeStr = ticket.assignedTo
        ? String(ticket.assignedTo)
        : '';
      const nextAssigneeStr = assignedTo ? String(assignedTo) : '';
      if (currentAssigneeStr !== nextAssigneeStr) {
        if (nextAssigneeStr) {
          if (!isValidObjectId(nextAssigneeStr)) {
            return res
              .status(400)
              .json({ message: 'Invalid target team member ID.' });
          }
          const targetUser = await User.findById(nextAssigneeStr);
          if (!targetUser) {
            return res
              .status(404)
              .json({ message: 'Target team member not found.' });
          }
          ticket.assignedTo = targetUser._id;
          changes.push(
            `Transferred to ${targetUser.name} (${targetUser.department})`
          );
        } else {
          ticket.assignedTo = null;
          changes.push('Moved to Department Queue (Unassigned)');
        }
      }
    }

    if (changes.length > 0) {
      ticket.lastUpdatedByRole = normalizeActorRole(req.user.role, 'EXECUTIVE');
      ticket.replies.push({
        senderName: req.user.name,
        senderRole:
          req.user.role === 'ADMIN' ? 'HOD / Admin' : ticket.department,
        isInternal: true,
        isSystem: true,
        message: `Updated ticket details: ${changes.join(' · ')}.`,
      });
    }

    await ticket.save();
    const populated = await Ticket.findById(ticket._id).populate(
      POPULATE_ASSIGNEE
    );
    notifyWebhook('ticket.updated', populated);
    return res.json({ ticket: populated });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to update ticket.' });
  }
});

// PATCH /api/tickets/:id/claim — Executive claims an unassigned department doubt
router.patch('/:id/claim', protect, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid ticket ID.' });
    }
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found.' });
    }
    if (ticket.assignedTo) {
      return res
        .status(400)
        .json({ message: 'This doubt is already assigned to a team member.' });
    }
    if (
      req.user.role !== 'ADMIN' &&
      ticket.department !== req.user.department
    ) {
      return res.status(403).json({
        message: 'You can only claim doubts from your own department queue.',
      });
    }

    ticket.assignedTo = req.user._id;
    ticket.lastUpdatedByRole = normalizeActorRole(req.user.role, 'EXECUTIVE');
    if (ticket.status === 'Open') ticket.status = 'In Progress';
    ticket.replies.push({
      senderName: req.user.name,
      senderRole: req.user.department,
      isInternal: true,
      isSystem: true,
      message: `${req.user.name} claimed this doubt from the ${ticket.department} queue.`,
    });
    await ticket.save();

    const populated = await Ticket.findById(ticket._id).populate(
      POPULATE_ASSIGNEE
    );
    return res.json({ ticket: populated });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to claim doubt.' });
  }
});

// PATCH /api/tickets/:id/status — Update ticket status
router.patch('/:id/status', protect, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid ticket ID.' });
    }
    const normalizedStatus = normalizeTicketStatus(req.body?.status);
    if (!normalizedStatus) {
      return res.status(400).json({ message: 'Invalid ticket status.' });
    }

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found.' });
    }

    if (!canModifyTicket(ticket, req.user)) {
      return res.status(403).json({
        message: 'You do not have permission to update status on this doubt.',
      });
    }

    const prevStatus = ticket.status;
    ticket.status = normalizedStatus;
    ticket.lastUpdatedByRole = normalizeActorRole(req.user.role, 'EXECUTIVE');
    ticket.resolvedAt = isSolvedStatus(normalizedStatus)
      ? ticket.resolvedAt || new Date()
      : null;
    ticket.replies.push({
      senderName: req.user.name,
      senderRole: req.user.role === 'ADMIN' ? 'HOD / Admin' : req.user.department,
      isInternal: true,
      isSystem: true,
      message: `Status changed from ${prevStatus} to ${normalizedStatus}.`,
    });
    await ticket.save();

    const populated = await Ticket.findById(ticket._id).populate(
      POPULATE_ASSIGNEE
    );
    notifyWebhook('ticket.status_updated', populated);
    return res.json({ ticket: populated });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to update status.' });
  }
});

// PATCH /api/tickets/:id/assign — Admin assigns/reassigns a doubt
router.patch('/:id/assign', protect, adminOnly, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid ticket ID.' });
    }
    const { assignedTo } = req.body;
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found.' });
    }

    let assigneeName = 'Unassigned';
    if (assignedTo) {
      if (!isValidObjectId(assignedTo)) {
        return res
          .status(400)
          .json({ message: 'Invalid target team member ID.' });
      }
      const targetUser = await User.findById(assignedTo);
      if (!targetUser) {
        return res
          .status(404)
          .json({ message: 'Target team member not found.' });
      }
      ticket.assignedTo = targetUser._id;
      assigneeName = `${targetUser.name} (${targetUser.department})`;
    } else {
      ticket.assignedTo = null;
    }

    ticket.lastUpdatedByRole = 'ADMIN';
    ticket.replies.push({
      senderName: req.user.name,
      senderRole: 'HOD / Admin',
      isInternal: true,
      isSystem: true,
      message: `Assigned doubt to ${assigneeName}.`,
    });
    await ticket.save();

    const populated = await Ticket.findById(ticket._id).populate(
      POPULATE_ASSIGNEE
    );
    notifyWebhook('ticket.assigned', populated);
    return res.json({ ticket: populated });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to assign executive.' });
  }
});

// POST /api/tickets/:id/replies — Add solution reply or internal note
router.post('/:id/replies', protect, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid ticket ID.' });
    }
    const { message, isInternal = false, markResolved = false } = req.body;
    if (!message?.trim()) {
      return res.status(400).json({ message: 'Reply message is required.' });
    }

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found.' });
    }

    if (!canModifyTicket(ticket, req.user)) {
      return res.status(403).json({
        message: 'You do not have permission to reply to this doubt.',
      });
    }

    ticket.lastUpdatedByRole = normalizeActorRole(req.user.role, 'EXECUTIVE');
    ticket.replies.push({
      senderName: req.user.name,
      senderRole: req.user.role === 'ADMIN' ? 'ADMIN' : 'EXECUTIVE',
      isInternal: Boolean(isInternal),
      isSystem: false,
      message: message.trim(),
    });

    if (!isInternal) {
      ticket.solutionGiven = message.trim();
    }

    if (markResolved) {
      ticket.status = 'Solved';
      ticket.resolvedAt = new Date();
    } else if (ticket.status === 'Open') {
      ticket.status = 'In Progress';
    }

    await ticket.save();
    const populated = await Ticket.findById(ticket._id).populate(
      POPULATE_ASSIGNEE
    );
    notifyWebhook('ticket.replied', populated);
    return res.json({ ticket: populated });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to post reply.' });
  }
});

// POST /api/tickets/bulk-delete — Bulk delete student doubts authorized for the current user
router.post('/bulk-delete', protect, async (req, res) => {
  try {
    const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const validIds = [...new Set(rawIds.map((id) => String(id)).filter(isValidObjectId))];
    if (validIds.length === 0) {
      return res
        .status(400)
        .json({ message: 'Please select at least one valid student doubt to delete.' });
    }

    const foundTickets = await Ticket.find({ _id: { $in: validIds } });
    if (foundTickets.length === 0) {
      return res.status(404).json({ message: 'No matching student doubts found.' });
    }

    const allowedIds = foundTickets
      .filter((t) => canModifyTicket(t, req.user))
      .map((t) => t._id);

    if (allowedIds.length === 0) {
      return res.status(403).json({
        message: 'You do not have permission to delete the selected student doubts.',
      });
    }

    const result = await Ticket.deleteMany({ _id: { $in: allowedIds } });
    notifyWebhook('ticket.bulk_deleted', {
      deletedIds: allowedIds,
      deletedCount: result.deletedCount,
      deletedBy: req.user.name,
    });

    return res.json({
      deletedCount: result.deletedCount,
      deletedIds: allowedIds.map((id) => String(id)),
      skippedCount: foundTickets.length - allowedIds.length,
    });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to delete selected student doubts.' });
  }
});

// DELETE /api/tickets/:id — Delete a single student doubt
router.delete('/:id', protect, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid ticket ID.' });
    }

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found.' });
    }

    if (!canModifyTicket(ticket, req.user)) {
      return res.status(403).json({
        message: 'You do not have permission to delete this student doubt.',
      });
    }

    await Ticket.deleteOne({ _id: ticket._id });
    notifyWebhook('ticket.deleted', {
      ticketId: String(ticket._id),
      ticketCode: ticket.ticketCode,
      deletedBy: req.user.name,
    });

    return res.json({
      deletedId: String(ticket._id),
      message: `Student doubt ${ticket.ticketCode} deleted.`,
    });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to delete student doubt.' });
  }
});

export default router;
