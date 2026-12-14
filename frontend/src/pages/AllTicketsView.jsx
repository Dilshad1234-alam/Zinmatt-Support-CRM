import { useMemo, useState } from 'react';
import {
  Database,
  SlidersHorizontal,
  Search,
  ChevronDown,
  RotateCcw,
} from 'lucide-react';
import {
  CALL_RESPONSES,
  DEPARTMENTS,
  STATUSES,
  STATUS_PILL_STYLES,
  getTicketBatchLabel,
  getTicketForwardLabel,
  getTicketResponseLabel,
  getTicketSolutionText,
  isSolvedStatus,
} from '../data/constants';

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
  activeFilterTab = 'all',
  onChangeFilterTab,
  globalSearch,
  executiveFilter,
  onExecutiveFilterChange,
  showExtraFilters,
  onToggleExtraFilters,
  onOpenTicketDatabase,
  onReassignTicket,
  onChangeStatus,
  onClaimTicket,
  onManageTicket,
}) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [responseFilter, setResponseFilter] = useState('ALL');
  const [localSearch, setLocalSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [page, setPage] = useState(1);

  const isAdmin = currentUser?.role === 'ADMIN';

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
    return tickets.filter((t) => {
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

      if (executiveFilter !== 'ALL') {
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
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    tickets,
    activeFilterTab,
    executiveFilter,
    statusFilter,
    departmentFilter,
    responseFilter,
    globalSearch,
    localSearch,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredTickets.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = filteredTickets.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const allSelected =
    paginatedRows.length > 0 &&
    paginatedRows.every((t) => selectedIds.includes(t._id));

  const toggleAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(paginatedRows.map((t) => t._id));
  };

  const toggleRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const hasFilters =
    activeFilterTab !== 'all' ||
    executiveFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    departmentFilter !== 'ALL' ||
    responseFilter !== 'ALL' ||
    localSearch.trim() !== '';

  const resetAll = () => {
    if (onChangeFilterTab) onChangeFilterTab('all');
    onExecutiveFilterChange('ALL');
    setStatusFilter('ALL');
    setDepartmentFilter('ALL');
    setResponseFilter('ALL');
    setLocalSearch('');
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Header Strip */}
      <div className="flex items-center gap-2.5">
        <h2 className="font-heading text-xl font-bold text-[#111827]">
          All Student Doubts
        </h2>
        <span className="rounded-full border border-[#E5E7EB] bg-gray-50 px-2.5 py-0.5 text-[11px] font-semibold text-gray-600 tabular-nums">
          {tickets.length} doubt{tickets.length !== 1 ? 's' : ''} total
        </span>
      </div>

      <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 sm:p-5 border-b border-[#E5E7EB] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenTicketDatabase}
                className="brand-gradient brand-gradient-hover inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-white shadow-xs cursor-pointer"
              >
                <Database className="w-3.5 h-3.5" />
                <span>Doubt Database</span>
              </button>

              <button
                type="button"
                onClick={onToggleExtraFilters}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  showExtraFilters
                    ? 'border-[#FB7336] bg-[#FFF4EC] text-[#C2410C]'
                    : 'border-[#E5E7EB] bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Filters</span>
              </button>

              <div className="relative">
                <select
                  value={executiveFilter}
                  onChange={(e) => {
                    onExecutiveFilterChange(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by Assigned Executive"
                  className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3.5 pr-8 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 focus:border-[#FB7336] focus:outline-none cursor-pointer"
                >
                  <option value="ALL">Assigned Executive: All</option>
                  <option value="UNASSIGNED">
                    Assigned Executive: Unassigned
                  </option>
                  {executiveTeam.map((exec) => (
                    <option key={exec._id} value={exec._id}>
                      Assigned Executive: {exec.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <div className="relative">
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by Status"
                  className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3.5 pr-8 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 focus:border-[#FB7336] focus:outline-none cursor-pointer"
                >
                  <option value="ALL">Change Status: All</option>
                  {FILTER_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      Change Status: {st}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => {
                  setLocalSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search Doubt ID, student name, mobile, or batch..."
                className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-3 py-2 text-xs text-gray-800 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15"
              />
            </div>
          </div>

          {showExtraFilters && (
            <div className="flex flex-wrap items-center gap-3 pt-2.5 border-t border-[#E5E7EB]">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-gray-500">
                  Department:
                </span>
                <select
                  value={departmentFilter}
                  onChange={(e) => {
                    setDepartmentFilter(e.target.value);
                    setPage(1);
                  }}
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
                  onChange={(e) => {
                    setResponseFilter(e.target.value);
                    setPage(1);
                  }}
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

              {hasFilters && (
                <button
                  type="button"
                  onClick={resetAll}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Full-Width 10-Column Separate-Field Table */}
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
              {paginatedRows.length === 0 ? (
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
                            {forwardLabel !== 'None' && (
                              <div className="text-[13px] font-semibold text-[#C2410C]">
                                {forwardLabel}
                              </div>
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
                                <option value="">Unassigned</option>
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
