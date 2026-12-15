import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarCheck2,
  TrendingUp,
  CheckCircle2,
  Clock,
  CalendarDays,
  CalendarRange,
  ArrowLeft,
  X,
  Filter,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import {
  STATUS_PILL_STYLES,
  buildMobileCountMap,
  countUniqueStudents,
  getAvatarColors,
  getInitials,
  getTicketBatchLabel,
  getTicketForwardLabel,
  getTicketSolutionText,
  isSolvedStatus,
  matchesTimePeriodIST,
  normalizeMobileKey,
} from '../data/constants';

function isForwardedTicket(ticket) {
  return (
    getTicketForwardLabel(ticket) !== 'None' ||
    ticket.status === 'Other Department'
  );
}

function isPendingFollowUp(ticket) {
  return !isSolvedStatus(ticket.status) && !isForwardedTicket(ticket);
}

function getISTDateKey(dateInput = new Date()) {
  if (!dateInput) return '';
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(dateInput));
  } catch {
    return '';
  }
}

function formatISTDateHeading(dateInput) {
  if (!dateInput) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(dateInput));
  } catch {
    return '—';
  }
}

function getISTMonthKey(dateInput = new Date()) {
  const dayKey = getISTDateKey(dateInput);
  return dayKey ? dayKey.slice(0, 7) : '';
}

function formatISTMonthHeading(dateInput) {
  if (!dateInput) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      month: 'short',
      year: 'numeric',
    }).format(new Date(dateInput));
  } catch {
    return '—';
  }
}

