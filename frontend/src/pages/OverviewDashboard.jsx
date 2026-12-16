import { useMemo, useState } from 'react';
import {
  Search,
  Phone,
  X,
  RotateCcw,
  Download,
  ArrowUpDown,
  ChevronDown,
} from 'lucide-react';
import BulkActionBar from '../components/BulkActionBar';
import {
  STATUS_PILL_STYLES,
  TICKET_SOURCE_OPTIONS,
  TIME_PERIOD_OPTIONS,
  buildMobileCountMap,
  getTicketBatchLabel,
  getTicketForwardLabel,
  getTicketResponseLabel,
  getTicketSolutionText,
  getTicketSourceRole,
  getUniqueBatches,
  isSolvedStatus,
  matchesMobileQuery,
  matchesTicketSource,
  matchesTimePeriodIST,
  normalizeMobileKey,
} from '../data/constants';

const QUICK_TABS = [
  { id: 'all', label: 'All Doubts' },
  { id: 'solved', label: 'Solved' },
  { id: 'pending', label: 'Pending' },
  { id: 'forwarded', label: 'Forwarded' },
];

function isForwardedDoubt(ticket) {
  return (
    getTicketForwardLabel(ticket) !== 'None' ||
    ticket.status === 'Other Department'
  );
}

function isPendingDoubt(ticket) {
  return (
    ticket.status === 'Not solved' ||
    ticket.status === 'Pending' ||
    ticket.status === 'Open' ||
    ticket.status === 'Overdue'
  );
}

