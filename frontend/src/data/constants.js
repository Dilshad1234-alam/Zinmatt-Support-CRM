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

