import { useMemo, useState } from 'react';
import {
  Database,
  Search,
  Phone,
  X,
  ChevronDown,
  RotateCcw,
  Users,
  MessageSquare,
  CheckCircle2,
  Clock,
  CalendarCheck2,
  ArrowLeft,
} from 'lucide-react';
import BulkActionBar from '../components/BulkActionBar';
import {
  STATUSES,
  STATUS_PILL_STYLES,
  TICKET_SOURCE_OPTIONS,
  TIME_PERIOD_OPTIONS,
  buildMobileCountMap,
  countUniqueStudents,
  getAvatarColors,
  getInitials,
  getTicketBatchLabel,
  getTicketForwardLabel,
  getTicketResponseLabel,
  getTicketSolutionText,
  getTicketSourceRole,
  getUniqueBatches,
  isSolvedStatus,
  isSolvedTodayIST,
  matchesMobileQuery,
  matchesTicketSource,
  matchesTimePeriodIST,
  normalizeMobileKey,
  ticketBelongsToMember,
} from '../data/constants';

const QUICK_PERIOD_PILLS = [
  { value: 'ALL', label: 'All Time' },
  { value: 'DAY', label: 'Today' },
  { value: 'WEEK', label: 'Week' },
  { value: 'MONTH', label: 'Month' },
];

const FILTER_STATUS_OPTIONS = [
  'Solved',
  'Pending',
  'In Progress',
  'Not solved',
  'Other Department',
];

const PAGE_SIZE = 7;

