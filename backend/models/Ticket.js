import mongoose from 'mongoose';
import Counter from './Counter.js';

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
      enum: [
        'Solved',
        'Not solved',
        'Other Department',
        'Open',
        'Pending',
        'In Progress',
        'Resolved',
        'Overdue',
      ],
      default: 'Solved',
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
    replies: [replySchema],
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

ticketSchema.pre('validate', async function assignTicketCode(next) {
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
    const counter = await Counter.findByIdAndUpdate(
      { _id: 'ticketCode' },
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );
    const num = counter.seq < 1001 ? 1001 : counter.seq;
    if (counter.seq < 1001) {
      counter.seq = 1001;
      await counter.save();
    }
    this.ticketCode = `#ZMT-${num}`;
  }
  next();
});

const Ticket = mongoose.model('Ticket', ticketSchema);
export default Ticket;
