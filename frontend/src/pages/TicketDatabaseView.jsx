import { useMemo, useState } from 'react';
import {
  Search,
  ChevronDown,
  SlidersHorizontal,
  Download,
  RotateCcw,
} from 'lucide-react';
import {
  CATEGORIES,
  PRIORITIES,
  STATUSES,
  STATUS_PILL_STYLES,
  getTicketBatchLabel,
  getTicketForwardLabel,
  getTicketResponseLabel,
  getTicketSlaInfo,
  getTicketSolutionText,
  isSolvedStatus,
} from '../data/constants';

export default function TicketDatabaseView({
  tickets,
  teamMembers = [],
  globalSearch,
  onBulkStatusChange,
  onManageTicket,
}) {
  const [segmentTab, setSegmentTab] = useState('all');
  const [localSearch, setLocalSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [assigneeFilter, setAssigneeFilter] = useState('ALL');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);

  const counts = useMemo(() => {
    const active = tickets.filter((t) => !isSolvedStatus(t.status)).length;
    const unassigned = tickets.filter((t) => !t.assignedTo).length;
    const high = tickets.filter(
      (t) => t.priority === 'High' || t.priority === 'Urgent'
    ).length;
    const overdue = tickets.filter((t) => t.status === 'Overdue').length;
    const resolved = tickets.filter((t) => isSolvedStatus(t.status)).length;
    return { active, unassigned, high, overdue, resolved };
  }, [tickets]);

  const segmentTabs = [
    { id: 'all', label: `All Records (${tickets.length})` },
    { id: 'active', label: `Active Follow-ups (${counts.active})` },
    { id: 'unassigned', label: `Unassigned (${counts.unassigned})` },
    { id: 'overdue', label: `Overdue (${counts.overdue})` },
    { id: 'resolved', label: `Solved (${counts.resolved})` },
  ];

  const filteredTickets = useMemo(() => {
    const q = `${globalSearch} ${localSearch}`.trim().toLowerCase();
    return tickets.filter((t) => {
      const assigneeId = String(t.assignedTo?._id || t.assignedTo?.id || '');
      if (segmentTab === 'active' && isSolvedStatus(t.status)) return false;
      if (segmentTab === 'unassigned' && assigneeId) return false;
      if (
        segmentTab === 'high' &&
        t.priority !== 'High' &&
        t.priority !== 'Urgent'
      ) {
        return false;
      }
      if (segmentTab === 'overdue' && t.status !== 'Overdue') return false;
      if (segmentTab === 'resolved' && !isSolvedStatus(t.status)) return false;

      if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false;
      if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
      if (statusFilter !== 'ALL') {
        if (isSolvedStatus(statusFilter)) {
          if (!isSolvedStatus(t.status)) return false;
        } else if (t.status !== statusFilter) {
          return false;
        }
      }
      if (assigneeFilter !== 'ALL') {
        if (assigneeFilter === 'UNASSIGNED' && assigneeId) return false;
        if (assigneeFilter !== 'UNASSIGNED' && assigneeId !== assigneeFilter) {
          return false;
        }
      }

      if (q) {
        const hay = [
          t.ticketCode,
          t.studentName,
          t.studentPhone,
          t.studentEmail,
          t.subject,
          t.description,
          t.solutionGiven,
          t.course,
          t.batch,
          t.courseBatch,
          t.courseName,
          t.callResponse,
          t.forwardedTo,
          t.category,
          t.department,
          t.priority,
          t.status,
          t.assignedTo?.name || 'unassigned',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    tickets,
    segmentTab,
    categoryFilter,
    priorityFilter,
    statusFilter,
    assigneeFilter,
    globalSearch,
    localSearch,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredTickets.length / rowsPerPage));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * rowsPerPage;
  const paginatedRows = filteredTickets.slice(
    startIndex,
    startIndex + rowsPerPage
  );

  const allPageSelected =
    paginatedRows.length > 0 &&
    paginatedRows.every((t) => selectedIds.includes(t._id));

  const toggleSelectAll = () => {
    if (allPageSelected) setSelectedIds([]);
    else setSelectedIds(paginatedRows.map((t) => t._id));
  };

  const toggleRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkAction = async (nextStatus) => {
    if (!nextStatus) return;
    const targets =
      selectedIds.length > 0
        ? selectedIds
        : paginatedRows.slice(0, 1).map((t) => t._id);
    if (targets.length === 0) return;
    await onBulkStatusChange(targets, nextStatus);
    setSelectedIds([]);
  };

  const handleExportCsv = () => {
    const headers = [
      'Ticket ID',
      'Student Name',
      'Student Mobile',
      'Batch',
      'Response',
      'Student Problem',
      'Student Solution',
      'Status',
      'Forward',
      'Handled By',
      'SLA Timer',
    ];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filteredTickets.map((t) => {
      const sla = getTicketSlaInfo(t);
      return [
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
        sla.label,
      ]
        .map(esc)
        .join(',');
    });
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zinmatt-ticket-database-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setSegmentTab('active');
    setLocalSearch('');
    setCategoryFilter('ALL');
    setPriorityFilter('ALL');
    setStatusFilter('ALL');
    setAssigneeFilter('ALL');
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Header matching image_ea1b06.png */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="font-heading text-xl font-bold text-[#111827]">
            All Student Doubts
          </h2>
          <span className="rounded-full border border-[#E5E7EB] bg-gray-50 px-2.5 py-0.5 text-[11px] font-semibold text-gray-700 tabular-nums">
            {tickets.length} doubt{tickets.length !== 1 ? 's' : ''} total
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF4EC] border border-[#FDBA8C]/60 px-2.5 py-0.5 text-[11px] font-semibold text-[#C2410C]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FB7336]" />
            Live Sync
          </span>
        </div>

        {selectedIds.length > 0 && (
          <span className="rounded-full bg-[#FFF4EC] border border-[#FDBA8C] px-3 py-1 text-xs font-semibold text-[#C2410C]">
            {selectedIds.length} selected
          </span>
        )}
      </div>

      {/* Database Table Card */}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E5E7EB] space-y-3.5">
          {/* Status Tabs */}
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-gray-100/80 p-1 border border-[#E5E7EB] w-fit">
            {segmentTabs.map((tab) => {
              const active = segmentTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSegmentTab(tab.id);
                    setPage(1);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-[#EA580C] font-semibold shadow-xs border border-[#FDBA8C]/50'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Search + Dropdowns + Advanced + Export + Bulk */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => {
                  setLocalSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search Doubt ID, student name, mobile, or batch..."
                className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-3 py-1.5 text-xs text-gray-800 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none"
              />
            </div>

            <div className="relative">
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3 pr-7 py-1.5 text-xs font-medium text-gray-700 cursor-pointer"
              >
                <option value="ALL">Category: All</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="relative">
              <select
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value);
                  setPage(1);
                }}
                className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3 pr-7 py-1.5 text-xs font-medium text-gray-700 cursor-pointer"
              >
                <option value="ALL">Priority: All</option>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3 pr-7 py-1.5 text-xs font-medium text-gray-700 cursor-pointer"
              >
                <option value="ALL">Status: All</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="relative">
              <select
                value={assigneeFilter}
                onChange={(e) => {
                  setAssigneeFilter(e.target.value);
                  setPage(1);
                }}
                className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3 pr-7 py-1.5 text-xs font-medium text-gray-700 cursor-pointer"
              >
                <option value="ALL">Assignee: All</option>
                <option value="UNASSIGNED">Unassigned</option>
                {teamMembers
                  .filter(
                    (m) => String(m.role || '').toUpperCase() !== 'ADMIN'
                  )
                  .map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name}
                    </option>
                  ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                showAdvanced
                  ? 'border-[#FB7336] bg-[#FFF4EC] text-[#C2410C]'
                  : 'border-[#E5E7EB] bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Advanced Filters</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-gray-500" />
              <span>Export CSV</span>
            </button>

            <div className="relative">
              <select
                defaultValue=""
                onChange={(e) => {
                  handleBulkAction(e.target.value);
                  e.target.value = '';
                }}
                aria-label="Bulk Actions"
                className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3 pr-7 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                <option value="" disabled>
                  Bulk Actions
                </option>
                <option value="Solved">Mark Solved</option>
                <option value="Pending">Mark Pending</option>
                <option value="In Progress">Mark In Progress</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {showAdvanced && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-gray-50/60 px-3.5 py-2.5 text-xs text-gray-600">
              <span>
                Select rows via checkboxes and choose a status from{' '}
                <strong>Bulk Actions</strong> to update MongoDB live.
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-semibold text-[#EA580C] hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Filters</span>
              </button>
            </div>
          )}
        </div>

        {/* Extended 10-Column Separate-Field Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1360px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-gray-50/60">
                <th className="w-10 px-3.5 py-3.5 text-center">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all rows"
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
              {paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={11}
                    className="px-6 py-12 text-center text-[14px] text-gray-500"
                  >
                    {tickets.length === 0
                      ? 'No student doubts logged yet.'
                      : 'No student doubts match the selected filters.'}
                  </td>
                </tr>
              ) : (
                paginatedRows.map((ticket) => {
                  const st =
                    STATUS_PILL_STYLES[ticket.status] || STATUS_PILL_STYLES.Open;
                  const checked = selectedIds.includes(ticket._id);
                  const batchLabel = getTicketBatchLabel(ticket);
                  const responseLabel = getTicketResponseLabel(ticket);
                  const forwardLabel = getTicketForwardLabel(ticket);
                  const problemText = ticket.description || ticket.subject || '';
                  const solutionText = getTicketSolutionText(ticket);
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
                        {batchLabel}
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-center whitespace-nowrap">
                        <span className="inline-flex rounded-full border border-[#E5E7EB] bg-gray-50 px-3 py-1 text-[13px] font-medium text-slate-700">
                          {responseLabel}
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
                          <span className="rounded-lg bg-[#FFF4EC] px-2.5 py-1 text-[13px] font-semibold text-[#C2410C]">
                            Unassigned
                          </span>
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

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-[#E5E7EB] bg-white">
          <div className="text-xs text-gray-500">
            Showing{' '}
            <strong className="text-gray-800">
              {filteredTickets.length === 0 ? 0 : startIndex + 1}–
              {Math.min(startIndex + rowsPerPage, filteredTickets.length)}
            </strong>{' '}
            of{' '}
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

          <div className="relative">
            <select
              value={rowsPerPage}
              onChange={(e) => {
                setRowsPerPage(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Rows per page"
              className="appearance-none rounded-lg border border-[#E5E7EB] bg-white pl-3 pr-7 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              <option value={7}>Show 7 rows</option>
              <option value={10}>Show 10 rows</option>
              <option value={25}>Show 25 rows</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </section>
    </div>
  );
}
