import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Forward,
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  Phone,
  X,
  RotateCcw,
  Plus,
  CalendarDays,
} from 'lucide-react';
import BulkActionBar from '../components/BulkActionBar';
import {
  STATUS_PILL_STYLES,
  TIME_PERIOD_OPTIONS,
  buildMobileCountMap,
  getAvatarColors,
  getInitials,
  getTicketBatchLabel,
  getTicketForwardLabel,
  getTicketResponseLabel,
  getTicketSolutionText,
  getUniqueBatches,
  isSolvedStatus,
  matchesMobileQuery,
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

export default function MyTicketsView({
  tickets,
  currentUser,
  viewingMember = null,
  onExitMemberPortal,
  onOpenMemberProgress,
  activeTab,
  onChangeTab,
  globalSearch,
  onOpenCreateModal,
  onSelectTicket,
  onBulkMarkSolved,
  onBulkDelete,
  onOpenFullQueue,
}) {
  const subFilter = activeTab || 'all';
  const [timePeriod, setTimePeriod] = useState('DAY');
  const [selectedDateKey, setSelectedDateKey] = useState(null);
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [mobileFilter, setMobileFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const todayKeyIST = getISTDateKey(new Date());
  const effectiveUser = viewingMember || currentUser;
  const isMemberPortalPreview = Boolean(viewingMember);

  const myLoggedAll = useMemo(
    () => tickets.filter((t) => ticketBelongsToMember(t, effectiveUser)),
    [tickets, effectiveUser]
  );

  const mobileCountMap = useMemo(
    () => buildMobileCountMap(myLoggedAll),
    [myLoggedAll]
  );

  // Active time-scoped slice (Today by default, or clicked Day row, or selected Week/Month/All Time)
  const scopedTickets = useMemo(() => {
    if (selectedDateKey) {
      return myLoggedAll.filter(
        (t) =>
          getISTDateKey(t.createdAt || t.loggedAt || t.updatedAt) ===
          selectedDateKey
      );
    }
    return myLoggedAll.filter((t) => matchesTimePeriodIST(t, timePeriod));
  }, [myLoggedAll, selectedDateKey, timePeriod]);

  const counts = useMemo(() => {
    const all = scopedTickets.length;
    const solved = scopedTickets.filter((t) => isSolvedStatus(t.status)).length;
    const pending = scopedTickets.filter((t) => isPendingFollowUp(t)).length;
    const forwarded = scopedTickets.filter((t) => isForwardedTicket(t)).length;
    return { all, solved, pending, forwarded };
  }, [scopedTickets]);

  // Day-by-Day Work Log across all of this member's doubts (IST dates, newest first)
  const dailyWorkRows = useMemo(() => {
    const map = {};
    myLoggedAll.forEach((t) => {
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
      else if (isForwardedTicket(t)) map[key].forwarded += 1;
      else map[key].pending += 1;
    });
    return Object.values(map)
      .map((row) => ({
        ...row,
        completionRate:
          row.logged > 0 ? Math.round((row.solved / row.logged) * 100) : 0,
      }))
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [myLoggedAll, todayKeyIST]);

  const selectedDayMeta = useMemo(
    () => dailyWorkRows.find((r) => r.dateKey === selectedDateKey) || null,
    [dailyWorkRows, selectedDateKey]
  );

  const filterPills = [
    { id: 'all', label: `All Logged (${counts.all})` },
    { id: 'solved', label: `Solved (${counts.solved})` },
    { id: 'pending', label: `Pending (${counts.pending})` },
    { id: 'forwarded', label: `Forwarded (${counts.forwarded})` },
  ];

  const batchOptions = useMemo(
    () => getUniqueBatches(myLoggedAll),
    [myLoggedAll]
  );

  const visibleTickets = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return scopedTickets.filter((t) => {
      if (subFilter === 'solved' && !isSolvedStatus(t.status)) return false;
      if (subFilter === 'pending' && !isPendingFollowUp(t)) return false;
      if (subFilter === 'forwarded' && !isForwardedTicket(t)) return false;
      if (batchFilter !== 'ALL' && getTicketBatchLabel(t) !== batchFilter) {
        return false;
      }
      if (mobileFilter.trim() && !matchesMobileQuery(t.studentPhone, mobileFilter)) {
        return false;
      }
      if (q) {
        const hay = [
          t.ticketCode,
          t.studentName,
          t.studentPhone,
          t.batch,
          t.callResponse,
          t.forwardedTo,
          t.subject,
          t.description,
          t.solutionGiven,
          t.status,
        ]
          .join(' ')
          .toLowerCase();
        const digitMatch =
          q.replace(/\D/g, '').length >= 4 &&
          matchesMobileQuery(t.studentPhone, q);
        if (!hay.includes(q) && !digitMatch) return false;
      }
      return true;
    });
  }, [scopedTickets, subFilter, batchFilter, mobileFilter, globalSearch]);

  const hasFilters =
    subFilter !== 'all' ||
    Boolean(selectedDateKey) ||
    timePeriod !== 'DAY' ||
    batchFilter !== 'ALL' ||
    mobileFilter.trim() !== '';

  const clearFilters = () => {
    onChangeTab('all');
    setSelectedDateKey(null);
    setTimePeriod('DAY');
    setBatchFilter('ALL');
    setMobileFilter('');
    setSelectedIds([]);
  };

  const selectedTickets = useMemo(
    () => visibleTickets.filter((t) => selectedIds.includes(t._id)),
    [visibleTickets, selectedIds]
  );

  const allSelected =
    visibleTickets.length > 0 &&
    selectedTickets.length === visibleTickets.length;

  const toggleAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(visibleTickets.map((t) => t._id));
  };

  const toggleRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const activeScopeHeading = selectedDayMeta
    ? `${selectedDayMeta.label}${selectedDayMeta.isToday ? ' (Today)' : ''}`
    : timePeriod === 'DAY'
    ? "Today's Work"
    : timePeriod === 'WEEK'
    ? "This Week's Work"
    : timePeriod === 'MONTH'
    ? "This Month's Work"
    : timePeriod === 'YEAR'
    ? "This Year's Work"
    : 'All Time Work';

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
                Viewing Portal: {viewingMember.name} ·{' '}
                {viewingMember.department || 'Support Team'}
              </div>
              <div className="text-xs text-slate-600 truncate">
                {viewingMember.email} · Showing {counts.all} logged doubt
                {counts.all !== 1 ? 's' : ''} without signing out of your HOD session
              </div>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2 shrink-0">
            {onOpenMemberProgress && (
              <button
                type="button"
                onClick={onOpenMemberProgress}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#FDBA8C] bg-white hover:bg-[#FFF4EC] px-3.5 py-2 text-xs font-semibold text-[#C2410C] whitespace-nowrap transition-colors cursor-pointer"
              >
                <span>My Progress</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenCreateModal}
              className="brand-gradient brand-gradient-hover inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white shadow-xs whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Log Student Doubt</span>
            </button>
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

      {/* Top 3 Real KPI Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onChangeTab('solved')}
          className="text-left rounded-2xl border border-[#E5E7EB] bg-white p-5 hover:border-gray-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-600">
              Solved Doubts
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECFDF3] text-[#15803D]">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 mt-2.5">
            <span className="font-heading text-3xl font-bold text-[#111827] tabular-nums">
              {counts.solved}
            </span>
            <span className="rounded-full bg-[#ECFDF3] px-2.5 py-1 text-[11px] font-semibold text-[#15803D]">
              Solved
            </span>
          </div>
          <div className="text-[11.5px] text-gray-500 mt-2">
            Department: {effectiveUser?.department || 'Support Team'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('pending')}
          className="text-left rounded-2xl border border-[#E5E7EB] bg-white p-5 hover:border-gray-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-600">
              Pending / Follow-ups
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF4EC] text-[#C2410C]">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 mt-2.5">
            <span className="font-heading text-3xl font-bold text-[#111827] tabular-nums">
              {counts.pending}
            </span>
            <span className="rounded-full bg-[#FFF4EC] px-2.5 py-1 text-[11px] font-semibold text-[#C2410C]">
              Action Needed
            </span>
          </div>
          <div className="text-[11.5px] text-gray-500 mt-2">
            Not solved or awaiting follow-up
          </div>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('forwarded')}
          className="text-left rounded-2xl border border-[#E5E7EB] bg-white p-5 hover:border-gray-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-600">
              Forwarded Doubts
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5]">
              <Forward className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 mt-2.5">
            <span className="font-heading text-3xl font-bold text-[#111827] tabular-nums">
              {counts.forwarded}
            </span>
            <span className="rounded-full bg-[#EEF2FF] px-2.5 py-1 text-[11px] font-semibold text-[#3730A3]">
              Routed
            </span>
          </div>
          <div className="text-[11.5px] text-gray-500 mt-2">
            Forwarded to another department or executive
          </div>
        </button>
      </section>

      {/* Filter Tabs + Mobile & Batch Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center flex-wrap gap-2 shrink-0">
          {filterPills.map((pill) => {
            const active = subFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => {
                  onChangeTab(pill.id);
                  setSelectedIds([]);
                }}
                className={`rounded-full px-4 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer border ${
                  active
                    ? 'brand-gradient border-transparent text-white font-semibold shadow-xs'
                    : 'bg-white border-[#E5E7EB] text-gray-700 hover:bg-gray-50'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-40 shrink-0">
            <Phone className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="tel"
              value={mobileFilter}
              onChange={(e) => {
                setMobileFilter(e.target.value);
                setSelectedIds([]);
              }}
              placeholder="Filter by mobile..."
              aria-label="Filter by student mobile number"
              className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-6 py-1.5 text-xs text-gray-800 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15 tabular-nums"
            />
            {mobileFilter && (
              <button
                type="button"
                onClick={() => setMobileFilter('')}
                aria-label="Clear mobile filter"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="relative shrink-0">
            <select
              value={selectedDateKey ? 'DAY' : timePeriod}
              onChange={(e) => {
                setSelectedDateKey(null);
                setTimePeriod(e.target.value);
                setSelectedIds([]);
              }}
              aria-label="Filter by Time Period"
              className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3 pr-7 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 focus:border-[#FB7336] focus:outline-none cursor-pointer whitespace-nowrap"
            >
              {TIME_PERIOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.value === 'DAY' ? 'Time: Today' : opt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="relative shrink-0">
            <select
              value={batchFilter}
              onChange={(e) => {
                setBatchFilter(e.target.value);
                setSelectedIds([]);
              }}
              aria-label="Filter by Batch"
              className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3 pr-7 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 focus:border-[#FB7336] focus:outline-none cursor-pointer whitespace-nowrap"
            >
              <option value="ALL">Batch: All Batches</option>
              {batchOptions.map((batch) => (
                <option key={batch} value={batch}>
                  Batch: {batch}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 rounded-xl border border-[#FDBA8C] bg-[#FFF4EC] hover:bg-[#FEE8D6] px-3 py-1.5 text-xs font-semibold text-[#C2410C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Full-Width Student Doubts Table */}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#E5E7EB]">
          <div>
            <div className="flex items-center flex-wrap gap-2">
              <h2 className="font-heading text-[15px] font-bold text-[#111827]">
                {isMemberPortalPreview
                  ? `${viewingMember.name} — ${activeScopeHeading}`
                  : activeScopeHeading}
              </h2>
              {selectedDayMeta && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDateKey(null);
                    setTimePeriod('DAY');
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[#FDBA8C] bg-[#FFF4EC] hover:bg-[#FEE8D6] px-2.5 py-0.5 text-[11px] font-semibold text-[#C2410C] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  <span>Back to Today</span>
                </button>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Student name, mobile, batch, response, problem, solution, status, and forward details
            </p>
          </div>
          <span className="rounded-full bg-gray-100 border border-[#E5E7EB] px-3 py-1 text-[11px] font-semibold text-gray-700 shrink-0">
            {visibleTickets.length} record{visibleTickets.length !== 1 ? 's' : ''}
          </span>
        </div>

        {/* Contextual Bulk Action Bar (shown only when rows are selected) */}
        {selectedTickets.length > 0 && (
          <div className="px-5 py-3 border-b border-[#E5E7EB] bg-white">
            <BulkActionBar
              selectedTickets={selectedTickets}
              onMarkSolved={onBulkMarkSolved}
              onDeleteSelected={onBulkDelete}
              onClearSelection={() => setSelectedIds([])}
            />
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1180px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-gray-50/60">
                <th className="w-10 px-3.5 py-3.5 text-center">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="Select all student doubts"
                    className="h-4 w-4 rounded border-gray-300 accent-[#FB7336] cursor-pointer"
                  />
                </th>
                <th className="px-3.5 py-3.5 text-left text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                  ID
                </th>
                <th className="px-3.5 py-3.5 text-left text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                  Student Name
                </th>
                <th className="px-3.5 py-3.5 text-left text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                  Mobile / Batch
                </th>
                <th className="px-3.5 py-3.5 text-center text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                  Response
                </th>
                <th className="px-3.5 py-3.5 text-left text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                  Student Problem
                </th>
                <th className="px-3.5 py-3.5 text-left text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                  Student Solution
                </th>
                <th className="px-3.5 py-3.5 text-center text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                  Status
                </th>
                <th className="px-3.5 py-3.5 text-left text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                  Forward
                </th>
                <th className="px-3.5 py-3.5 text-right text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {visibleTickets.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-6 py-12 text-center text-[14px] text-gray-500"
                  >
                    No student doubts logged in this tab yet. Click{' '}
                    <button
                      type="button"
                      onClick={onOpenCreateModal}
                      className="font-semibold text-[#EA580C] hover:underline cursor-pointer"
                    >
                      + Log Student Doubt
                    </button>{' '}
                    in the top bar to add a new entry.
                  </td>
                </tr>
              ) : (
                visibleTickets.map((ticket) => {
                  const st =
                    STATUS_PILL_STYLES[ticket.status] ||
                    STATUS_PILL_STYLES.Open;
                  const batchLabel = getTicketBatchLabel(ticket);
                  const responseLabel = getTicketResponseLabel(ticket);
                  const forwardLabel = getTicketForwardLabel(ticket);
                  const problemText = ticket.description || ticket.subject || '';
                  const solutionText = getTicketSolutionText(ticket);
                  const displayStatus =
                    ticket.status === 'Resolved' ? 'Solved' : ticket.status;
                  const repeatCount =
                    mobileCountMap.get(normalizeMobileKey(ticket.studentPhone)) ||
                    0;

                  const checked = selectedIds.includes(ticket._id);

                  return (
                    <tr
                      key={ticket._id}
                      className={`transition-colors ${
                        checked
                          ? 'bg-[#FFF5EE]/40'
                          : 'bg-white hover:bg-gray-50/70'
                      }`}
                    >
                      <td className="px-3.5 py-3.5 align-middle text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRow(ticket._id)}
                          aria-label={`Select ${ticket.ticketCode}`}
                          className="h-4 w-4 rounded border-gray-300 accent-[#FB7336] cursor-pointer"
                        />
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-left whitespace-nowrap text-[15px] font-semibold text-[#FB7336]">
                        {ticket.ticketCode}
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-left whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-[15px] font-semibold text-[#111827] leading-snug">
                            {ticket.studentName}
                          </span>
                          {repeatCount > 1 && (
                            <span
                              title={`${repeatCount} logged doubts for this student`}
                              className="inline-flex items-center rounded-full border border-[#FDBA8C]/80 bg-[#FFF4EC] px-2 py-0.5 text-[10.5px] font-semibold text-[#C2410C] leading-tight"
                            >
                              Repeat ({repeatCount})
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-left whitespace-nowrap">
                        <div className="text-[14px] font-medium text-slate-800 tabular-nums leading-snug">
                          {ticket.studentPhone || ticket.studentEmail || '—'}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 leading-snug">
                          {batchLabel}
                        </div>
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-center whitespace-nowrap">
                        <span className="inline-flex rounded-full border border-[#E5E7EB] bg-gray-50 px-3 py-1 text-[13px] font-medium text-slate-700">
                          {responseLabel}
                        </span>
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-left min-w-[250px] max-w-[330px]">
                        <p
                          title={problemText}
                          className="text-[14px] text-[#111827] leading-snug line-clamp-2"
                        >
                          {problemText}
                        </p>
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-left min-w-[250px] max-w-[330px]">
                        {solutionText ? (
                          <p
                            title={solutionText}
                            className="text-[14px] text-slate-700 leading-snug line-clamp-2"
                          >
                            {solutionText}
                          </p>
                        ) : (
                          <span className="text-[14px] text-gray-400 italic">
                            Not logged yet
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-semibold ${st.bg} ${st.text} ${st.border}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${st.dot}`}
                          />
                          {displayStatus}
                        </span>
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-left whitespace-nowrap text-[14px]">
                        {forwardLabel !== 'None' ? (
                          <span className="inline-flex items-center rounded-full border border-[#FDBA8C]/80 bg-[#FFF4EC] px-2.5 py-0.5 text-[12.5px] font-semibold text-[#C2410C]">
                            → {forwardLabel}
                          </span>
                        ) : (
                          <span className="text-slate-600">
                            None (Handled by Me)
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectTicket(ticket._id)}
                          className="rounded-lg bg-[#111827] hover:bg-[#1F2937] px-4 py-1.5 text-[13px] font-semibold text-white transition-colors cursor-pointer"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-t border-[#E5E7EB] bg-white">
          <span className="text-xs text-gray-500">
            Showing {visibleTickets.length} student doubt
            {visibleTickets.length !== 1 ? 's' : ''}
          </span>
          <button
            type="button"
            onClick={onOpenFullQueue}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] cursor-pointer"
          >
            <span>View All My Doubts</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Daily Work Log (Day-by-Day Summary — Click any day to inspect) */}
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
                Track how many student doubts you completed each day · Click any day to view its full list above
              </p>
            </div>
          </div>

          <span className="rounded-full border border-[#E5E7EB] bg-gray-50 px-3 py-1 text-[11px] font-semibold text-gray-700 tabular-nums shrink-0">
            {dailyWorkRows.length} active day{dailyWorkRows.length !== 1 ? 's' : ''}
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
                    No daily work history yet. Log your first student doubt to start your daily record.
                  </td>
                </tr>
              ) : (
                dailyWorkRows.map((row) => {
                  const isSelected = selectedDateKey === row.dateKey;
                  return (
                    <tr
                      key={row.dateKey}
                      onClick={() =>
                        setSelectedDateKey((prev) =>
                          prev === row.dateKey ? null : row.dateKey
                        )
                      }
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
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold tabular-nums ${
                            row.completionRate >= 80
                              ? 'bg-[#ECFDF3] text-[#15803D]'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {row.completionRate}%
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
