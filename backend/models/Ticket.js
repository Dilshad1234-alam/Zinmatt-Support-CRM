import mongoose from 'mongoose';
import Counter from './Counter.js';

export const ALLOWED_TICKET_STATUSES = [
  'Solved',
  'Not solved',
  'Other Department',
  'Open',
  'Pending',
  'In Progress',
  'Resolved',
  'Overdue',
];

const STATUS_LOOKUP = new Map(
  ALLOWED_TICKET_STATUSES.map((s) => [s.toLowerCase(), s])
);

export function normalizeTicketStatus(value, fallback = null) {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.trim().replace(/\s+/g, ' ');
  if (!cleaned) return fallback;
  const exact = STATUS_LOOKUP.get(cleaned.toLowerCase());
  if (exact) return exact;
  if (cleaned.toLowerCase() === 'not_solved') return 'Not solved';
  if (cleaned.toLowerCase() === 'in_progress') return 'In Progress';
  if (cleaned.toLowerCase() === 'other_department') return 'Other Department';
  return fallback;
}

export function normalizeForwardValue(value) {
  if (typeof value !== 'string') return 'None';
  const cleaned = value.trim();
  if (
    !cleaned ||
    cleaned.toLowerCase() === 'none' ||
    cleaned.toLowerCase() === 'none (handled by me)'
  ) {
    return 'None';
  }
  return cleaned;
}

export function normalizeActorRole(value, fallback = 'EXECUTIVE') {
  if (typeof value !== 'string') return fallback;
  const upper = value.trim().toUpperCase();
  if (upper === 'ADMIN' || upper === 'HOD' || upper === 'HOD / ADMIN') {
    return 'ADMIN';
  }
  if (upper === 'EXECUTIVE' || upper === 'TEAM') {
    return 'EXECUTIVE';
  }
  return fallback;
}