export default function OverviewDashboard({
  tickets,
  teamMembers = [],
  globalSearch,
  onManageTicket,
  onClaimTicket,
  onBulkMarkSolved,
  onBulkDelete,
}) {
  const [quickTab, setQuickTab] = useState('all');
  const [kpiFilter, setKpiFilter] = useState('ALL');
  const [mobileFilter, setMobileFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [timePeriod, setTimePeriod] = useState('ALL');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [executiveFilter, setExecutiveFilter] = useState('ALL');
  const [localSearch, setLocalSearch] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [selectedIds, setSelectedIds] = useState([]);

  const sourceScopedTickets = useMemo(
    () => tickets.filter((t) => matchesTicketSource(t, sourceFilter)),
    [tickets, sourceFilter]
  );

  const mobileCountMap = useMemo(() => buildMobileCountMap(tickets), [tickets]);
  const batchOptions = useMemo(() => getUniqueBatches(tickets), [tickets]);
  const executiveTeam = useMemo(
    () =>
      teamMembers.filter(
        (m) =>
          m.isActive !== false &&
          String(m.role || '').toUpperCase() !== 'ADMIN'
      ),
    [teamMembers]
  );

  const kpis = useMemo(() => {
    const total = sourceScopedTickets.length;
    const solved = sourceScopedTickets.filter((t) =>
      isSolvedStatus(t.status)
    ).length;
    const pending = sourceScopedTickets.filter((t) => isPendingDoubt(t)).length;
    const inProgress = sourceScopedTickets.filter(
      (t) => t.status === 'In Progress'
    ).length;
    const forwarded = sourceScopedTickets.filter((t) =>
      isForwardedDoubt(t)
    ).length;
    const solvedPct = total > 0 ? Math.round((solved / total) * 100) : 0;
    return { total, solved, pending, inProgress, forwarded, solvedPct };
  }, [sourceScopedTickets]);

  const kpiCards = [
    {
      key: 'ALL',
      label: 'Total Doubts',
      count: kpis.total,
      sub: 'All department logs',
      subClass: 'text-gray-500 font-medium',
    },
    {
      key: 'SOLVED',
      label: 'Solved Doubts',
      count: kpis.solved,
      sub: `${kpis.solvedPct}% solved rate`,
      subClass: 'text-emerald-600 font-medium',
    },
    {
      key: 'PENDING',
      label: 'Pending Doubts',
      count: kpis.pending,
      sub: 'Awaiting follow-up',
      subClass: 'text-[#C2410C] font-medium',
    },
    {
      key: 'IN_PROGRESS',
      label: 'In Progress',
      count: kpis.inProgress,
      sub: 'Active follow-ups',
      subClass: 'text-gray-500',
    },
    {
      key: 'FORWARDED',
      label: 'Forwarded Doubts',
      count: kpis.forwarded,
      sub: 'Routed across teams',
      subClass: 'text-indigo-600 font-medium',
    },
  ];

  const visibleTickets = useMemo(() => {
    const q = `${globalSearch} ${localSearch}`.trim().toLowerCase();
    const list = tickets.filter((t) => {
      if (quickTab === 'solved' && !isSolvedStatus(t.status)) return false;
      if (quickTab === 'pending' && !isPendingDoubt(t)) return false;
      if (quickTab === 'forwarded' && !isForwardedDoubt(t)) return false;

      if (kpiFilter === 'SOLVED' && !isSolvedStatus(t.status)) return false;
      if (kpiFilter === 'PENDING' && !isPendingDoubt(t)) return false;
      if (kpiFilter === 'IN_PROGRESS' && t.status !== 'In Progress') {
        return false;
      }
      if (kpiFilter === 'FORWARDED' && !isForwardedDoubt(t)) return false;

      if (executiveFilter !== 'ALL') {
        const assigneeId = String(t.assignedTo?._id || t.assignedTo?.id || '');
        if (executiveFilter === 'UNASSIGNED' && assigneeId) return false;
        if (executiveFilter !== 'UNASSIGNED' && assigneeId !== executiveFilter) {
          return false;
        }
      }
      if (batchFilter !== 'ALL' && getTicketBatchLabel(t) !== batchFilter) {
        return false;
      }
      if (!matchesTicketSource(t, sourceFilter)) {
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
          t.batch,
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

    return [...list].sort((a, b) => {
      if (sortBy === 'student') {
        return a.studentName.localeCompare(b.studentName);
      }
      if (sortBy === 'oldest') {
        return new Date(a.createdAt) - new Date(b.createdAt);
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }, [
    tickets,
    quickTab,
    kpiFilter,
    executiveFilter,
    sourceFilter,
    timePeriod,
    batchFilter,
    mobileFilter,
    globalSearch,
    localSearch,
    sortBy,
  ]);

  const hasActiveFilters =
    quickTab !== 'all' ||
    kpiFilter !== 'ALL' ||
    executiveFilter !== 'ALL' ||
    sourceFilter !== 'ALL' ||
    timePeriod !== 'ALL' ||
    batchFilter !== 'ALL' ||
    mobileFilter.trim() !== '' ||
    localSearch.trim() !== '';

  const clearAllFilters = () => {
    setQuickTab('all');
    setKpiFilter('ALL');
    setExecutiveFilter('ALL');
    setSourceFilter('ALL');
    setTimePeriod('ALL');
    setBatchFilter('ALL');
    setMobileFilter('');
    setLocalSearch('');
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

  const handleExportCsv = () => {
    const header =
      'Doubt ID,Source,Student Name,Student Mobile,Batch,Response,Student Problem,Student Solution,Status,Forward,Handled By';
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = visibleTickets.map((t) =>
      [
        t.ticketCode,
        getTicketSourceRole(t) === 'ADMIN' ? 'HOD' : 'Team',
        t.studentName,
        t.studentPhone || t.studentEmail || '',
        getTicketBatchLabel(t),
        getTicketResponseLabel(t),
        t.description || t.subject,
        getTicketSolutionText(t),
        t.status === 'Resolved' ? 'Solved' : t.status,
        getTicketForwardLabel(t),
        t.assignedTo
          ? `${t.assignedTo.name} (${t.assignedTo.department})`
          : getTicketSourceRole(t) === 'ADMIN'
          ? `${t.createdBy?.name || 'HOD'} (HOD)`
          : 'Unassigned',
      ]
        .map(esc)
        .join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zinmatt-student-doubts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* 5 Live KPI Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3.5">
        {kpiCards.map((card) => {
          const isSelected = kpiFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() =>
                setKpiFilter((prev) => (prev === card.key ? 'ALL' : card.key))
              }
              className={`text-left rounded-2xl border bg-white p-4 transition-all cursor-pointer ${
                isSelected && card.key !== 'ALL'
                  ? 'border-[#FB7336] ring-2 ring-[#FB7336]/15'
                  : 'border-[#E5E7EB] hover:border-gray-300'
              }`}
            >
              <div className="text-[12px] font-medium text-gray-600 truncate">
                {card.label}
              </div>
              <div className="font-heading text-[26px] font-bold text-[#111827] leading-tight mt-2 tabular-nums">
                {card.count.toLocaleString()}
              </div>
              <div
                className={`mt-1.5 text-[11px] flex items-center gap-1.5 ${card.subClass}`}
              >
                <span>{card.sub}</span>
              </div>
            </button>
          );
        })}
      </section>

      {/* Clean Single-Row Toolbar: Quick Tabs + Mobile + Batch + Executive + Search + Sort + Export */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-1 shrink-0 whitespace-nowrap">
          {QUICK_TABS.map((tab) => {
            const active = quickTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setQuickTab(tab.id);
                  setSelectedIds([]);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-white text-[#111827] font-semibold shadow-xs border border-[#E5E7EB]/80'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {tab.label}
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
              className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-6 py-2 text-xs text-gray-800 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15 tabular-nums"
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
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setSelectedIds([]);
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

          <div className="relative shrink-0">
            <select
              value={timePeriod}
              onChange={(e) => {
                setTimePeriod(e.target.value);
                setSelectedIds([]);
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

          <div className="relative shrink-0">
            <select
              value={executiveFilter}
              onChange={(e) => {
                setExecutiveFilter(e.target.value);
                setSelectedIds([]);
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

          <div className="relative w-48 shrink-0">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search ID, student, or problem..."
              className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-3 py-2 text-xs text-gray-800 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15"
            />
          </div>

          <div className="relative shrink-0">
            <ArrowUpDown className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort student doubts"
              className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-7 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 focus:border-[#FB7336] focus:outline-none cursor-pointer whitespace-nowrap"
            >
              <option value="newest">Sort by: Newest</option>
              <option value="oldest">Sort by: Oldest</option>
              <option value="student">Sort by: Student Name</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-gray-500" />
            <span>Export CSV</span>
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 rounded-xl border border-[#FDBA8C] bg-[#FFF4EC] hover:bg-[#FEE8D6] px-3 py-2 text-xs font-semibold text-[#C2410C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Contextual Bulk Action Bar (shown only when rows are selected) */}
      <BulkActionBar
        selectedTickets={selectedTickets}
        onMarkSolved={onBulkMarkSolved}
        onDeleteSelected={onBulkDelete}
        onClearSelection={() => setSelectedIds([])}
      />

      {/* 9-Column Student Doubts Table */}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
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
                    {tickets.length === 0
                      ? 'No student doubts logged yet.'
                      : 'No student doubts match your current filters.'}
                  </td>
                </tr>
              ) : (
                visibleTickets.map((ticket) => {
                  const st =
                    STATUS_PILL_STYLES[ticket.status] || STATUS_PILL_STYLES.Open;
                  const checked = selectedIds.includes(ticket._id);
                  const problemText = ticket.description || ticket.subject || '';
                  const solutionText = getTicketSolutionText(ticket);
                  const forwardLabel = getTicketForwardLabel(ticket);
                  const displayStatus =
                    ticket.status === 'Resolved' ? 'Solved' : ticket.status;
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
                        ) : ticket.assignedTo ? (
                          <span className="font-medium text-slate-700">
                            {ticket.assignedTo.name} ({ticket.assignedTo.department})
                          </span>
                        ) : getTicketSourceRole(ticket) === 'ADMIN' ? (
                          <span className="inline-flex items-center rounded-full border border-[#FDBA8C]/70 bg-[#FFF4EC] px-2.5 py-0.5 text-[12.5px] font-semibold text-[#C2410C]">
                            HOD ({ticket.createdBy?.name || 'Admin'})
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onClaimTicket(ticket._id)}
                            className="inline-flex rounded-lg bg-[#FFF4EC] hover:bg-[#FEE8D6] px-2.5 py-1 text-[13px] font-semibold text-[#C2410C] cursor-pointer"
                          >
                            Unassigned
                          </button>
                        )}
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onManageTicket(ticket._id)}
                          className="rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#111827] hover:text-white hover:border-[#111827] px-4 py-1.5 text-[13px] font-semibold text-[#111827] transition-colors cursor-pointer"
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
      </section>
    </div>
  );
}