export default function AllTicketsView({
  tickets,
  teamMembers = [],
  currentUser,
  viewingMember = null,
  onExitMemberPortal,
  activeFilterTab = 'all',
  onChangeFilterTab,
  globalSearch,
  executiveFilter,
  onExecutiveFilterChange,
  onOpenTicketDatabase,
  onReassignTicket,
  onChangeStatus,
  onClaimTicket,
  onManageTicket,
  onBulkMarkSolved,
  onBulkDelete,
}) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [timePeriod, setTimePeriod] = useState('ALL');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [mobileFilter, setMobileFilter] = useState('');
  const [localSearch, setLocalSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [page, setPage] = useState(1);

  const isAdmin = currentUser?.role === 'ADMIN';
  const isMemberScoped = !isAdmin || Boolean(viewingMember);
  const scopedMember = viewingMember || (!isAdmin ? currentUser : null);
  const showAdminOrgControls = isAdmin && !viewingMember;

  const scopedBaseTickets = useMemo(() => {
    if (!isMemberScoped || !scopedMember) return tickets;
    return tickets.filter((t) => ticketBelongsToMember(t, scopedMember));
  }, [tickets, isMemberScoped, scopedMember]);

  const mobileCountMap = useMemo(
    () => buildMobileCountMap(scopedBaseTickets),
    [scopedBaseTickets]
  );
  const batchOptions = useMemo(
    () => getUniqueBatches(scopedBaseTickets),
    [scopedBaseTickets]
  );

  const executiveTeam = useMemo(
    () =>
      teamMembers.filter(
        (m) =>
          m.isActive !== false &&
          String(m.role || '').toUpperCase() !== 'ADMIN'
      ),
    [teamMembers]
  );

  const filteredTickets = useMemo(() => {
    const q = `${globalSearch} ${localSearch}`.trim().toLowerCase();
    return scopedBaseTickets.filter((t) => {
      const assigneeId = String(t.assignedTo?._id || t.assignedTo?.id || '');
      const isForwarded =
        getTicketForwardLabel(t) !== 'None' ||
        t.status === 'Other Department';

      // Sidebar tab filter (all | solved | pending | forwarded)
      if (activeFilterTab === 'solved' && !isSolvedStatus(t.status)) {
        return false;
      }
      if (
        activeFilterTab === 'pending' &&
        (isSolvedStatus(t.status) || isForwarded)
      ) {
        return false;
      }
      if (activeFilterTab === 'forwarded' && !isForwarded) {
        return false;
      }

      if (showAdminOrgControls && executiveFilter !== 'ALL') {
        if (executiveFilter === 'UNASSIGNED' && assigneeId) return false;
        if (executiveFilter !== 'UNASSIGNED' && assigneeId !== executiveFilter) {
          return false;
        }
      }
      if (statusFilter !== 'ALL') {
        if (isSolvedStatus(statusFilter)) {
          if (!isSolvedStatus(t.status)) return false;
        } else if (statusFilter === 'Pending') {
          if (t.status !== 'Pending' && t.status !== 'Not solved') return false;
        } else if (t.status !== statusFilter) {
          return false;
        }
      }
      if (batchFilter !== 'ALL' && getTicketBatchLabel(t) !== batchFilter) {
        return false;
      }
      if (showAdminOrgControls && !matchesTicketSource(t, sourceFilter)) {
        return false;
      }
      if (!matchesTimePeriodIST(t, timePeriod)) {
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
          t.studentEmail,
          t.course,
          t.batch,
          t.courseBatch,
          t.callResponse,
          t.forwardedTo,
          t.department,
          t.subject,
          t.description,
          t.solutionGiven,
          t.status,
          t.assignedTo?.name || 'unassigned',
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
  }, [
    scopedBaseTickets,
    showAdminOrgControls,
    activeFilterTab,
    executiveFilter,
    statusFilter,
    sourceFilter,
    timePeriod,
    batchFilter,
    mobileFilter,
    globalSearch,
    localSearch,
  ]);

  const periodSummary = useMemo(() => {
    const sourceFiltered = showAdminOrgControls
      ? scopedBaseTickets.filter((t) => matchesTicketSource(t, sourceFilter))
      : scopedBaseTickets;
    const inPeriod = sourceFiltered.filter((t) =>
      matchesTimePeriodIST(t, timePeriod)
    );
    const uniqueStudents = countUniqueStudents(inPeriod);
    const totalDoubts = inPeriod.length;
    const solvedCount = inPeriod.filter((t) => isSolvedStatus(t.status)).length;
    const pendingCount = Math.max(0, totalDoubts - solvedCount);
    const solvedPct =
      totalDoubts > 0 ? Math.round((solvedCount / totalDoubts) * 100) : 0;

    const solvedTodayTickets = sourceFiltered.filter((t) =>
      isSolvedTodayIST(t)
    );
    const todaySolvedDoubtsCount = solvedTodayTickets.length;
    const todaySolvedStudentsCount = countUniqueStudents(solvedTodayTickets);

    return {
      uniqueStudents,
      totalDoubts,
      solvedCount,
      pendingCount,
      solvedPct,
      todaySolvedDoubtsCount,
      todaySolvedStudentsCount,
    };
  }, [scopedBaseTickets, showAdminOrgControls, sourceFilter, timePeriod]);

  const totalPages = Math.max(1, Math.ceil(filteredTickets.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = filteredTickets.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const selectedTickets = useMemo(
    () => filteredTickets.filter((t) => selectedIds.includes(t._id)),
    [filteredTickets, selectedIds]
  );

  const allSelected =
    paginatedRows.length > 0 &&
    paginatedRows.every((t) => selectedIds.includes(t._id));

  const toggleAll = () => {
    if (allSelected) {
      const pageIds = new Set(paginatedRows.map((t) => t._id));
      setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      setSelectedIds((prev) => [
        ...new Set([...prev, ...paginatedRows.map((t) => t._id)]),
      ]);
    }
  };

  const toggleRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const hasFilters =
    activeFilterTab !== 'all' ||
    (showAdminOrgControls && executiveFilter !== 'ALL') ||
    statusFilter !== 'ALL' ||
    (showAdminOrgControls && sourceFilter !== 'ALL') ||
    timePeriod !== 'ALL' ||
    batchFilter !== 'ALL' ||
    mobileFilter.trim() !== '' ||
    localSearch.trim() !== '';

  const previewAvatar = viewingMember
    ? getAvatarColors(viewingMember.email || viewingMember.name)
    : null;

  const resetAll = () => {
    if (onChangeFilterTab) onChangeFilterTab('all');
    if (showAdminOrgControls) onExecutiveFilterChange('ALL');
    setStatusFilter('ALL');
    setSourceFilter('ALL');
    setTimePeriod('ALL');
    setBatchFilter('ALL');
    setMobileFilter('');
    setLocalSearch('');
    setSelectedIds([]);
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {viewingMember && (
        <div className="rounded-2xl border border-[#FDBA8C] bg-[#FFF8F3] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              style={{
                backgroundColor: previewAvatar?.bg,
                color: previewAvatar?.text,
              }}
              className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
            >
              {getInitials(viewingMember.name)}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#111827] truncate">
                Viewing Portal: {viewingMember.name} &middot;{' '}
                {viewingMember.department || 'Support Team'}
              </div>
              <div className="text-xs text-gray-600 truncate">
                Showing only {viewingMember.name}&apos;s own student doubts
              </div>
            </div>
          </div>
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
      )}

      {/* Top Strip: Count Pill + Period Toggle (All Time / Today / Week / Month) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-[#E5E7EB] bg-gray-50 px-3 py-1 text-xs font-semibold text-gray-700 tabular-nums">
            {periodSummary.totalDoubts} student doubt
            {periodSummary.totalDoubts !== 1 ? 's' : ''}
          </span>
          <span className="text-xs text-gray-500">
            across {periodSummary.uniqueStudents} unique student
            {periodSummary.uniqueStudents !== 1 ? 's' : ''}
          </span>
        </div>

        <div className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-1 whitespace-nowrap">
          {QUICK_PERIOD_PILLS.map((pill) => {
            const active = timePeriod === pill.value;
            return (
              <button
                key={pill.value}
                type="button"
                onClick={() => {
                  setTimePeriod(pill.value);
                  setSelectedIds([]);
                  setPage(1);
                }}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'brand-gradient text-white font-semibold shadow-xs'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-white/70'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 5-Card Summary Strip: Total Students, Total Student Doubts, Solved, Pending, Solved Today */}
      <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3.5">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-gray-600 truncate">
              Total Students
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF4EC] text-[#FB7336] shrink-0">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="font-heading text-2xl font-bold text-[#111827] tabular-nums mt-2">
            {periodSummary.uniqueStudents.toLocaleString()}
          </div>
          <div className="text-[11.5px] text-gray-500 mt-1">
            Unique students logged
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-gray-600 truncate">
              Total Student Doubts
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF4EC] text-[#EA580C] shrink-0">
              <MessageSquare className="w-4 h-4" />
            </span>
          </div>
          <div className="font-heading text-2xl font-bold text-[#111827] tabular-nums mt-2">
            {periodSummary.totalDoubts.toLocaleString()}
          </div>
          <div className="text-[11.5px] text-gray-500 mt-1">
            {periodSummary.totalDoubts} doubt
            {periodSummary.totalDoubts !== 1 ? 's' : ''} across{' '}
            {periodSummary.uniqueStudents} student
            {periodSummary.uniqueStudents !== 1 ? 's' : ''}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-gray-600 truncate">
              Solved
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECFDF3] text-[#15803D] shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="font-heading text-2xl font-bold text-emerald-700 tabular-nums mt-2">
            {periodSummary.solvedCount.toLocaleString()}
          </div>
          <div className="text-[11.5px] text-emerald-600 font-medium mt-1">
            {periodSummary.solvedPct}% solved rate
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-gray-600 truncate">
              Pending
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF3EB] text-[#B45309] shrink-0">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="font-heading text-2xl font-bold text-[#C2410C] tabular-nums mt-2">
            {periodSummary.pendingCount.toLocaleString()}
          </div>
          <div className="text-[11.5px] text-gray-500 mt-1">
            Awaiting follow-up
          </div>
        </div>

        <div className="rounded-2xl border border-[#FDBA8C]/80 bg-white p-4 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-gray-600 truncate">
              Solved Today
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl brand-gradient text-white shrink-0">
              <CalendarCheck2 className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 mt-2">
            <span className="font-heading text-2xl font-bold text-[#111827] tabular-nums">
              {periodSummary.todaySolvedStudentsCount.toLocaleString()}
            </span>
            <span className="text-xs font-semibold text-[#C2410C]">
              student{periodSummary.todaySolvedStudentsCount !== 1 ? 's' : ''}
            </span>
          </div>
          <div className="text-[11.5px] text-gray-500 mt-1">
            {periodSummary.todaySolvedDoubtsCount} doubt
            {periodSummary.todaySolvedDoubtsCount !== 1 ? 's' : ''} solved today
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
        {/* Clean, Uncluttered Single-Row Toolbar */}
        <div className="p-4 sm:p-5 border-b border-[#E5E7EB]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenTicketDatabase}
                className="brand-gradient brand-gradient-hover inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-white shadow-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                <Database className="w-3.5 h-3.5" />
                <span>Doubt Database</span>
              </button>

              <div className="relative w-40 shrink-0">
                <Phone className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="tel"
                  value={mobileFilter}
                  onChange={(e) => {
                    setMobileFilter(e.target.value);
                    setSelectedIds([]);
                    setPage(1);
                  }}
                  placeholder="Filter by mobile..."
                  aria-label="Filter by student mobile number"
                  className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-6 py-2 text-xs text-gray-800 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15 tabular-nums"
                />
                {mobileFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileFilter('');
                      setPage(1);
                    }}
                    aria-label="Clear mobile filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-gray-400 hover:text-gray-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {showAdminOrgControls && (
                <div className="relative shrink-0">
                  <select
                    value={sourceFilter}
                    onChange={(e) => {
                      setSourceFilter(e.target.value);
                      setSelectedIds([]);
                      setPage(1);
                    }}
                    aria-label="Filter by Source (Team vs HOD)"
                    className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3 pr-7 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 focus:border-[#FB7336] focus:outline-none cursor-pointer whitespace-nowrap"
                  >
                    {TICKET_SOURCE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              )}

              <div className="relative shrink-0">
                <select
                  value={timePeriod}
                  onChange={(e) => {
                    setTimePeriod(e.target.value);
                    setSelectedIds([]);
                    setPage(1);
                  }}
                  aria-label="Filter by Time Period"
                  className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3 pr-7 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 focus:border-[#FB7336] focus:outline-none cursor-pointer whitespace-nowrap"
                >
                  {TIME_PERIOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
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
                    setPage(1);
                  }}
                  aria-label="Filter by Batch"
                  className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3 pr-7 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 focus:border-[#FB7336] focus:outline-none cursor-pointer whitespace-nowrap"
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

              {showAdminOrgControls && (
                <div className="relative shrink-0">
                  <select
                    value={executiveFilter}
                    onChange={(e) => {
                      onExecutiveFilterChange(e.target.value);
                      setSelectedIds([]);
                      setPage(1);
                    }}
                    aria-label="Filter by Executive"
                    className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3 pr-7 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 focus:border-[#FB7336] focus:outline-none cursor-pointer whitespace-nowrap"
                  >
                    <option value="ALL">Executive: All</option>
                    <option value="UNASSIGNED">Executive: Unassigned</option>
                    {executiveTeam.map((exec) => (
                      <option key={exec._id} value={exec._id}>
                        Executive: {exec.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              )}

              <div className="relative shrink-0">
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setSelectedIds([]);
                    setPage(1);
                  }}
                  aria-label="Filter by Status"
                  className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3 pr-7 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 focus:border-[#FB7336] focus:outline-none cursor-pointer whitespace-nowrap"
                >
                  <option value="ALL">Status: All</option>
                  {FILTER_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      Status: {st}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {hasFilters && (
                <button
                  type="button"
                  onClick={resetAll}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#FDBA8C] bg-[#FFF4EC] hover:bg-[#FEE8D6] px-3 py-2 text-xs font-semibold text-[#C2410C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            <div className="relative w-48 shrink-0">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => {
                  setLocalSearch(e.target.value);
                  setSelectedIds([]);
                  setPage(1);
                }}
                placeholder="Search ID, student, or problem..."
                className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-3 py-2 text-xs text-gray-800 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15"
              />
            </div>
          </div>

          {selectedTickets.length > 0 && (
            <div className="mt-3">
              <BulkActionBar
                selectedTickets={selectedTickets}
                onMarkSolved={onBulkMarkSolved}
                onDeleteSelected={onBulkDelete}
                onClearSelection={() => setSelectedIds([])}
              />
            </div>
          )}
        </div>

        {/* Full-Width 9-Column Table */}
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
              {paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-6 py-12 text-center text-[14px] text-gray-500"
                  >
                    {scopedBaseTickets.length === 0
                      ? 'No student doubts logged yet.'
                      : 'No student doubts match your current filters.'}
                  </td>
                </tr>
              ) : (
                paginatedRows.map((ticket) => {
                  const statusStyle =
                    STATUS_PILL_STYLES[ticket.status] || STATUS_PILL_STYLES.Open;
                  const checked = selectedIds.includes(ticket._id);
                  const assigneeId = String(
                    ticket.assignedTo?._id || ticket.assignedTo?.id || ''
                  );
                  const myUid = String(currentUser?._id || currentUser?.id || '');
                  const creatorId = String(
                    ticket.createdBy?._id || ticket.createdBy || ''
                  );
                  const canEditStatus =
                    isAdmin ||
                    assigneeId === myUid ||
                    creatorId === myUid ||
                    (Boolean(currentUser?.department) &&
                      ticket.department === currentUser.department);
                  const problemText = ticket.description || ticket.subject || '';
                  const solutionText = getTicketSolutionText(ticket);
                  const forwardLabel = getTicketForwardLabel(ticket);
                  const repeatCount =
                    mobileCountMap.get(normalizeMobileKey(ticket.studentPhone)) ||
                    0;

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
                      <td className="px-3.5 py-3.5 align-middle text-left text-[15px] font-semibold text-[#FB7336] whitespace-nowrap">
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
                          {getTicketBatchLabel(ticket)}
                        </div>
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-center whitespace-nowrap">
                        <span className="inline-flex rounded-full border border-[#E5E7EB] bg-gray-50 px-3 py-1 text-[13px] font-medium text-slate-700">
                          {getTicketResponseLabel(ticket)}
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
                        {canEditStatus ? (
                          <div className="relative inline-flex items-center">
                            <select
                              value={
                                ticket.status === 'Resolved'
                                  ? 'Solved'
                                  : ticket.status
                              }
                              onChange={(e) =>
                                onChangeStatus(ticket._id, e.target.value)
                              }
                              aria-label={`Status for ${ticket.ticketCode}`}
                              className={`appearance-none rounded-full border pl-3.5 pr-8 py-1 text-[13px] font-semibold cursor-pointer focus:outline-none min-w-[132px] ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
                            >
                              {STATUSES.map((st) => (
                                <option
                                  key={st}
                                  value={st}
                                  className="bg-white text-gray-900"
                                >
                                  {st}
                                </option>
                              ))}
                            </select>
                            <ChevronDown
                              className={`w-3.5 h-3.5 absolute right-2.5 pointer-events-none ${statusStyle.text}`}
                            />
                          </div>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-semibold ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`}
                            />
                            {ticket.status === 'Resolved'
                              ? 'Solved'
                              : ticket.status}
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-left whitespace-nowrap text-[14px]">
                        {isAdmin ? (
                          <div className="space-y-1">
                            {forwardLabel !== 'None' ? (
                              <span className="inline-flex items-center rounded-full border border-[#FDBA8C]/80 bg-[#FFF4EC] px-2.5 py-0.5 text-[12px] font-semibold text-[#C2410C]">
                                → {forwardLabel}
                              </span>
                            ) : (
                              getTicketSourceRole(ticket) === 'ADMIN' &&
                              !assigneeId && (
                                <span className="inline-flex items-center rounded-full border border-[#FDBA8C]/70 bg-[#FFF4EC] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#C2410C]">
                                  HOD ({ticket.createdBy?.name || 'Admin'})
                                </span>
                              )
                            )}
                            <div className="relative inline-flex items-center">
                              <select
                                value={assigneeId}
                                onChange={(e) =>
                                  onReassignTicket(
                                    ticket._id,
                                    e.target.value || null
                                  )
                                }
                                aria-label={`Assigned executive for ${ticket.ticketCode}`}
                                className="appearance-none rounded-lg border border-[#E5E7EB] bg-white pl-3 pr-8 py-1.5 text-[13px] font-medium text-gray-800 hover:border-gray-300 focus:border-[#FB7336] focus:outline-none cursor-pointer min-w-[146px]"
                              >
                                <option value="">
                                  {getTicketSourceRole(ticket) === 'ADMIN'
                                    ? 'HOD Owned'
                                    : 'Unassigned'}
                                </option>
                                {executiveTeam.map((exec) => (
                                  <option key={exec._id} value={exec._id}>
                                    {exec.name}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 pointer-events-none" />
                            </div>
                          </div>
                        ) : forwardLabel !== 'None' ? (
                          <span className="inline-flex items-center rounded-full border border-[#FDBA8C]/80 bg-[#FFF4EC] px-2.5 py-0.5 text-[12.5px] font-semibold text-[#C2410C]">
                            → {forwardLabel}
                          </span>
                        ) : ticket.assignedTo ? (
                          <span className="font-medium text-slate-700">
                            {ticket.assignedTo.name} ({ticket.assignedTo.department})
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onClaimTicket(ticket._id)}
                            className="brand-gradient rounded-lg px-3 py-1.5 text-[13px] font-semibold text-white cursor-pointer"
                          >
                            Claim Doubt
                          </button>
                        )}
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onManageTicket(ticket._id)}
                          className="inline-flex items-center justify-center rounded-lg bg-[#111827] hover:bg-[#1F2937] px-4 py-1.5 text-[13px] font-semibold text-white transition-colors cursor-pointer"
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

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-[#E5E7EB] bg-white">
          <div className="text-xs text-gray-500">
            Showing{' '}
            <strong className="text-gray-800">{paginatedRows.length}</strong> of{' '}
            <strong className="text-gray-800">{filteredTickets.length}</strong>{' '}
            student doubts
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-45 cursor-pointer"
            >
              Previous
            </button>
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setPage(num)}
                className={`h-7 w-7 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  safePage === num
                    ? 'brand-gradient text-white shadow-xs'
                    : 'border border-[#E5E7EB] bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-45 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
