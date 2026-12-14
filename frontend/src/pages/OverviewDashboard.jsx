import { useMemo, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  Download,
  ArrowUpDown,
  ChevronDown,
} from 'lucide-react';
import {
  CALL_RESPONSES,
  DEPARTMENTS,
  STATUS_PILL_STYLES,
  getTicketBatchLabel,
  getTicketForwardLabel,
  getTicketResponseLabel,
  getTicketSolutionText,
  isSolvedStatus,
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
  globalSearch,
  onManageTicket,
  onClaimTicket,
}) {
  const [quickTab, setQuickTab] = useState('all');
  const [kpiFilter, setKpiFilter] = useState('ALL');
  const [localSearch, setLocalSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [responseFilter, setResponseFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');
  const [selectedIds, setSelectedIds] = useState([]);

  const kpis = useMemo(() => {
    const total = tickets.length;
    const solved = tickets.filter((t) => isSolvedStatus(t.status)).length;
    const pending = tickets.filter((t) => isPendingDoubt(t)).length;
    const inProgress = tickets.filter((t) => t.status === 'In Progress').length;
    const forwarded = tickets.filter((t) => isForwardedDoubt(t)).length;
    const solvedPct = total > 0 ? Math.round((solved / total) * 100) : 0;
    return { total, solved, pending, inProgress, forwarded, solvedPct };
  }, [tickets]);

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

      if (departmentFilter !== 'ALL' && t.department !== departmentFilter) {
        return false;
      }
      if (
        responseFilter !== 'ALL' &&
        getTicketResponseLabel(t) !== responseFilter
      ) {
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
        if (!hay.includes(q)) return false;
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
    departmentFilter,
    responseFilter,
    globalSearch,
    localSearch,
    sortBy,
  ]);

  const allSelected =
    visibleTickets.length > 0 &&
    visibleTickets.every((t) => selectedIds.includes(t._id));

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
      'Doubt ID,Student Name,Student Mobile,Batch,Response,Student Problem,Student Solution,Status,Forward,Handled By';
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = visibleTickets.map((t) =>
      [
        t.ticketCode,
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

      {/* Toolbar: Quick Tabs + Search + Filter + Export + Sort */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-1 w-fit">
          {QUICK_TABS.map((tab) => {
            const active = quickTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setQuickTab(tab.id)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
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
          <div className="relative flex-1 sm:flex-initial sm:w-80">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search Doubt ID, student name, mobile, batch, or executive..."
              className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-3 py-2 text-xs text-gray-800 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((p) => !p)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
              showFilters
                ? 'border-[#FB7336] bg-[#FFF4EC] text-[#C2410C]'
                : 'border-[#E5E7EB] bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filter</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-gray-500" />
            <span>Export CSV</span>
          </button>

          <div className="relative">
            <ArrowUpDown className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort student doubts"
              className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-8 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 focus:border-[#FB7336] focus:outline-none cursor-pointer"
            >
              <option value="newest">Sort by: Newest</option>
              <option value="oldest">Sort by: Oldest</option>
              <option value="student">Sort by: Student Name</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Expandable Filter Strip */}
      {showFilters && (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-gray-500">
              Department:
            </span>
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-gray-800"
            >
              <option value="ALL">All Departments</option>
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-gray-500">
              Response:
            </span>
            <select
              value={responseFilter}
              onChange={(e) => setResponseFilter(e.target.value)}
              className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-gray-800"
            >
              <option value="ALL">All Responses</option>
              {CALL_RESPONSES.map((resp) => (
                <option key={resp} value={resp}>
                  {resp}
                </option>
              ))}
            </select>
          </div>

          {(kpiFilter !== 'ALL' ||
            departmentFilter !== 'ALL' ||
            responseFilter !== 'ALL' ||
            quickTab !== 'all' ||
            localSearch) && (
            <button
              type="button"
              onClick={() => {
                setKpiFilter('ALL');
                setDepartmentFilter('ALL');
                setResponseFilter('ALL');
                setQuickTab('all');
                setLocalSearch('');
              }}
              className="text-xs font-semibold text-[#EA580C] hover:underline cursor-pointer"
            >
              Reset all filters
            </button>
          )}
        </div>
      )}

      {/* 10-Column Separate-Field Student Doubts Table */}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1360px]">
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
                  Mobile
                </th>
                <th className="px-3.5 py-3.5 text-left text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                  Batch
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
                    colSpan={11}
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
                      <td className="px-3.5 py-3.5 align-middle text-left text-[15px] font-semibold text-[#111827] whitespace-nowrap">
                        {ticket.studentName}
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-left text-[14px] text-slate-700 whitespace-nowrap tabular-nums">
                        {ticket.studentPhone || ticket.studentEmail || '—'}
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-left text-[14px] font-medium text-[#111827] whitespace-nowrap">
                        {getTicketBatchLabel(ticket)}
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-center whitespace-nowrap">
                        <span className="inline-flex rounded-full border border-[#E5E7EB] bg-gray-50 px-3 py-1 text-[13px] font-medium text-slate-700">
                          {getTicketResponseLabel(ticket)}
                        </span>
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-left min-w-[230px] max-w-[290px]">
                        <p
                          title={problemText}
                          className="text-[14px] text-[#111827] leading-snug line-clamp-2"
                        >
                          {problemText}
                        </p>
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-left min-w-[230px] max-w-[290px]">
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
                          <span className="font-semibold text-[#C2410C]">
                            {forwardLabel}
                          </span>
                        ) : ticket.assignedTo ? (
                          <span className="font-medium text-slate-700">
                            {ticket.assignedTo.name} ({ticket.assignedTo.department})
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
