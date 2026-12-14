import 'dotenv/config';
import mongoose from 'mongoose';
import User from './models/User.js';
import Ticket from './models/Ticket.js';
import Counter from './models/Counter.js';

const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/zinmatt_support_crm';

async function seed() {
  await mongoose.connect(MONGODB_URI);
  console.log('Connected to MongoDB:', MONGODB_URI);

  await Promise.all([
    User.deleteMany({}),
    Ticket.deleteMany({}),
    Counter.deleteMany({}),
  ]);

  await Counter.create({ _id: 'ticketCode', seq: 1000 });

  const admin = await User.create({
    name: 'Abdul Mughni',
    email: 'admin@zinmatt.com',
    password: 'Admin@123',
    role: 'ADMIN',
    department: 'Head of Department',
    isActive: true,
  });

  const executivesData = [
    {
      name: 'Vikram Singh',
      email: 'vikram.singh@zinmatt.com',
      password: 'Exec@123',
      role: 'EXECUTIVE',
      department: 'Support - Course Access',
    },
    {
      name: 'Sneha Patel',
      email: 'sneha.patel@zinmatt.com',
      password: 'Exec@123',
      role: 'EXECUTIVE',
      department: 'Finance - Fee & Billing',
    },
    {
      name: 'Ananya Roy',
      email: 'ananya.roy@zinmatt.com',
      password: 'Exec@123',
      role: 'EXECUTIVE',
      department: 'Ops - Certificate & Docs',
    },
    {
      name: 'Rajesh Kumar',
      email: 'rajesh.kumar@zinmatt.com',
      password: 'Exec@123',
      role: 'EXECUTIVE',
      department: 'Placements',
    },
    {
      name: 'Tanmay Das',
      email: 'tanmay.das@zinmatt.com',
      password: 'Exec@123',
      role: 'EXECUTIVE',
      department: 'IT - LMS Tech',
    },
  ];

  const [vikram, sneha, ananya, rajesh, tanmay] =
    await User.create(executivesData);

  const now = Date.now();
  const minsAgo = (m) => new Date(now - m * 60 * 1000);

  const sampleTickets = [
    {
      studentName: 'Aarav Mehta',
      studentEmail: 'aarav.mehta@zinmatt.edu',
      studentPhone: '+91 98201 44321',
      courseName: 'Full Stack MERN — Batch FS-24',
      department: 'Support - Course Access',
      category: 'LMS Access',
      subject: 'LMS portal login loop on mobile app after OTP',
      description:
        'After entering OTP on Android v3.4, the Zinmatt portal keeps redirecting to the login screen and fails to open Module 3 videos.',
      priority: 'Urgent',
      status: 'Overdue',
      assignedTo: vikram._id,
      createdBy: admin._id,
      createdAt: minsAgo(280),
      replies: [
        {
          senderName: 'Aarav Mehta',
          senderRole: 'Student',
          message: 'Uploaded screen recording of the redirect loop.',
          createdAt: minsAgo(275),
        },
        {
          senderName: 'Vikram Singh',
          senderRole: 'Support - Course Access',
          message: 'Checking cohort token cache and refreshing student session.',
          createdAt: minsAgo(190),
        },
      ],
    },
    {
      studentName: 'Riya Sharma',
      studentEmail: 'riya.sharma@zinmatt.edu',
      studentPhone: '+91 98450 22190',
      courseName: 'Performance Marketing Pro — Batch DM-26',
      department: 'Finance - Fee & Billing',
      category: 'Fee & Billing',
      subject: 'GST invoice name correction & duplicate UPI debit',
      description:
        'Student paid December EMI twice due to bank timeout and needs employer GSTIN updated on invoice #INV-2026-89.',
      priority: 'High',
      status: 'In Progress',
      assignedTo: sneha._id,
      createdBy: admin._id,
      createdAt: minsAgo(115),
      replies: [
        {
          senderName: 'Sneha Patel',
          senderRole: 'Finance - Fee & Billing',
          message:
            'Verified UTR reference with Razorpay. Initiating refund for duplicate debit now.',
          createdAt: minsAgo(60),
        },
      ],
    },
    {
      studentName: 'Karthik Nair',
      studentEmail: 'karthik.nair@zinmatt.edu',
      studentPhone: '+91 97654 88120',
      courseName: 'Digital Marketing Mastery — Batch DM-28',
      department: 'Support - Course Access',
      category: 'Course Content',
      subject: 'Module 4 SEO Audit workbook PDF download returns 404',
      description:
        'Attempting to download the Module 4 assignment workbook returns an expired signed URL notice on Chrome.',
      priority: 'High',
      status: 'Pending',
      assignedTo: vikram._id,
      createdBy: vikram._id,
      createdAt: minsAgo(95),
      replies: [
        {
          senderName: 'Vikram Singh',
          senderRole: 'Support - Course Access',
          message:
            'Shared refreshed PDF link in email. Waiting for student to confirm download works.',
          createdAt: minsAgo(45),
        },
      ],
    },
    {
      studentName: 'Neha Verma',
      studentEmail: 'neha.verma@zinmatt.edu',
      studentPhone: '+91 99102 33419',
      courseName: 'Growth Analytics Cohort — Batch GA-12',
      department: 'Support - Course Access',
      category: 'LMS Access',
      subject: 'New batch calendar missing Saturday live doubt link',
      description:
        'Zoom link for Saturday mentor Q&A is not appearing under Upcoming Live Sessions.',
      priority: 'Medium',
      status: 'Open',
      assignedTo: vikram._id,
      createdBy: admin._id,
      createdAt: minsAgo(35),
      replies: [],
    },
    {
      studentName: 'Rohan Gupta',
      studentEmail: 'rohan.gupta@zinmatt.edu',
      studentPhone: '+91 98301 77421',
      courseName: 'Digital Marketing Pro — Batch DM-21',
      department: 'Ops - Certificate & Docs',
      category: 'Certificate',
      subject: 'Employer HR verification link for graduation certificate',
      description:
        'HR background verification partner requested official verification confirmation for Certificate ID ZMT-2026-884.',
      priority: 'Medium',
      status: 'Resolved',
      assignedTo: ananya._id,
      createdBy: admin._id,
      createdAt: minsAgo(180),
      resolvedAt: minsAgo(90),
      replies: [
        {
          senderName: 'Ananya Roy',
          senderRole: 'Ops - Certificate & Docs',
          message:
            'Sent official signed verification PDF and public QR link to both student and HR.',
          createdAt: minsAgo(90),
        },
      ],
    },
    {
      studentName: 'Sneha Deshmukh',
      studentEmail: 'sneha.d@zinmatt.edu',
      studentPhone: '+91 98233 55901',
      courseName: 'Full Stack MERN — Batch FS-22',
      department: 'Placements',
      category: 'Placement Assistance',
      subject: 'Mock interview slot & portfolio review before agency drive',
      description:
        'Cleared capstone with 94%. Requesting mock technical round before Friday partner hiring drive.',
      priority: 'High',
      status: 'Pending',
      assignedTo: rajesh._id,
      createdBy: admin._id,
      createdAt: minsAgo(150),
      replies: [
        {
          senderName: 'Rajesh Kumar',
          senderRole: 'Placements',
          message:
            'Proposed Thursday 4:00 PM and 5:30 PM slots. Awaiting confirmation.',
          createdAt: minsAgo(80),
        },
      ],
    },
    {
      studentName: 'Aditya Sen',
      studentEmail: 'aditya.sen@zinmatt.edu',
      studentPhone: '+91 98190 61204',
      courseName: 'SEO & Performance Ads — Batch SP-14',
      department: 'IT - LMS Tech',
      category: 'LMS Tech Bug',
      subject: 'Quiz submission timer resets at 100% on macOS Safari',
      description:
        'Technical SEO graded quiz fails to save final score and throws HTTP 500 on Safari 18.',
      priority: 'Urgent',
      status: 'In Progress',
      assignedTo: tanmay._id,
      createdBy: admin._id,
      createdAt: minsAgo(140),
      replies: [
        {
          senderName: 'Tanmay Das',
          senderRole: 'IT - LMS Tech',
          message:
            'Reproduced Safari cookie SameSite issue on staging. Pushing patch shortly.',
          createdAt: minsAgo(55),
        },
      ],
    },
    {
      studentName: 'Divya Menon',
      studentEmail: 'divya.menon@zinmatt.edu',
      studentPhone: '+91 94442 78103',
      courseName: 'Digital Marketing Pro — Batch DM-24',
      department: 'Support - Course Access',
      category: 'LMS Access',
      subject: 'Password reset link expired before inbox delivery',
      description:
        'Corporate email scanner pre-fetched one-time reset token. Needed manual magic login link.',
      priority: 'Low',
      status: 'Resolved',
      assignedTo: vikram._id,
      createdBy: vikram._id,
      createdAt: minsAgo(125),
      resolvedAt: minsAgo(65),
      replies: [
        {
          senderName: 'Vikram Singh',
          senderRole: 'Support - Course Access',
          message:
            'Issued fresh 24-hour login link and confirmed active LMS dashboard session.',
          createdAt: minsAgo(65),
        },
      ],
    },
    {
      studentName: 'Kabir Malhotra',
      studentEmail: 'kabir.m@zinmatt.edu',
      studentPhone: '+91 98114 37261',
      courseName: 'Full Stack MERN — Batch FS-25',
      department: 'Support - Course Access',
      category: 'Batch Change',
      subject: 'Request to switch from morning batch to weekend batch',
      description:
        'Started full-time internship this week and needs transfer from Weekday FS-25 to Weekend WE-09.',
      priority: 'Medium',
      status: 'Open',
      assignedTo: null,
      createdBy: admin._id,
      createdAt: minsAgo(48),
      replies: [],
    },
    {
      studentName: 'Pooja Kulkarni',
      studentEmail: 'pooja.k@zinmatt.edu',
      studentPhone: '+91 98220 91834',
      courseName: 'Performance Marketing — Batch PM-18',
      department: 'Finance - Fee & Billing',
      category: 'Fee & Billing',
      subject: 'Merit scholarship 20% discount code not applied on final EMI',
      description:
        'Code ZMT-MERIT20 was approved during admission but final invoice still shows full amount.',
      priority: 'High',
      status: 'Open',
      assignedTo: null,
      createdBy: admin._id,
      createdAt: minsAgo(30),
      replies: [],
    },
    {
      studentName: 'Siddharth Rao',
      studentEmail: 'sid.rao@zinmatt.edu',
      studentPhone: '+91 96112 40982',
      courseName: 'Digital Marketing Pro — Batch DM-24',
      department: 'Ops - Certificate & Docs',
      category: 'Certificate',
      subject: 'Middle initial spelling fix on digital graduation certificate',
      description:
        'Requesting name update from Siddharth Rao to Siddharth K. Rao before physical diploma dispatch.',
      priority: 'Low',
      status: 'Open',
      assignedTo: null,
      createdBy: admin._id,
      createdAt: minsAgo(62),
      replies: [],
    },
    {
      studentName: 'Ishita Chatterjee',
      studentEmail: 'ishita.c@zinmatt.edu',
      studentPhone: '+91 98310 66219',
      courseName: 'Growth Marketing — Batch GM-09',
      department: 'Finance - Fee & Billing',
      category: 'Fee & Billing',
      subject: 'EMI autopay mandate update to new HDFC debit card',
      description:
        'Previous card expired. Updated mandate link verified and receipt sent.',
      priority: 'Medium',
      status: 'Resolved',
      assignedTo: sneha._id,
      createdBy: sneha._id,
      createdAt: minsAgo(210),
      resolvedAt: minsAgo(140),
      replies: [
        {
          senderName: 'Sneha Patel',
          senderRole: 'Finance - Fee & Billing',
          message: 'Mandate updated and confirmed active for next billing cycle.',
          createdAt: minsAgo(140),
        },
      ],
    },
  ];

  for (const item of sampleTickets) {
    await Ticket.create(item);
  }

  console.log('Seed completed successfully!');
  console.log('Default Admin:     admin@zinmatt.com / Admin@123');
  console.log('Sample Executive:  vikram.singh@zinmatt.com / Exec@123');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