export default function MyProgressView({
  tickets = [],
  currentUser,
  viewingMember = null,
  onExitMemberPortal,
  onOpenTodaysWork,
  onSelectTicket,
}) {
  const [selectedDateKey, setSelectedDateKey] = useState(null);
  const [selectedMonthKey, setSelectedMonthKey] = useState(null);
  const monthDetailsRef = useRef(null);
  const dayDetailsRef = useRef(null);

  useEffect(() => {
    if (selectedMonthKey && monthDetailsRef.current) {
      monthDetailsRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [selectedMonthKey]);

  useEffect(() => {
    if (selectedDateKey && dayDetailsRef.current) {
      dayDetailsRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [selectedDateKey]);
  const effectiveUser = viewingMember || currentUser;
  const targetUserId = String(effectiveUser?._id || effectiveUser?.id || '');
  const targetUserNameLower = String(effectiveUser?.name || '')
    .trim()
    .toLowerCase();
  const isMemberPortalPreview = Boolean(viewingMember);
  const todayKeyIST = getISTDateKey(new Date());
  const currentMonthKeyIST = getISTMonthKey(new Date());
  const mobileCountMap = useMemo(() => buildMobileCountMap(tickets), [tickets]);

  const memberTickets = useMemo(() => {
    return tickets.filter((t) => {
      const assignedId = String(t.assignedTo?._id || t.assignedTo?.id || '');
      const createdId = String(t.createdBy?._id || t.createdBy || '');
      const firstReplySender = String(t.replies?.[0]?.senderName || '')
        .trim()
        .toLowerCase();
      return (
        assignedId === targetUserId ||
        createdId === targetUserId ||
        (Boolean(targetUserNameLower) &&
          !assignedId &&
          !createdId &&
          firstReplySender === targetUserNameLower)
      );
    });
  }, [tickets, targetUserId, targetUserNameLower]);

  const metrics = useMemo(() => {
    const total = memberTickets.length;
    const solved = memberTickets.filter((t) => isSolvedStatus(t.status)).length;
    const pending = memberTickets.filter((t) => isPendingFollowUp(t)).length;
    const forwarded = memberTickets.filter((t) => isForwardedTicket(t)).length;

    const todayList = memberTickets.filter((t) =>
      matchesTimePeriodIST(t, 'DAY')
    );
    const todayLogged = todayList.length;
    const todaySolved = todayList.filter((t) =>
      isSolvedStatus(t.status)
    ).length;
    const todayStudents = countUniqueStudents(todayList);

    const weekList = memberTickets.filter((t) =>
      matchesTimePeriodIST(t, 'WEEK')
    );
    const weekLogged = weekList.length;
    const weekSolved = weekList.filter((t) => isSolvedStatus(t.status)).length;

    const monthList = memberTickets.filter((t) =>
      matchesTimePeriodIST(t, 'MONTH')
    );
    const monthLogged = monthList.length;
    const monthSolved = monthList.filter((t) =>
      isSolvedStatus(t.status)
    ).length;

    const solveRate = total > 0 ? Math.round((solved / total) * 100) : 0;
    const yesCount = memberTickets.filter(
      (t) => String(t.callResponse || 'Yes').trim().toLowerCase() === 'yes'
    ).length;
    const responseYesRate =
      total > 0 ? Math.round((yesCount / total) * 100) : 0;

    // Breakdown bar uses total of the 3 mutually exclusive buckets
    const solvedOnly = solved;
    const pendingOnly = pending;
    const forwardedOpen = memberTickets.filter(
      (t) => !isSolvedStatus(t.status) && isForwardedTicket(t)
    ).length;
    const bucketTotal = Math.max(
      1,
      solvedOnly + pendingOnly + forwardedOpen
    );

    const solvedPct =
      total > 0 ? Math.round((solvedOnly / bucketTotal) * 100) : 0;
    const pendingPct =
      total > 0 ? Math.round((pendingOnly / bucketTotal) * 100) : 0;
    const forwardedPct =
      total > 0 ? Math.round((forwardedOpen / bucketTotal) * 100) : 0;

    return {
      total,
      solved,
      pending,
      forwarded,
      forwardedOpen,
      todayLogged,
      todaySolved,
      todayStudents,
      weekLogged,
      weekSolved,
      monthLogged,
      monthSolved,
      solveRate,
      responseYesRate,
      solvedPct,
      pendingPct,
      forwardedPct,
    };
  }, [memberTickets]);

  const dailyWorkRows = useMemo(() => {
    const map = {};
    memberTickets.forEach((t) => {
      const rawDate = t.createdAt || t.loggedAt || t.updatedAt;
      const key = getISTDateKey(rawDate);
      if (!key) return;
      if (!map[key]) {
        map[key] = {
          dateKey: key,
          label: formatISTDateHeading(rawDate),
          isToday: key === todayKeyIST,
          logged: 0,
          solved: 0,
          pending: 0,
          forwarded: 0,
        };
      }
      map[key].logged += 1;
      if (isSolvedStatus(t.status)) map[key].solved += 1;
      else if (isPendingFollowUp(t)) map[key].pending += 1;
      if (isForwardedTicket(t)) map[key].forwarded += 1;
    });
    return Object.values(map)
      .map((row) => ({
        ...row,
        completionRate:
          row.logged > 0 ? Math.round((row.solved / row.logged) * 100) : 0,
      }))
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [memberTickets, todayKeyIST]);

  const monthlyWorkRows = useMemo(() => {
    const map = {};
    memberTickets.forEach((t) => {
      const rawDate = t.createdAt || t.loggedAt || t.updatedAt;
      const key = getISTMonthKey(rawDate);
      if (!key) return;
      if (!map[key]) {
        map[key] = {
          monthKey: key,
          label: formatISTMonthHeading(rawDate),
          isCurrentMonth: key === currentMonthKeyIST,
          logged: 0,
          solved: 0,
          pending: 0,
          forwarded: 0,
          batchesSet: new Set(),
          tickets: [],
        };
      }
      map[key].logged += 1;
      if (isSolvedStatus(t.status)) map[key].solved += 1;
      else if (isPendingFollowUp(t)) map[key].pending += 1;
      if (isForwardedTicket(t)) map[key].forwarded += 1;
      const b = getTicketBatchLabel(t);
      if (b && b !== '—') map[key].batchesSet.add(b);
      map[key].tickets.push(t);
    });

    return Object.values(map)
      .map((row) => {
        const batches = Array.from(row.batchesSet).sort((a, b) =>
          a.localeCompare(b)
        );
        const uniqueStudents = countUniqueStudents(row.tickets);
        const batchPreview =
          batches.length > 3
            ? `${batches.slice(0, 3).join(', ')} (+${batches.length - 3})`
            : batches.join(', ') || 'General Batches';
        return {
          monthKey: row.monthKey,
          label: row.label,
          isCurrentMonth: row.isCurrentMonth,
          logged: row.logged,
          solved: row.solved,
          pending: row.pending,
          forwarded: row.forwarded,
          uniqueStudents,
          batchPreview,
          allBatchesTitle: batches.join(', '),
          completionRate:
            row.logged > 0 ? Math.round((row.solved / row.logged) * 100) : 0,
        };
      })
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [memberTickets, currentMonthKeyIST]);

  const selectedDayMeta = useMemo(
    () => dailyWorkRows.find((r) => r.dateKey === selectedDateKey) || null,
    [dailyWorkRows, selectedDateKey]
  );

  const selectedMonthMeta = useMemo(
    () => monthlyWorkRows.find((r) => r.monthKey === selectedMonthKey) || null,
    [monthlyWorkRows, selectedMonthKey]
  );

  const selectedDayTickets = useMemo(() => {
    if (!selectedDateKey) return [];
    return memberTickets.filter(
      (t) =>
        getISTDateKey(t.createdAt || t.loggedAt || t.updatedAt) ===
        selectedDateKey
    );
  }, [memberTickets, selectedDateKey]);

  const selectedMonthTickets = useMemo(() => {
    if (!selectedMonthKey) return [];
    return memberTickets.filter(
      (t) =>
        getISTMonthKey(t.createdAt || t.loggedAt || t.updatedAt) ===
        selectedMonthKey
    );
  }, [memberTickets, selectedMonthKey]);

  const renderDetailRow = (ticket) => {
    const st = STATUS_PILL_STYLES[ticket.status] || STATUS_PILL_STYLES.Pending;
    const displayStatus =
      ticket.status === 'Resolved' ? 'Solved' : ticket.status;
    const problemText = ticket.description || ticket.subject || '';
    const solutionText = getTicketSolutionText(ticket);
    const forwardLabel = getTicketForwardLabel(ticket);
    const repeatCount =
      mobileCountMap.get(normalizeMobileKey(ticket.studentPhone)) || 0;

    return (
      <tr key={ticket._id} className="hover:bg-gray-50/70 transition-colors">
        <td className="px-5 py-3.5 align-middle text-xs font-semibold text-[#FB7336] whitespace-nowrap">
          {ticket.ticketCode}
        </td>
        <td className="px-4 py-3.5 align-middle whitespace-nowrap">
          <div className="flex flex-col items-start gap-1">
            <span className="text-xs font-semibold text-[#111827] leading-snug">
              {ticket.studentName}
            </span>
            {repeatCount > 1 && (
              <span
                title={`${repeatCount} logged doubts for this student`}
                className="inline-flex items-center rounded-full border border-[#FDBA8C]/80 bg-[#FFF4EC] px-2 py-0.5 text-[10px] font-semibold text-[#C2410C] leading-tight"
              >
                Repeat ({repeatCount})
              </span>
            )}
          </div>
        </td>
        <td className="px-4 py-3.5 align-middle whitespace-nowrap">
          <div className="text-xs font-medium text-slate-800 tabular-nums">
            {ticket.studentPhone || ticket.studentEmail || '—'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {getTicketBatchLabel(ticket)}
          </div>
        </td>
        <td className="px-4 py-3.5 align-middle min-w-[220px] max-w-[280px]">
          <p
            title={problemText}
            className="text-xs text-[#111827] leading-snug line-clamp-2"
          >
            {problemText}
          </p>
        </td>
        <td className="px-4 py-3.5 align-middle min-w-[220px] max-w-[280px]">
          {solutionText ? (
            <p
              title={solutionText}
              className="text-xs text-slate-700 leading-snug line-clamp-2"
            >
              {solutionText}
            </p>
          ) : (
            <span className="text-xs text-gray-400 italic">
              Pending solution
            </span>
          )}
        </td>
        <td className="px-4 py-3.5 align-middle text-center whitespace-nowrap">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${st.bg} ${st.text} ${st.border}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
            {displayStatus}
          </span>
        </td>
        <td className="px-4 py-3.5 align-middle text-left whitespace-nowrap text-xs">
          {forwardLabel !== 'None' ? (
            <span className="inline-flex items-center rounded-full border border-[#FDBA8C]/80 bg-[#FFF4EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#C2410C]">
              → {forwardLabel}
            </span>
          ) : (
            <span className="text-slate-600">None (Handled by Me)</span>
          )}
        </td>
        <td className="px-5 py-3.5 align-middle text-right whitespace-nowrap">
          <button
            type="button"
            onClick={() => onSelectTicket(ticket._id)}
            className="rounded-lg bg-[#111827] hover:bg-[#1F2937] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            Manage
          </button>
        </td>
      </tr>
    );
  };

  const previewAvatar = viewingMember
    ? getAvatarColors(viewingMember.email || viewingMember.name)
    : null;

  return (
    <div className="space-y-5">
      {/* Admin Member Portal Preview Banner */}
      {isMemberPortalPreview && viewingMember && (
        <div className="rounded-2xl border border-[#FDBA8C] bg-[#FFF8F3] px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              style={{
                backgroundColor: previewAvatar?.bg,
                color: previewAvatar?.text,
              }}
              className="h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
            >
              {getInitials(viewingMember.name)}
            </span>
            <div className="min-w-0">
              <div className="font-heading text-sm font-bold text-[#111827] truncate">
                Viewing Progress: {viewingMember.name} ·{' '}
                {viewingMember.department || 'Support Team'}
              </div>
              <div className="text-xs text-slate-600 truncate">
                {viewingMember.email} · {metrics.total} total logged doubt
                {metrics.total !== 1 ? 's' : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2 shrink-0">
            {onOpenTodaysWork && (
              <button
                type="button"
                onClick={onOpenTodaysWork}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#FDBA8C] bg-white hover:bg-[#FFF4EC] px-3.5 py-2 text-xs font-semibold text-[#C2410C] whitespace-nowrap transition-colors cursor-pointer"
              >
                <span>Today&apos;s Work</span>
              </button>
            )}
            {onExitMemberPortal && (
              <button
                type="button"
                onClick={onExitMemberPortal}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-gray-50 px-3.5 py-2 text-xs font-semibold text-[#111827] whitespace-nowrap transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Team</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* 4 Personal Progress KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#FDBA8C]/80 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-gray-600">
              Today Progress
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl brand-gradient text-white shrink-0">
              <CalendarCheck2 className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 mt-2.5">
            <span className="font-heading text-3xl font-bold text-[#111827] tabular-nums">
              {metrics.todaySolved}
            </span>
            <span className="text-xs font-medium text-gray-500">
              / {metrics.todayLogged} logged today
            </span>
          </div>
          <div className="text-[11.5px] text-gray-500 mt-2">
            {metrics.todayStudents} student
            {metrics.todayStudents !== 1 ? 's' : ''} assisted today (IST)
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-gray-600">
              Weekly &amp; Monthly
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF4EC] text-[#EA580C] shrink-0">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-3 mt-2.5">
            <div>
              <span className="font-heading text-2xl font-bold text-[#111827] tabular-nums">
                {metrics.weekSolved}
              </span>
              <span className="ml-1 text-xs font-medium text-gray-500">
                this week
              </span>
            </div>
            <span className="text-gray-300">|</span>
            <div>
              <span className="font-heading text-2xl font-bold text-[#EA580C] tabular-nums">
                {metrics.monthSolved}
              </span>
              <span className="ml-1 text-xs font-medium text-gray-500">
                this month
              </span>
            </div>
          </div>
          <div className="text-[11.5px] text-gray-500 mt-2">
            {metrics.weekLogged} logged this week · {metrics.monthLogged} this
            month
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-gray-600">
              Solve Rate &amp; Response
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECFDF3] text-[#15803D] shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-2.5 mt-2.5">
            <span className="font-heading text-3xl font-bold text-emerald-700 tabular-nums">
              {metrics.solveRate}%
            </span>
            <span className="rounded-full bg-[#ECFDF3] border border-[#BBF7D0] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D] tabular-nums">
              {metrics.responseYesRate}% Yes
            </span>
          </div>
          <div className="text-[11.5px] text-gray-500 mt-2">
            {metrics.solved} solved out of {metrics.total} total doubts
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-gray-600">
              Pending &amp; Forwarded
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF3EB] text-[#B45309] shrink-0">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-3 mt-2.5">
            <div>
              <span className="font-heading text-2xl font-bold text-[#C2410C] tabular-nums">
                {metrics.pending}
              </span>
              <span className="ml-1 text-xs font-medium text-gray-500">
                pending
              </span>
            </div>
            <span className="text-gray-300">|</span>
            <div>
              <span className="font-heading text-2xl font-bold text-indigo-700 tabular-nums">
                {metrics.forwarded}
              </span>
              <span className="ml-1 text-xs font-medium text-gray-500">
                forwarded
              </span>
            </div>
          </div>
          <div className="text-[11.5px] text-gray-500 mt-2">
            Open follow-ups and routed entries
          </div>
        </div>
      </section>

      {/* Clean Solved vs. Pending vs. Forwarded Progress Bar */}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-[15px] font-bold text-[#111827]">
              Overall Doubt Resolution Breakdown
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Solved vs. Pending vs. Forwarded distribution across all your logged doubts
            </p>
          </div>
          <span className="rounded-full bg-[#FFF4EC] border border-[#FDBA8C]/70 px-3 py-1 text-xs font-semibold text-[#C2410C] tabular-nums">
            {metrics.solveRate}% Solved
          </span>
        </div>

        <div className="h-3 w-full rounded-full bg-gray-100 overflow-hidden flex">
          {metrics.solvedPct > 0 && (
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${metrics.solvedPct}%` }}
              title={`Solved: ${metrics.solved} (${metrics.solvedPct}%)`}
            />
          )}
          {metrics.pendingPct > 0 && (
            <div
              className="h-full brand-gradient transition-all duration-300"
              style={{ width: `${metrics.pendingPct}%` }}
              title={`Pending: ${metrics.pending} (${metrics.pendingPct}%)`}
            />
          )}
          {metrics.forwardedPct > 0 && (
            <div
              className="h-full bg-indigo-500 transition-all duration-300"
              style={{ width: `${metrics.forwardedPct}%` }}
              title={`Open Forwarded: ${metrics.forwardedOpen} (${metrics.forwardedPct}%)`}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0" />
            <span className="text-gray-600">Solved:</span>
            <strong className="text-[#111827] tabular-nums">
              {metrics.solved} ({metrics.solvedPct}%)
            </strong>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FB7336] shrink-0" />
            <span className="text-gray-600">Pending:</span>
            <strong className="text-[#111827] tabular-nums">
              {metrics.pending} ({metrics.pendingPct}%)
            </strong>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-indigo-500 shrink-0" />
            <span className="text-gray-600">Forwarded:</span>
            <strong className="text-[#111827] tabular-nums">
              {metrics.forwarded}
            </strong>
          </div>
        </div>
      </section>

      {/* Daily Work Log (Day-by-Day) */}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-[#E5E7EB]">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF4EC] text-[#FB7336] shrink-0">
              <CalendarDays className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-heading text-[15px] font-bold text-[#111827]">
                Daily Work Log (Day-by-Day)
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Click any date row to inspect the student doubts you handled that day
              </p>
            </div>
          </div>

          <span className="rounded-full border border-[#E5E7EB] bg-gray-50 px-3 py-1 text-[11px] font-semibold text-gray-700 tabular-nums shrink-0">
            {dailyWorkRows.length} active day
            {dailyWorkRows.length !== 1 ? 's' : ''}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-gray-50/60">
                <th className="px-5 py-3 text-[12.5px] font-semibold text-slate-600 whitespace-nowrap">
                  Date (IST)
                </th>
                <th className="px-4 py-3 text-center text-[12.5px] font-semibold text-slate-600 whitespace-nowrap">
                  Logged
                </th>
                <th className="px-4 py-3 text-center text-[12.5px] font-semibold text-slate-600 whitespace-nowrap">
                  Solved
                </th>
                <th className="px-4 py-3 text-center text-[12.5px] font-semibold text-slate-600 whitespace-nowrap">
                  Pending
                </th>
                <th className="px-4 py-3 text-center text-[12.5px] font-semibold text-slate-600 whitespace-nowrap">
                  Forwarded
                </th>
                <th className="px-5 py-3 text-right text-[12.5px] font-semibold text-slate-600 whitespace-nowrap">
                  Completion
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {dailyWorkRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-xs text-gray-500"
                  >
                    No daily work history yet. Log student doubts from Today&apos;s Work to track your progress.
                  </td>
                </tr>
              ) : (
                dailyWorkRows.map((row) => {
                  const isSelected = selectedDateKey === row.dateKey;
                  return (
                    <tr
                      key={row.dateKey}
                      onClick={() => {
                        setSelectedMonthKey(null);
                        setSelectedDateKey((prev) =>
                          prev === row.dateKey ? null : row.dateKey
                        );
                      }}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#FFF4EC]/80'
                          : 'bg-white hover:bg-gray-50/70'
                      }`}
                    >
                      <td className="px-5 py-3.5 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="text-[13.5px] font-semibold text-[#111827]">
                            {row.label}
                          </span>
                          {row.isToday && (
                            <span className="rounded-full brand-gradient px-2 py-0.5 text-[10px] font-semibold text-white">
                              Today
                            </span>
                          )}
                          {isSelected && (
                            <span className="rounded-full border border-[#FDBA8C] bg-[#FFF4EC] px-2 py-0.5 text-[10px] font-semibold text-[#C2410C]">
                              Viewing
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-middle text-center text-[14px] font-semibold text-[#111827] tabular-nums">
                        {row.logged}
                      </td>
                      <td className="px-4 py-3.5 align-middle text-center text-[14px] font-semibold text-emerald-700 tabular-nums">
                        {row.solved}
                      </td>
                      <td className="px-4 py-3.5 align-middle text-center text-[14px] font-semibold text-[#C2410C] tabular-nums">
                        {row.pending}
                      </td>
                      <td className="px-4 py-3.5 align-middle text-center text-[14px] font-semibold text-indigo-700 tabular-nums">
                        {row.forwarded}
                      </td>
                      <td className="px-5 py-3.5 align-middle text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold tabular-nums ${
                              row.completionRate >= 80
                                ? 'bg-[#ECFDF3] text-[#15803D]'
                                : 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {row.completionRate}%
                          </span>
                          {isSelected ? (
                            <ChevronDown className="w-4 h-4 text-[#FB7336]" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-gray-400" />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Clicked Day Drill-Down Table */}
      {selectedDayMeta && (
        <section
          ref={dayDetailsRef}
          className="rounded-2xl border border-[#FDBA8C] bg-white overflow-hidden shadow-xs"
        >
          <div className="px-5 py-3.5 border-b border-[#E5E7EB] bg-[#FFF8F3]/60 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF4EC] text-[#FB7336]">
                <Filter className="w-3.5 h-3.5" />
              </span>
              <div>
                <h4 className="font-heading text-sm font-bold text-[#111827]">
                  Doubts Handled on {selectedDayMeta.label}
                </h4>
                <p className="text-[11.5px] text-gray-500">
                  {selectedDayTickets.length} student doubt
                  {selectedDayTickets.length !== 1 ? 's' : ''} · Click Manage to inspect or update
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedDateKey(null)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white hover:bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1040px]">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-gray-50/50">
                  <th className="px-5 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    ID
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Student Name
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Mobile / Batch
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Student Problem
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Student Solution
                  </th>
                  <th className="px-4 py-3 text-center text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Status
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Forward
                  </th>
                  <th className="px-5 py-3 text-[12px] font-semibold text-slate-600 text-right whitespace-nowrap">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {selectedDayTickets.map(renderDetailRow)}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Monthly Work Summary (Month-by-Month Breakdown) */}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-[#E5E7EB]">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF4EC] text-[#EA580C] shrink-0">
              <CalendarRange className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-heading text-[15px] font-bold text-[#111827]">
                Monthly Work Summary (Month-by-Month)
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                See how much work you completed each month and click any month row to inspect every doubt handled
              </p>
            </div>
          </div>

          <span className="rounded-full border border-[#E5E7EB] bg-gray-50 px-3 py-1 text-[11px] font-semibold text-gray-700 tabular-nums shrink-0">
            {monthlyWorkRows.length} month
            {monthlyWorkRows.length !== 1 ? 's' : ''}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-gray-50/60">
                <th className="px-5 py-3 text-[12.5px] font-semibold text-slate-600 whitespace-nowrap">
                  Month
                </th>
                <th className="px-4 py-3 text-center text-[12.5px] font-semibold text-slate-600 whitespace-nowrap">
                  Logged
                </th>
                <th className="px-4 py-3 text-center text-[12.5px] font-semibold text-slate-600 whitespace-nowrap">
                  Solved
                </th>
                <th className="px-4 py-3 text-center text-[12.5px] font-semibold text-slate-600 whitespace-nowrap">
                  Pending
                </th>
                <th className="px-4 py-3 text-center text-[12.5px] font-semibold text-slate-600 whitespace-nowrap">
                  Forwarded
                </th>
                <th className="px-4 py-3 text-[12.5px] font-semibold text-slate-600 whitespace-nowrap">
                  Work Summary / Batches
                </th>
                <th className="px-5 py-3 text-right text-[12.5px] font-semibold text-slate-600 whitespace-nowrap">
                  Completion
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {monthlyWorkRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-8 text-center text-xs text-gray-500"
                  >
                    No monthly work records yet.
                  </td>
                </tr>
              ) : (
                monthlyWorkRows.map((row) => {
                  const isSelected = selectedMonthKey === row.monthKey;
                  return (
                    <tr
                      key={row.monthKey}
                      onClick={() => {
                        setSelectedDateKey(null);
                        setSelectedMonthKey((prev) =>
                          prev === row.monthKey ? null : row.monthKey
                        );
                      }}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#FFF4EC]/80'
                          : 'bg-white hover:bg-gray-50/70'
                      }`}
                    >
                      <td className="px-5 py-3.5 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="text-[13.5px] font-semibold text-[#111827]">
                            {row.label}
                          </span>
                          {row.isCurrentMonth && (
                            <span className="rounded-full brand-gradient px-2 py-0.5 text-[10px] font-semibold text-white">
                              This Month
                            </span>
                          )}
                          {isSelected && (
                            <span className="rounded-full border border-[#FDBA8C] bg-[#FFF4EC] px-2 py-0.5 text-[10px] font-semibold text-[#C2410C]">
                              Viewing
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-middle text-center text-[14px] font-semibold text-[#111827] tabular-nums">
                        {row.logged}
                      </td>
                      <td className="px-4 py-3.5 align-middle text-center text-[14px] font-semibold text-emerald-700 tabular-nums">
                        {row.solved}
                      </td>
                      <td className="px-4 py-3.5 align-middle text-center text-[14px] font-semibold text-[#C2410C] tabular-nums">
                        {row.pending}
                      </td>
                      <td className="px-4 py-3.5 align-middle text-center text-[14px] font-semibold text-indigo-700 tabular-nums">
                        {row.forwarded}
                      </td>
                      <td className="px-4 py-3.5 align-middle min-w-[240px] max-w-[340px]">
                        <div
                          title={row.allBatchesTitle}
                          className="text-xs font-medium text-[#111827] truncate"
                        >
                          {row.batchPreview}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {row.uniqueStudents} student
                          {row.uniqueStudents !== 1 ? 's' : ''} &middot;{' '}
                          {row.solved} solved
                          {row.forwarded > 0
                            ? ` · ${row.forwarded} forwarded`
                            : ''}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 align-middle text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold tabular-nums ${
                              row.completionRate >= 80
                                ? 'bg-[#ECFDF3] text-[#15803D]'
                                : 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {row.completionRate}%
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#EA580C]">
                            <span>{isSelected ? 'Hide' : 'View'}</span>
                            {isSelected ? (
                              <ChevronDown className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" />
                            )}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Clicked Month Work Details Panel */}
      {selectedMonthMeta && (
        <section
          ref={monthDetailsRef}
          className="rounded-2xl border border-[#FDBA8C] bg-white overflow-hidden shadow-xs"
        >
          <div className="px-5 py-3.5 border-b border-[#E5E7EB] bg-[#FFF8F3]/60 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF4EC] text-[#FB7336]">
                <Filter className="w-3.5 h-3.5" />
              </span>
              <div>
                <h4 className="font-heading text-sm font-bold text-[#111827]">
                  Month Work Details — {selectedMonthMeta.label}
                </h4>
                <p className="text-[11.5px] text-gray-500">
                  {selectedMonthTickets.length} student doubt
                  {selectedMonthTickets.length !== 1 ? 's' : ''} across{' '}
                  {selectedMonthMeta.uniqueStudents} unique student
                  {selectedMonthMeta.uniqueStudents !== 1 ? 's' : ''} · Click
                  Manage to inspect or update
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedMonthKey(null)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white hover:bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1040px]">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-gray-50/50">
                  <th className="px-5 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    ID
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Student Name
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Mobile / Batch
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Student Problem
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Student Solution
                  </th>
                  <th className="px-4 py-3 text-center text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Status
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Forward
                  </th>
                  <th className="px-5 py-3 text-[12px] font-semibold text-slate-600 text-right whitespace-nowrap">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {selectedMonthTickets.map(renderDetailRow)}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
