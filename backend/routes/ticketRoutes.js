import express from 'express';
import Ticket from '../models/Ticket.js';
import User from '../models/User.js';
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

const ALLOWED_STATUSES = [
  'Solved',
  'Not solved',
  'Other Department',
  'Open',
  'Pending',
  'In Progress',
  'Resolved',
  'Overdue',
];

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

// GET /api/tickets/my — Logged-in executive's assigned or created/forwarded student doubts
router.get('/my', protect, async (req, res) => {
  try {
    const { status, search } = req.query;
    const ownershipFilter = {
      $or: [{ assignedTo: req.user._id }, { createdBy: req.user._id }],
    };
    const filter =
      status && status !== 'ALL'
        ? { ...ownershipFilter, status }
        : ownershipFilter;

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

    const allMyTickets = await Ticket.find({ assignedTo: req.user._id });
    const metrics = computeUserMetrics(allMyTickets, req.user._id);

    return res.json({ tickets, metrics });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Failed to load your doubts.' });
  }
});

// GET /api/tickets/department — Unassigned or forwarded doubts matching the executive's department
router.get('/department', protect, async (req, res) => {
  try {
    const filter =
      req.user.role === 'ADMIN'
        ? { assignedTo: null }
        : {
            $or: [
              { department: req.user.department, assignedTo: null },
              { forwardedTo: req.user.department },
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
    const { department, assignedTo, status, priority, search } = req.query;
    const filter = {};

    if (department && department !== 'ALL') filter.department = department;
    if (status && status !== 'ALL') filter.status = status;
    if (priority && priority !== 'ALL') filter.priority = priority;
    if (assignedTo && assignedTo !== 'ALL') {
      filter.assignedTo = assignedTo === 'UNASSIGNED' ? null : assignedTo;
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
      course,
      batch,
      courseBatch,
      callResponse,
      forward,
      forwardedTo,
      department,
      category,
      subject,
      description,
      studentProblem,
      solutionGiven,
      studentSolution,
      priority,
      status,
      assignedTo,
    } = req.body;

    const rawPhone = (studentPhone ?? studentMobile ?? '').trim();
    const rawProblem = (description ?? studentProblem ?? '').trim();
    const rawSolution = (solutionGiven ?? studentSolution ?? '').trim();
    const rawBatch = (batch ?? '').trim();
    const rawResponse = (callResponse ?? 'Yes').trim() || 'Yes';
    const rawForward = (forward ?? '').trim();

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

    const resolvedStatus = ALLOWED_STATUSES.includes(status)
      ? status
      : rawSolution
      ? 'Solved'
      : 'Not solved';

    if (isSolvedStatus(resolvedStatus) && !rawSolution) {
      return res.status(400).json({
        message:
          'Please enter the Student Solution when Status is set to Solved.',
      });
    }

    let assigneeId = req.user.role === 'EXECUTIVE' ? req.user._id : null;
    let resolvedDepartment =
      department?.trim() ||
      (req.user.role === 'EXECUTIVE' ? req.user.department : 'Support Team');
    let resolvedForwardLabel =
      forwardedTo?.trim() && forwardedTo.trim() !== 'None'
        ? forwardedTo.trim()
        : 'None';
    let forwardLogMessage = '';

    if (rawForward && rawForward !== 'NONE' && rawForward !== 'None') {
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
      } else {
        resolvedForwardLabel = rawForward;
        forwardLogMessage = `Forwarded to ${rawForward}.`;
      }
    } else if (assignedTo !== undefined) {
      if (req.user.role === 'ADMIN') {
        assigneeId = assignedTo || null;
      } else if (assignedTo === '' || assignedTo === null) {
        assigneeId = null;
      } else if (
        assignedTo !== 'self' &&
        String(assignedTo) !== String(req.user._id)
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

// PATCH /api/tickets/:id — General ticket update (course, batch, department, category, priority, status, assignedTo)
router.patch('/:id', protect, async (req, res) => {
  try {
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
      course,
      batch,
      courseBatch,
      callResponse,
      forward,
      forwardedTo,
      department,
      category,
      priority,
      status,
      description,
      solutionGiven,
      assignedTo,
    } = req.body;

    const changes = [];

    if (
      typeof studentName === 'string' &&
      studentName.trim() &&
      studentName.trim() !== ticket.studentName
    ) {
      ticket.studentName = studentName.trim();
      changes.push(`Student Name → ${ticket.studentName}`);
    }

    if (
      typeof studentPhone === 'string' &&
      studentPhone.trim() &&
      studentPhone.trim() !== (ticket.studentPhone || '')
    ) {
      const digits = studentPhone.replace(/\D/g, '');
      if (digits.length < 10) {
        return res.status(400).json({
          message: 'Please enter a valid 10-digit Student Mobile number.',
        });
      }
      ticket.studentPhone = studentPhone.trim();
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
      typeof callResponse === 'string' &&
      callResponse.trim() &&
      callResponse.trim() !== (ticket.callResponse || '')
    ) {
      ticket.callResponse = callResponse.trim();
      changes.push(`Response → ${ticket.callResponse}`);
    }

    if (
      typeof description === 'string' &&
      description.trim() &&
      description.trim() !== (ticket.description || '')
    ) {
      ticket.description = description.trim();
      ticket.subject = deriveSubjectFromProblem(ticket.description);
      changes.push('Problem updated');
    }

    if (typeof forward === 'string' && forward.trim()) {
      const fVal = forward.trim();
      if (fVal === 'NONE' || fVal === 'None') {
        ticket.forwardedTo = 'None';
        if (req.user.role === 'EXECUTIVE') {
          ticket.assignedTo = req.user._id;
          ticket.department = req.user.department;
        }
        changes.push('Forward → None');
      } else if (fVal.startsWith('DEPT:')) {
        const targetDept = fVal.slice(5).trim();
        if (targetDept) {
          ticket.department = targetDept;
          ticket.assignedTo = null;
          ticket.forwardedTo = targetDept;
          changes.push(`Forwarded to ${targetDept}`);
        }
      } else if (fVal.startsWith('EXEC:')) {
        const targetExecId = fVal.slice(5).trim();
        const targetUser = await User.findById(targetExecId);
        if (!targetUser) {
          return res
            .status(404)
            .json({ message: 'Target team member not found.' });
        }
        ticket.assignedTo = targetUser._id;
        ticket.department = targetUser.department;
        ticket.forwardedTo = `${targetUser.name} (${targetUser.department})`;
        changes.push(
          `Forwarded to ${targetUser.name} (${targetUser.department})`
        );
      }
    } else if (
      typeof forwardedTo === 'string' &&
      forwardedTo.trim() &&
      forwardedTo.trim() !== (ticket.forwardedTo || '')
    ) {
      ticket.forwardedTo = forwardedTo.trim();
      changes.push(`Forward → ${ticket.forwardedTo}`);
    }

    if (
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
      typeof solutionGiven === 'string' &&
      solutionGiven.trim() !== (ticket.solutionGiven || '')
    ) {
      ticket.solutionGiven = solutionGiven.trim();
      changes.push('Solution updated');
    }

    if (
      typeof status === 'string' &&
      ALLOWED_STATUSES.includes(status) &&
      status !== ticket.status
    ) {
      const prevStatus = ticket.status;
      ticket.status = status;
      ticket.resolvedAt = isSolvedStatus(status) ? new Date() : null;
      changes.push(`Status: ${prevStatus} → ${status}`);
    }

    if (assignedTo !== undefined && canModifyTicket(ticket, req.user)) {
      const currentAssigneeStr = ticket.assignedTo
        ? String(ticket.assignedTo)
        : '';
      const nextAssigneeStr = assignedTo ? String(assignedTo) : '';
      if (currentAssigneeStr !== nextAssigneeStr) {
        if (nextAssigneeStr) {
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
    const { status } = req.body;
    if (!ALLOWED_STATUSES.includes(status)) {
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
    ticket.status = status;
    ticket.resolvedAt = isSolvedStatus(status) ? new Date() : null;
    ticket.replies.push({
      senderName: req.user.name,
      senderRole: req.user.role === 'ADMIN' ? 'HOD / Admin' : req.user.department,
      isInternal: true,
      isSystem: true,
      message: `Status changed from ${prevStatus} to ${status}.`,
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
    const { assignedTo } = req.body;
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found.' });
    }

    let assigneeName = 'Unassigned';
    if (assignedTo) {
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

export default router;
