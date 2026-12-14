import { useMemo } from 'react';
import {
  CheckCircle2,
  Clock,
  Forward,
  ArrowRight,
} from 'lucide-react';
import {
  STATUS_PILL_STYLES,
  getTicketBatchLabel,
  getTicketForwardLabel,
  getTicketResponseLabel,
  getTicketSolutionText,
  isSolvedStatus,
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

export default function MyTicketsView({
  tickets,
  currentUser,
  activeTab,
  onChangeTab,
  globalSearch,
  onOpenCreateModal,
  onSelectTicket,
  onOpenFullQueue,
}) {
  const subFilter = activeTab || 'all';
  const myUserId = String(currentUser?._id || currentUser?.id || '');
  const isAdmin = currentUser?.role === 'ADMIN';

  const myLoggedAll = useMemo(() => {
    const mine = tickets.filter((t) => {
      const assignedId = String(t.assignedTo?._id || t.assignedTo?.id || '');
      const createdId = String(t.createdBy?._id || t.createdBy || '');
      return assignedId === myUserId || createdId === myUserId;
    });
    return isAdmin && mine.length === 0 ? tickets : mine;
  }, [tickets, myUserId, isAdmin]);

  const counts = useMemo(() => {
    const all = myLoggedAll.length;
    const solved = myLoggedAll.filter((t) => isSolvedStatus(t.status)).length;
    const pending = myLoggedAll.filter((t) => isPendingFollowUp(t)).length;
    const forwarded = myLoggedAll.filter((t) => isForwardedTicket(t)).length;
    return { all, solved, pending, forwarded };
  }, [myLoggedAll]);

  const filterPills = [
    { id: 'all', label: `All Logged (${counts.all})` },
    { id: 'solved', label: `Solved (${counts.solved})` },
    { id: 'pending', label: `Pending (${counts.pending})` },
    { id: 'forwarded', label: `Forwarded (${counts.forwarded})` },
  ];

  const visibleTickets = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return myLoggedAll.filter((t) => {
      if (subFilter === 'solved' && !isSolvedStatus(t.status)) return false;
      if (subFilter === 'pending' && !isPendingFollowUp(t)) return false;
      if (subFilter === 'forwarded' && !isForwardedTicket(t)) return false;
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
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [myLoggedAll, subFilter, globalSearch]);

  return (
    <div className="space-y-5">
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
            Department: {currentUser?.department || 'Support Team'}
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

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {filterPills.map((pill) => {
          const active = subFilter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => onChangeTab(pill.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all cursor-pointer border ${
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

      {/* Full-Width Student Doubts Table */}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E5E7EB]">
          <div>
            <h2 className="font-heading text-[15px] font-bold text-[#111827]">
              My Student Doubts
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Student name, mobile, batch, response, problem, solution, status, and forward details
            </p>
          </div>
          <span className="rounded-full bg-gray-100 border border-[#E5E7EB] px-3 py-1 text-[11px] font-semibold text-gray-700 shrink-0">
            {visibleTickets.length} record{visibleTickets.length !== 1 ? 's' : ''}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1320px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-gray-50/60">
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

                  return (
                    <tr
                      key={ticket._id}
                      className="bg-white hover:bg-gray-50/70 transition-colors"
                    >
                      <td className="px-3.5 py-3.5 align-middle text-left whitespace-nowrap text-[15px] font-semibold text-[#FB7336]">
                        {ticket.ticketCode}
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-left whitespace-nowrap text-[15px] font-semibold text-[#111827]">
                        {ticket.studentName}
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-left whitespace-nowrap text-[14px] text-slate-700 tabular-nums">
                        {ticket.studentPhone || ticket.studentEmail || '—'}
                      </td>
                      <td className="px-3.5 py-3.5 align-middle text-left whitespace-nowrap text-[14px] font-medium text-[#111827]">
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
            <span>Open Department Queue</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>
    </div>
  );
}
