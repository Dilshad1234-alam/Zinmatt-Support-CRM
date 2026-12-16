import { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Forward,
  CalendarDays,
  ArrowLeft,
  X,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import {
  STATUS_PILL_STYLES,
  buildMobileCountMap,
  getAvatarColors,
  getInitials,
  getTicketBatchLabel,
  getTicketForwardLabel,
  getTicketSolutionText,
  isSolvedStatus,
  matchesTimePeriodIST,
  normalizeMobileKey,
  ticketBelongsToMember,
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
  const [historyMode, setHistoryMode] = useState('daily');
  const [selectedKey, setSelectedKey] = useState(null);

  const effectiveUser = viewingMember || currentUser;
  const isMemberPortalPreview = Boolean(viewingMember);
  const todayKeyIST = getISTDateKey(new Date());
  const currentMonthKeyIST = getISTMonthKey(new Date());

  const memberTickets = useMemo(
    () => tickets.filter((t) => ticketBelongsToMember(t, effectiveUser)),
    [tickets, effectiveUser]
  );

  const mobileCountMap = useMemo(
    () => buildMobileCountMap(memberTickets),
    [memberTickets]
  );

  const metrics = useMemo(() => {
    const total = memberTickets.length;
    const solved = memberTickets.filter((t) => isSolvedStatus(t.status)).length;
    const pending = memberTickets.filter((t) => isPendingFollowUp(t)).length;
    const forwarded = memberTickets.filter((t) => isForwardedTicket(t)).length;

    const todayList = memberTickets.filter((t) =>
      matchesTimePeriodIST(t, 'DAY')
    );
    const todayTotal = todayList.length;
    const todaySolved = todayList.filter((t) =>
      isSolvedStatus(t.status)
    ).length;

    const monthList = memberTickets.filter((t) =>
      matchesTimePeriodIST(t, 'MONTH')
    );
    const monthSolved = monthList.filter((t) =>
      isSolvedStatus(t.status)
    ).length;

    const solveRate = total > 0 ? Math.round((solved / total) * 100) : 0;
    const yesCount = memberTickets.filter(
      (t) => String(t.callResponse || 'Yes').trim().toLowerCase() === 'yes'
    ).length;
    const yesRate = total > 0 ? Math.round((yesCount / total) * 100) : 0;

    return {
      todayTotal,
      todaySolved,
      monthSolved,
      solveRate,
      yesRate,
      pending,
      forwarded,
    };
  }, [memberTickets]);

  const dailyRows = useMemo(() => {
    const map = {};
    memberTickets.forEach((t) => {
      const rawDate = t.createdAt || t.loggedAt || t.updatedAt;
      const key = getISTDateKey(rawDate);
      if (!key) return;
      if (!map[key]) {
        map[key] = {
          key,
          label: formatISTDateHeading(rawDate),
          badge: key === todayKeyIST ? 'Today' : '',
          total: 0,
          solved: 0,
          pending: 0,
          forwarded: 0,
        };
      }
      map[key].total += 1;
      if (isSolvedStatus(t.status)) map[key].solved += 1;
      else if (isPendingFollowUp(t)) map[key].pending += 1;
      if (isForwardedTicket(t)) map[key].forwarded += 1;
    });
    return Object.values(map)
      .map((row) => ({
        ...row,
        completionRate:
          row.total > 0 ? Math.round((row.solved / row.total) * 100) : 0,
      }))
      .sort((a, b) => b.key.localeCompare(a.key));
  }, [memberTickets, todayKeyIST]);

  const monthlyRows = useMemo(() => {
    const map = {};
    memberTickets.forEach((t) => {
      const rawDate = t.createdAt || t.loggedAt || t.updatedAt;
      const key = getISTMonthKey(rawDate);
      if (!key) return;
      if (!map[key]) {
        map[key] = {
          key,
          label: formatISTMonthHeading(rawDate),
          badge: key === currentMonthKeyIST ? 'This Month' : '',
          total: 0,
          solved: 0,
          pending: 0,
          forwarded: 0,
        };
      }
      map[key].total += 1;
      if (isSolvedStatus(t.status)) map[key].solved += 1;
      else if (isPendingFollowUp(t)) map[key].pending += 1;
      if (isForwardedTicket(t)) map[key].forwarded += 1;
    });
    return Object.values(map)
      .map((row) => ({
        ...row,
        completionRate:
          row.total > 0 ? Math.round((row.solved / row.total) * 100) : 0,
      }))
      .sort((a, b) => b.key.localeCompare(a.key));
  }, [memberTickets, currentMonthKeyIST]);

  const activeRows = historyMode === 'monthly' ? monthlyRows : dailyRows;

  const selectedRowMeta = useMemo(
    () => activeRows.find((r) => r.key === selectedKey) || null,
    [activeRows, selectedKey]
  );

  const selectedTickets = useMemo(() => {
    if (!selectedKey) return [];
    return memberTickets.filter((t) => {
      const rawDate = t.createdAt || t.loggedAt || t.updatedAt;
      return historyMode === 'monthly'
        ? getISTMonthKey(rawDate) === selectedKey
        : getISTDateKey(rawDate) === selectedKey;
    });
  }, [memberTickets, historyMode, selectedKey]);

  const handleModeSwitch = (mode) => {
    setHistoryMode(mode);
    setSelectedKey(null);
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
              <div className="text-sm font-semibold text-[#111827] truncate">
                Viewing Progress: {viewingMember.name} &middot;{' '}
                {viewingMember.department || 'Support Team'}
              </div>
              <div className="text-xs text-gray-600 truncate">
                Personal progress &amp; work history for {viewingMember.name}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onOpenTodaysWork && (
              <button
                type="button"
                onClick={onOpenTodaysWork}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#FDBA8C] bg-white hover:bg-[#FFF4EC] px-3.5 py-2 text-xs font-semibold text-[#C2410C] transition-colors cursor-pointer"
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>Today&apos;s Work</span>
              </button>
            )}
            {onExitMemberPortal && (
              <button
                type="button"
                onClick={onExitMemberPortal}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-gray-50 px-3.5 py-2 text-xs font-semibold text-[#111827] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Team</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* 4 Clean Single-Metric KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* 1. Solved Today */}
        <div className="rounded-2xl border border-[#FDBA8C]/80 bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-gray-600">
              Solved Today
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl brand-gradient text-white shrink-0">
              <CalendarCheck2 className="w-4 h-4" />
            </span>
          </div>
          <div className="font-heading text-3xl font-bold text-[#111827] tabular-nums mt-2">
            {metrics.todaySolved}
          </div>
          <div className="text-[11.5px] text-gray-500 mt-1.5 tabular-nums">
            {metrics.todayTotal} total today
          </div>
        </div>

        {/* 2. Solved This Month */}
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-gray-600">
              Solved This Month
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECFDF3] text-[#15803D] shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="font-heading text-3xl font-bold text-emerald-700 tabular-nums mt-2">
            {metrics.monthSolved}
          </div>
          <div className="text-[11.5px] text-gray-500 mt-1.5 tabular-nums">
            {metrics.solveRate}% solved &middot; {metrics.yesRate}% Yes
          </div>
        </div>

        {/* 3. Pending */}
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-gray-600">Pending</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF3EB] text-[#B45309] shrink-0">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="font-heading text-3xl font-bold text-[#C2410C] tabular-nums mt-2">
            {metrics.pending}
          </div>
          <div className="text-[11.5px] text-gray-500 mt-1.5">
            {metrics.pending === 0 ? 'All clear' : 'Awaiting follow-up'}
          </div>
        </div>

        {/* 4. Forwarded */}
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-gray-600">Forwarded</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5] shrink-0">
              <Forward className="w-4 h-4" />
            </span>
          </div>
          <div className="font-heading text-3xl font-bold text-indigo-700 tabular-nums mt-2">
            {metrics.forwarded}
          </div>
          <div className="text-[11.5px] text-gray-500 mt-1.5">
            {metrics.forwarded === 0 ? 'None routed' : 'Routed to another team'}
          </div>
        </div>
      </section>

      {/* Single Clean Work History Card with Daily | Monthly Pill Toggle */}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF4EC] text-[#FB7336] shrink-0">
              <CalendarDays className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-heading text-[15px] font-bold text-[#111827]">
                Work History
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Click any {historyMode === 'monthly' ? 'month' : 'day'} row to inspect matching student doubts
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-1 whitespace-nowrap">
            <button
              type="button"
              onClick={() => handleModeSwitch('daily')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                historyMode === 'daily'
                  ? 'brand-gradient text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-white/70'
              }`}
            >
              Daily
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('monthly')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                historyMode === 'monthly'
                  ? 'brand-gradient text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-white/70'
              }`}
            >
              Monthly
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-gray-50/50">
                <th className="px-5 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                  {historyMode === 'monthly' ? 'Month' : 'Date'}
                </th>
                <th className="px-4 py-3 text-center text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                  Total
                </th>
                <th className="px-4 py-3 text-center text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                  Solved
                </th>
                <th className="px-4 py-3 text-center text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                  Pending
                </th>
                <th className="px-4 py-3 text-center text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                  Forwarded
                </th>
                <th className="px-5 py-3 text-right text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {activeRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-10 text-center text-xs text-gray-500"
                  >
                    No work history recorded yet.
                  </td>
                </tr>
              ) : (
                activeRows.map((row) => {
                  const isSelected = selectedKey === row.key;
                  return (
                    <tr
                      key={row.key}
                      onClick={() =>
                        setSelectedKey((prev) =>
                          prev === row.key ? null : row.key
                        )
                      }
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#FFF4EC]/75'
                          : 'bg-white hover:bg-gray-50/70'
                      }`}
                    >
                      <td className="px-5 py-3.5 text-xs font-semibold text-[#111827] whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span>{row.label}</span>
                          {row.badge && (
                            <span className="rounded-full brand-gradient px-2 py-0.5 text-[10px] font-semibold text-white">
                              {row.badge}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center text-xs font-bold text-[#111827] tabular-nums">
                        {row.total}
                      </td>
                      <td className="px-4 py-3.5 text-center text-xs font-bold text-emerald-700 tabular-nums">
                        {row.solved}
                      </td>
                      <td className="px-4 py-3.5 text-center text-xs font-bold text-[#C2410C] tabular-nums">
                        {row.pending}
                      </td>
                      <td className="px-4 py-3.5 text-center text-xs font-bold text-indigo-700 tabular-nums">
                        {row.forwarded}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                              row.completionRate >= 80
                                ? 'bg-[#ECFDF3] text-[#15803D]'
                                : 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {row.completionRate}%
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#C2410C]">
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

        {/* Inline Expanded Student Doubts for Clicked Day / Month */}
        {selectedRowMeta && (
          <div className="border-t border-[#FDBA8C] bg-[#FFF8F3]/40">
            <div className="px-5 py-3 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2 bg-[#FFF8F3]/70">
              <div className="text-xs font-semibold text-[#111827]">
                {selectedRowMeta.label} &middot; {selectedTickets.length}{' '}
                student doubt{selectedTickets.length !== 1 ? 's' : ''}
              </div>
              <button
                type="button"
                onClick={() => setSelectedKey(null)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white hover:bg-gray-50 px-2.5 py-1 text-xs font-semibold text-gray-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </button>
            </div>

            <div className="overflow-x-auto bg-white">
              <table className="w-full text-left border-collapse min-w-[960px]">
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
                    <th className="px-5 py-3 text-right text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {selectedTickets.map((ticket) => {
                    const st =
                      STATUS_PILL_STYLES[ticket.status] ||
                      STATUS_PILL_STYLES.Pending;
                    const displayStatus =
                      ticket.status === 'Resolved' ? 'Solved' : ticket.status;
                    const problemText =
                      ticket.description || ticket.subject || '';
                    const solutionText = getTicketSolutionText(ticket);
                    const repeatCount =
                      mobileCountMap.get(
                        normalizeMobileKey(ticket.studentPhone)
                      ) || 0;

                    return (
                      <tr
                        key={ticket._id}
                        className="hover:bg-gray-50/70 transition-colors"
                      >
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
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${st.dot}`}
                            />
                            {displayStatus}
                          </span>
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
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