const replySchema = new mongoose.Schema(
  {
    senderName: { type: String, required: true, trim: true },
    senderRole: { type: String, required: true, trim: true },
    isInternal: { type: Boolean, default: false },
    isSystem: { type: Boolean, default: false },
    message: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const ticketSchema = new mongoose.Schema(
  {
    ticketCode: {
      type: String,
      unique: true,
      index: true,
    },
    studentName: {
      type: String,
      required: [true, 'Student name is required'],
      trim: true,
    },
    studentEmail: {
      type: String,
      required: false,
      default: '',
      lowercase: true,
      trim: true,
    },
    studentPhone: {
      type: String,
      required: [true, 'Student phone number is required'],
      trim: true,
    },
    course: {
      type: String,
      default: '',
      trim: true,
    },
    batch: {
      type: String,
      default: 'Batch 01',
      trim: true,
    },
    courseBatch: {
      type: String,
      default: 'Batch 01',
      trim: true,
    },
    courseName: {
      type: String,
      default: 'Batch 01',
      trim: true,
    },
    callResponse: {
      type: String,
      default: 'Yes',
      trim: true,
    },
    forwardedTo: {
      type: String,
      default: 'None',
      trim: true,
    },
    department: {
      type: String,
      default: 'Support Team',
      trim: true,
    },
    category: {
      type: String,
      default: 'Course Doubt',
      trim: true,
    },
    subject: {
      type: String,
      default: 'Student Call Doubt',
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Doubt description is required'],
      trim: true,
    },
    solutionGiven: {
      type: String,
      default: '',
      trim: true,
    },
    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Urgent'],
      default: 'Medium',
    },
    status: {
      type: String,
      enum: ALLOWED_TICKET_STATUSES,
      default: 'Solved',
      trim: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdByRole: {
      type: String,
      enum: ['ADMIN', 'EXECUTIVE'],
      default: 'EXECUTIVE',
      uppercase: true,
      trim: true,
    },
    lastUpdatedByRole: {
      type: String,
      enum: ['ADMIN', 'EXECUTIVE'],
      default: 'EXECUTIVE',
      uppercase: true,
      trim: true,
    },
    replies: [replySchema],
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

ticketSchema.index({ studentPhone: 1, createdAt: -1 });
ticketSchema.index({ createdAt: -1 });
ticketSchema.index({ assignedTo: 1, createdAt: -1 });
ticketSchema.index({ createdBy: 1, createdAt: -1 });
ticketSchema.index({ createdByRole: 1, createdAt: -1 });
ticketSchema.index({ department: 1, status: 1 });

ticketSchema.statics.backfillRoleMetadata = async function backfillRoleMetadata() {
  try {
    const db = this.db;
    const usersCol = db.collection('users');
    const [users, tickets] = await Promise.all([
      usersCol.find({}, { projection: { _id: 1, role: 1 } }).toArray(),
      this.collection
        .find(
          {},
          {
            projection: {
              createdBy: 1,
              assignedTo: 1,
              createdByRole: 1,
              lastUpdatedByRole: 1,
              replies: 1,
            },
          }
        )
        .toArray(),
    ]);

    const roleByUserId = new Map();
    for (const u of users) {
      roleByUserId.set(String(u._id), normalizeActorRole(u.role, 'EXECUTIVE'));
    }

    let updatedCount = 0;
    for (const doc of tickets) {
      const updates = {};

      const creatorRole =
        roleByUserId.get(String(doc.createdBy || '')) ||
        roleByUserId.get(String(doc.assignedTo || '')) ||
        normalizeActorRole(doc.createdByRole, 'EXECUTIVE');

      const validCreatedRole = ['ADMIN', 'EXECUTIVE'].includes(doc.createdByRole)
        ? doc.createdByRole
        : null;
      const targetCreatedRole = validCreatedRole || creatorRole;
      if (doc.createdByRole !== targetCreatedRole) {
        updates.createdByRole = targetCreatedRole;
      }

      const validUpdatedRole = ['ADMIN', 'EXECUTIVE'].includes(
        doc.lastUpdatedByRole
      )
        ? doc.lastUpdatedByRole
        : null;
      if (!validUpdatedRole) {
        const replies = Array.isArray(doc.replies) ? doc.replies : [];
        const lastReply = replies.length > 0 ? replies[replies.length - 1] : null;
        const replyRoleRaw = String(lastReply?.senderRole || '').trim().toUpperCase();
        const inferredUpdatedRole =
          replyRoleRaw === 'ADMIN' || replyRoleRaw.includes('HOD')
            ? 'ADMIN'
            : targetCreatedRole;
        updates.lastUpdatedByRole = inferredUpdatedRole;
      }

      if (Object.keys(updates).length > 0) {
        await this.collection.updateOne({ _id: doc._id }, { $set: updates });
        updatedCount += 1;
      }
    }

    return updatedCount;
  } catch (err) {
    if (err.code === 26 || err.codeName === 'NamespaceNotFound') {
      return 0;
    }
    throw err;
  }
};

ticketSchema.statics.syncCounterWithExistingTickets =
  async function syncCounterWithExistingTickets() {
    try {
      const existingCodes = await this.collection
        .find(
          { ticketCode: { $type: 'string' } },
          { projection: { ticketCode: 1 } }
        )
        .toArray();

      let maxNum = 1000;
      for (const doc of existingCodes) {
        const match = String(doc.ticketCode || '').match(/(\d+)$/);
        if (match) {
          const parsed = Number.parseInt(match[1], 10);
          if (Number.isFinite(parsed) && parsed > maxNum) {
            maxNum = parsed;
          }
        }
      }

      const counter = await Counter.findByIdAndUpdate(
        { _id: 'ticketCode' },
        { $max: { seq: maxNum } },
        { new: true, upsert: true }
      );

      return counter?.seq ?? maxNum;
    } catch (err) {
      if (err.code === 26 || err.codeName === 'NamespaceNotFound') {
        await Counter.findByIdAndUpdate(
          { _id: 'ticketCode' },
          { $max: { seq: 1000 } },
          { new: true, upsert: true }
        );
        return 1000;
      }
      throw err;
    }
  };

ticketSchema.pre('validate', async function assignTicketCode(next) {
  if (typeof this.status === 'string') {
    this.status = normalizeTicketStatus(this.status, 'Pending');
  }
  this.createdByRole = normalizeActorRole(this.createdByRole, 'EXECUTIVE');
  this.lastUpdatedByRole = normalizeActorRole(
    this.lastUpdatedByRole,
    this.createdByRole
  );
  this.forwardedTo = normalizeForwardValue(this.forwardedTo);
  if (!this.callResponse || !String(this.callResponse).trim()) {
    this.callResponse = 'Yes';
  }
  if (!this.department || !String(this.department).trim()) {
    this.department = 'Support Team';
  }

  if (this.course?.trim()) {
    const formatted = this.batch?.trim()
      ? `${this.course.trim()} — ${this.batch.trim()}`
      : this.course.trim();
    this.courseBatch = formatted;
    this.courseName = formatted;
  } else if (this.batch?.trim()) {
    this.courseBatch = this.batch.trim();
    this.courseName = this.batch.trim();
  } else if (this.courseBatch && !this.courseName) {
    this.courseName = this.courseBatch;
  } else if (this.courseName && !this.courseBatch) {
    this.courseBatch = this.courseName;
  }

  if (!this.subject?.trim() && this.description?.trim()) {
    const clean = this.description.trim().replace(/\s+/g, ' ');
    this.subject = clean.length > 60 ? `${clean.slice(0, 57)}...` : clean;
  }

  if (!this.ticketCode) {
    let attempts = 0;
    while (!this.ticketCode && attempts < 10) {
      attempts += 1;
      const counter = await Counter.findByIdAndUpdate(
        { _id: 'ticketCode' },
        { $inc: { seq: 1 } },
        { new: true, upsert: true }
      );
      let num = counter.seq;
      if (num < 1001) {
        const raised = await Counter.findByIdAndUpdate(
          { _id: 'ticketCode' },
          { $max: { seq: 1001 } },
          { new: true, upsert: true }
        );
        num = raised.seq;
      }
      const candidate = `#ZMT-${num}`;
      const alreadyExists = await this.constructor.exists({
        ticketCode: candidate,
      });
      if (!alreadyExists) {
        this.ticketCode = candidate;
      } else {
        await this.constructor.syncCounterWithExistingTickets();
      }
    }
  }
  next();
});

const Ticket = mongoose.model('Ticket', ticketSchema);
export default Ticket;
