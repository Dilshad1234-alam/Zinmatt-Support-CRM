export const DEPARTMENTS = [
  'Support Team',
  'Tools Team',
  'Social Media',
  'Sales Team',
  'Telecalling',
];

export const ALL_DEPARTMENTS = [...DEPARTMENTS];

export const COURSES = [
  'Website Developer',
  'Social Media',
  'AI',
  'SEO',
  'Content Writing',
  'Meta Ads',
  'Google Ads',
  'Canva',
];

export const DRAWER_COURSES = [...COURSES];

export const LOG_STATUSES = ['Solved', 'Pending', 'In Progress'];

export const CALL_RESPONSES = [
  'Not response',
  'Call later',
  'Busy',
  'Wrong Number',
  'Yes',
];

export function deriveProblemSummary(problemText = '', maxLen = 60) {
  const clean = String(problemText).trim().replace(/\s+/g, ' ');
  if (!clean) return 'Student Call Doubt';
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 3)}...` : clean;
}

export function getTicketBatchLabel(ticket) {
  if (ticket?.batch?.trim()) return ticket.batch.trim();
  const raw = ticket?.courseBatch || ticket?.courseName || '';
  if (raw.includes('—')) return raw.split('—')[1]?.trim() || raw;
  return raw || '—';
}

export function getTicketResponseLabel(ticket) {
  return ticket?.callResponse?.trim() || 'Yes';
}

export function getTicketForwardLabel(ticket) {
  if (ticket?.forwardedTo?.trim() && ticket.forwardedTo.trim() !== 'None') {
    return ticket.forwardedTo.trim();
  }
  return 'None';
}

export function normalizeMobileKey(phone = '') {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 10) return '';
  return digits.slice(-10);
}

export function matchesMobileQuery(phone = '', query = '') {
  const rawQ = String(query || '').trim();
  if (!rawQ) return true;
  let qDigits = rawQ.replace(/\D/g, '');
  if (!qDigits) return true;
  if (qDigits.length > 10 && qDigits.startsWith('91')) {
    qDigits = qDigits.slice(2);
  } else if (qDigits.length > 10 && qDigits.startsWith('0')) {
    qDigits = qDigits.slice(1);
  }
  const pDigits = String(phone || '').replace(/\D/g, '');
  if (!pDigits) return false;
  const pLast10 = pDigits.length >= 10 ? pDigits.slice(-10) : pDigits;
  return pDigits.includes(qDigits) || pLast10.includes(qDigits);
}

export function buildMobileCountMap(tickets = []) {
  const map = new Map();
  tickets.forEach((t) => {
    const key = normalizeMobileKey(t?.studentPhone);
    if (!key) return;
    map.set(key, (map.get(key) || 0) + 1);
  });
  return map;
}

export function countUniqueStudents(tickets = []) {
  const keys = new Set();
  tickets.forEach((t) => {
    const mobileKey = normalizeMobileKey(t?.studentPhone);
    if (mobileKey) {
      keys.add(`m:${mobileKey}`);
      return;
    }
    const nameKey = String(t?.studentName || '')
      .trim()
      .toLowerCase();
    if (nameKey) {
      keys.add(`n:${nameKey}`);
    }
  });
  return keys.size;
}

export function getUniqueBatches(tickets = []) {
  const set = new Set();
  tickets.forEach((t) => {
    const label = getTicketBatchLabel(t);
    if (label && label !== '—') {
      set.add(label);
    }
  });
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export const TIME_PERIOD_OPTIONS = [
  { value: 'ALL', label: 'Time: All Time' },
  { value: 'DAY', label: 'Time: Day' },
  { value: 'WEEK', label: 'Time: Week' },
  { value: 'MONTH', label: 'Time: Month' },
  { value: 'YEAR', label: 'Time: Year' },
];

export const TICKET_SOURCE_OPTIONS = [
  { value: 'ALL', label: 'Source: All' },
  { value: 'EXECUTIVE', label: 'Team Only' },
  { value: 'ADMIN', label: 'HOD Only' },
];

export function getTicketSourceRole(ticket) {
  if (!ticket) return 'EXECUTIVE';
  const explicit = String(ticket.createdByRole || '').trim().toUpperCase();
  if (explicit === 'ADMIN' || explicit === 'EXECUTIVE') return explicit;
  const creatorRole = String(ticket.createdBy?.role || '').trim().toUpperCase();
  if (creatorRole === 'ADMIN' || creatorRole === 'EXECUTIVE') return creatorRole;
  const assigneeRole = String(ticket.assignedTo?.role || '').trim().toUpperCase();
  if (assigneeRole === 'ADMIN' || assigneeRole === 'EXECUTIVE') return assigneeRole;
  return 'EXECUTIVE';
}

export function matchesTicketSource(ticket, sourceFilter = 'ALL') {
  if (!sourceFilter || sourceFilter === 'ALL') return true;
  return getTicketSourceRole(ticket) === sourceFilter;
}

export function ticketBelongsToMember(ticket, member) {
  if (!ticket || !member) return false;
  const targetUserId = String(member._id || member.id || '');
  const targetUserNameLower = String(member.name || '')
    .trim()
    .toLowerCase();
  const assignedId = String(
    ticket.assignedTo?._id ||
      ticket.assignedTo?.id ||
      (typeof ticket.assignedTo === 'string' ? ticket.assignedTo : '') ||
      ''
  );
  if (assignedId) {
    return Boolean(targetUserId) && assignedId === targetUserId;
  }

  const createdId = String(
    ticket.createdBy?._id ||
      ticket.createdBy?.id ||
      (typeof ticket.createdBy === 'string' ? ticket.createdBy : '') ||
      ''
  );
  if (createdId) {
    return Boolean(targetUserId) && createdId === targetUserId;
  }

  const firstReplySender = String(ticket.replies?.[0]?.senderName || '')
    .trim()
    .toLowerCase();
  return Boolean(targetUserNameLower) && firstReplySender === targetUserNameLower;
}

function getISTCalendarParts(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  }).formatToParts(d);
  const byType = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    year: Number(byType.year),
    month: Number(byType.month),
    day: Number(byType.day),
    weekday: byType.weekday,
  };
}

export function matchesTimePeriodIST(ticket, period = 'ALL', now = new Date()) {
  if (!period || period === 'ALL') return true;
  const rawDate = ticket?.createdAt || ticket?.loggedAt || ticket?.updatedAt;
  if (!rawDate) return false;

  const target = getISTCalendarParts(rawDate);
  const current = getISTCalendarParts(now);
  if (!target || !current) return false;

  if (period === 'DAY') {
    return (
      target.year === current.year &&
      target.month === current.month &&
      target.day === current.day
    );
  }

  if (period === 'MONTH') {
    return target.year === current.year && target.month === current.month;
  }

  if (period === 'YEAR') {
    return target.year === current.year;
  }

  if (period === 'WEEK') {
    const weekdayOffset = {
      Mon: 0,
      Tue: 1,
      Wed: 2,
      Thu: 3,
      Fri: 4,
      Sat: 5,
      Sun: 6,
    };
    const offset = weekdayOffset[current.weekday] ?? 0;
    const currentDayUTC = Date.UTC(current.year, current.month - 1, current.day);
    const weekStartUTC = currentDayUTC - offset * 86400000;
    const weekEndUTC = weekStartUTC + 6 * 86400000;
    const targetDayUTC = Date.UTC(target.year, target.month - 1, target.day);
    return targetDayUTC >= weekStartUTC && targetDayUTC <= weekEndUTC;
  }

  return true;
}

export function isSolvedTodayIST(ticket, now = new Date()) {
  if (!ticket || !isSolvedStatus(ticket.status)) return false;
  const rawDate = ticket.resolvedAt || ticket.updatedAt || ticket.createdAt;
  if (!rawDate) return false;
  const target = getISTCalendarParts(rawDate);
  const current = getISTCalendarParts(now);
  if (!target || !current) return false;
  return (
    target.year === current.year &&
    target.month === current.month &&
    target.day === current.day
  );
}

export const BATCHES = [
  ...Array.from(
    { length: 30 },
    (_, i) => `Batch ${String(i + 1).padStart(2, '0')}`
  ),
  'Morning Batch',
  'Evening Batch',
  'Weekend Batch',
];

export const CATEGORIES = [
  'Course Doubt',
  'Tools & Software Access',
  'Live Class & Recording',
  'Assignment & Practical',
  'Account & Login Issue',
  'Batch & Timing',
  'Certificate & Billing',
  'General Support',
];

export const STATUSES = ['Solved', 'Pending', 'In Progress'];

export function isSolvedStatus(status) {
  return status === 'Solved' || status === 'Resolved';
}

export function getTicketSolutionText(ticket) {
  if (!ticket) return '';
  if (ticket.solutionGiven?.trim()) return ticket.solutionGiven.trim();
  const replies = Array.isArray(ticket.replies) ? ticket.replies : [];
  for (let i = replies.length - 1; i >= 0; i -= 1) {
    const r = replies[i];
    if (!r.isInternal && !r.isSystem && r.message?.trim()) {
      return r.message.trim();
    }
  }
  return '';
}

export function getTicketCourseParts(ticket) {
  const raw = ticket?.courseBatch || ticket?.courseName || '';
  const parts = raw.split('—').map((s) => s.trim());
  const course = ticket?.course?.trim() || parts[0] || COURSES[0];
  const batch = ticket?.batch?.trim() || parts[1] || '';
  return {
    course,
    batch,
    formatted: batch ? `${course} — ${batch}` : course,
  };
}

export const PRIORITIES = ['Urgent', 'High', 'Medium', 'Low'];

export const STATUS_PILL_STYLES = {
  Open: {
    bg: 'bg-[#EEF2FF]',
    text: 'text-[#3730A3]',
    border: 'border-[#C7D2FE]',
    dot: 'bg-[#4F46E5]',
  },
  Pending: {
    bg: 'bg-[#FEF3EB]',
    text: 'text-[#B45309]',
    border: 'border-[#FCD9BD]',
    dot: 'bg-[#F59E0B]',
  },
  'In Progress': {
    bg: 'bg-[#FFF1EB]',
    text: 'text-[#C2410C]',
    border: 'border-[#FDBA8C]',
    dot: 'bg-[#FB7336]',
  },
  Solved: {
    bg: 'bg-[#ECFDF3]',
    text: 'text-[#15803D]',
    border: 'border-[#BBF7D0]',
    dot: 'bg-[#22C55E]',
  },
  'Not solved': {
    bg: 'bg-[#FEF2F2]',
    text: 'text-[#B91C1C]',
    border: 'border-[#FECACA]',
    dot: 'bg-[#EF4444]',
  },
  'Other Department': {
    bg: 'bg-[#EEF2FF]',
    text: 'text-[#3730A3]',
    border: 'border-[#C7D2FE]',
    dot: 'bg-[#4F46E5]',
  },
  Resolved: {
    bg: 'bg-[#ECFDF3]',
    text: 'text-[#15803D]',
    border: 'border-[#BBF7D0]',
    dot: 'bg-[#22C55E]',
  },
  Overdue: {
    bg: 'bg-[#FEF2F2]',
    text: 'text-[#B91C1C]',
    border: 'border-[#FECACA]',
    dot: 'bg-[#EF4444]',
  },
};

export const PRIORITY_PILL_STYLES = {
  Urgent: {
    bg: 'bg-[#FEF2F2]',
    text: 'text-[#B91C1C]',
    border: 'border-[#FECACA]',
    dot: 'bg-[#EF4444]',
  },
  High: {
    bg: 'bg-[#FFF4EC]',
    text: 'text-[#C2410C]',
    border: 'border-[#FDBA8C]',
    dot: 'bg-[#FB7336]',
  },
  Medium: {
    bg: 'bg-[#FEF9E7]',
    text: 'text-[#A16207]',
    border: 'border-[#FDE68A]',
    dot: 'bg-[#EAB308]',
  },
  Low: {
    bg: 'bg-[#F1F5F9]',
    text: 'text-[#475569]',
    border: 'border-[#E2E8F0]',
    dot: 'bg-[#94A3B8]',
  },
};

const AVATAR_PALETTE = [
  { bg: '#EFF6FF', text: '#1D4ED8' },
  { bg: '#FEF3C7', text: '#B45309' },
  { bg: '#ECFDF5', text: '#047857' },
  { bg: '#F5F3FF', text: '#6D28D9' },
  { bg: '#FEF2F2', text: '#B91C1C' },
  { bg: '#FDF2F8', text: '#BE185D' },
];

export function getInitials(name = '') {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'ZM'
  );
}

export function getAvatarColors(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % AVATAR_PALETTE.length;
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

export function formatMinutes(totalMinutes) {
  if (!totalMinutes || totalMinutes <= 0) return '0m';
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const mins = Math.round(totalMinutes % 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function formatRelativeTime(isoDate) {
  if (!isoDate) return 'Just now';
  const diffMins = Math.max(
    1,
    Math.round((Date.now() - new Date(isoDate).getTime()) / 60000)
  );
  if (diffMins < 60) return `${diffMins}m ago`;
  const hrs = Math.floor(diffMins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function formatDayDateIST(isoDate) {
  if (!isoDate) return { dayDate: '—', time: '' };
  try {
    const d = new Date(isoDate);
    const weekday = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
    }).format(d);
    const day = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
    }).format(d);
    const month = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      month: 'short',
    }).format(d);
    const year = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
    }).format(d);
    const time = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
      .format(d)
      .toUpperCase();
    return {
      dayDate: `${weekday}, ${day} ${month} ${year}`,
      time,
    };
  } catch {
    return { dayDate: '—', time: '' };
  }
}

export function formatFullDayDateTimeIST(isoDate) {
  if (!isoDate) return '—';
  try {
    const d = new Date(isoDate);
    const weekday = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'long',
    }).format(d);
    const day = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
    }).format(d);
    const month = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      month: 'short',
    }).format(d);
    const year = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
    }).format(d);
    const time = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
      .format(d)
      .toUpperCase();
    return `${weekday}, ${day} ${month} ${year} • ${time}`;
  } catch {
    return '—';
  }
}

export function isSameDay(dateA, dateB = new Date()) {
  if (!dateA) return false;
  const a = new Date(dateA);
  const b = new Date(dateB);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function getTicketElapsedMinutes(ticket) {
  if (!ticket?.createdAt) return 15;
  const start = new Date(ticket.createdAt).getTime();
  const end = ticket.resolvedAt
    ? new Date(ticket.resolvedAt).getTime()
    : Date.now();
  return Math.max(5, Math.round((end - start) / 60000));
}

export function getTicketResolutionLabel(ticket) {
  return formatMinutes(getTicketElapsedMinutes(ticket));
}

export function getTicketSlaInfo(ticket) {
  const mins = getTicketElapsedMinutes(ticket);
  if (isSolvedStatus(ticket.status)) {
    return { label: `Solved (${formatMinutes(mins)})`, state: 'met' };
  }
  if (ticket.status === 'Overdue' || mins > 240) {
    const overMins = Math.max(14, mins - 240);
    return { label: `Overdue (${formatMinutes(overMins)})`, state: 'overdue' };
  }
  const left = Math.max(15, 240 - mins);
  return { label: `${formatMinutes(left)} left`, state: 'normal' };
}

