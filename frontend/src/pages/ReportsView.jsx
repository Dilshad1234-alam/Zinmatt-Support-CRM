import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Forward,
  Users,
  Download,
  ChevronDown,
  X,
  Filter,
} from 'lucide-react';
import {
  DEPARTMENTS,
  STATUS_PILL_STYLES,
  getAvatarColors,
  getInitials,
  getTicketBatchLabel,
  getTicketForwardLabel,
  getTicketResponseLabel,
  getTicketSolutionText,
  isSolvedStatus,
} from '../data/constants';

const REPORT_TABS = [
  { id: 'employee', label: 'Team' },
  { id: 'daily', label: 'Daily' },
  { id: 'department', label: 'Department' },
  { id: 'batch', label: 'Batch' },
  { id: 'pending', label: 'Pending / Fwd' },
];

function isForwardedDoubt(ticket) {
  return (
    getTicketForwardLabel(ticket) !== 'None' ||
    ticket.status === 'Other Department'
  );
}

function isPendingDoubt(ticket) {
  return !isSolvedStatus(ticket.status) && !isForwardedDoubt(ticket);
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

function getActionReason(ticket) {
  if (isForwardedDoubt(ticket)) return 'Forwarded';
  if (isPendingDoubt(ticket)) return 'Awaiting Follow-up';
  return '';
}

export default function ReportsView({
  tickets = [],
  users = [],
  activeTab,
  onChangeTab,
  onManageTicket,
}) {
  const currentTab = REPORT_TABS.some((t) => t.id === activeTab)
    ? activeTab
    : 'employee';
  const [dateRange, setDateRange] = useState('30d');
  const [drilldown, setDrilldown] = useState(null);

  const handleTabSwitch = (tabId) => {
    setDrilldown(null);
    onChangeTab(tabId);
  };

  const toggleDrilldown = (next) => {
    setDrilldown((prev) =>
      prev && prev.type === next.type && prev.id === next.id ? null : next
    );
  };

  const activeExecutives = useMemo(
    () =>
      users.filter(
        (u) =>
          u.isActive !== false &&
          String(u.role || '').toUpperCase() !== 'ADMIN'
      ),
    [users]
  );

  const rangedTickets = useMemo(() => {
    if (dateRange === 'all') return tickets;
    if (dateRange === 'today') {
      const todayKey = getISTDateKey(new Date());
      return tickets.filter((t) => getISTDateKey(t.createdAt) === todayKey);
    }
    const days = dateRange === '7d' ? 7 : 30;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return tickets.filter((t) => new Date(t.createdAt).getTime() >= cutoff);
  }, [tickets, dateRange]);

  const kpis = useMemo(() => {
    const solvedCount = rangedTickets.filter((t) =>
      isSolvedStatus(t.status)
    ).length;
    const pendingCount = rangedTickets.filter((t) =>
      isPendingDoubt(t)
    ).length;
    const forwardedCount = rangedTickets.filter((t) =>
      isForwardedDoubt(t)
    ).length;
    return {
      totalCount: rangedTickets.length,
      solvedCount,
      pendingCount,
      forwardedCount,
      activeMembersCount: activeExecutives.length,
    };
  }, [rangedTickets, activeExecutives]);

  const executiveNameToId = useMemo(() => {
    const map = new Map();
    activeExecutives.forEach((exec) => {
      const id = String(exec._id || exec.id);
      if (exec.name?.trim()) {
        map.set(exec.name.trim().toLowerCase(), id);
      }
    });
    return map;
  }, [activeExecutives]);

  const activeExecutiveIds = useMemo(
    () => new Set(activeExecutives.map((exec) => String(exec._id || exec.id))),
    [activeExecutives]
  );

  const resolveTicketExecutiveId = (t) => {
    const assignedId = String(t.assignedTo?._id || t.assignedTo?.id || '');
    const createdId = String(t.createdBy?._id || t.createdBy || '');
    const replySenderKey = String(t.replies?.[0]?.senderName || '')
      .trim()
      .toLowerCase();
    if (activeExecutiveIds.has(assignedId)) return assignedId;
    if (activeExecutiveIds.has(createdId)) return createdId;
    return executiveNameToId.get(replySenderKey) || null;
  };

  // 1. Team summary rows
  const employeeRows = useMemo(() => {
    const map = new Map();
    activeExecutives.forEach((exec) => {
      const id = String(exec._id || exec.id);
      map.set(id, {
        id,
        name: exec.name,
        email: exec.email || '',
        department: exec.department || 'Support Team',
        totalLogged: 0,
        solved: 0,
        pending: 0,
        forwarded: 0,
      });
    });

    rangedTickets.forEach((t) => {
      const assignedId = String(t.assignedTo?._id || t.assignedTo?.id || '');
      const createdId = String(t.createdBy?._id || t.createdBy || '');
      const replySenderKey = String(t.replies?.[0]?.senderName || '')
        .trim()
        .toLowerCase();
      const targetId = map.has(assignedId)
        ? assignedId
        : map.has(createdId)
        ? createdId
        : executiveNameToId.get(replySenderKey) || null;

      if (!targetId) return;
      const row = map.get(targetId);
      row.totalLogged += 1;
      if (isSolvedStatus(t.status)) row.solved += 1;
      else if (isForwardedDoubt(t)) row.forwarded += 1;
      else row.pending += 1;
    });

    return Array.from(map.values())
      .map((row) => ({
        ...row,
        completionRate:
          row.totalLogged > 0
            ? Math.round((row.solved / row.totalLogged) * 100)
            : 0,
      }))
      .sort(
        (a, b) => b.totalLogged - a.totalLogged || a.name.localeCompare(b.name)
      );
  }, [activeExecutives, rangedTickets, executiveNameToId]);

  // 2. Daily summary rows (IST, newest first)
  const dailyRows = useMemo(() => {
    const map = {};
    rangedTickets.forEach((t) => {
      const d = new Date(t.createdAt);
      const key = getISTDateKey(d) || d.toISOString().slice(0, 10);
      if (!map[key]) {
        map[key] = {
          dateKey: key,
          label: d.toLocaleDateString('en-IN', {
            timeZone: 'Asia/Kolkata',
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
          total: 0,
          solved: 0,
          pending: 0,
          forwarded: 0,
        };
      }
      map[key].total += 1;
      if (isSolvedStatus(t.status)) map[key].solved += 1;
      else if (isForwardedDoubt(t)) map[key].forwarded += 1;
      else map[key].pending += 1;
    });
    return Object.values(map)
      .map((row) => ({
        ...row,
        completionRate:
          row.total > 0 ? Math.round((row.solved / row.total) * 100) : 0,
      }))
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [rangedTickets]);

  // 3. Department summary rows across all 5 Zinmatt departments
  const departmentRows = useMemo(() => {
    const counts = Object.fromEntries(DEPARTMENTS.map((d) => [d, 0]));
    const solvedMap = Object.fromEntries(DEPARTMENTS.map((d) => [d, 0]));
    const pendingMap = Object.fromEntries(DEPARTMENTS.map((d) => [d, 0]));
    const forwardedMap = Object.fromEntries(DEPARTMENTS.map((d) => [d, 0]));

    rangedTickets.forEach((t) => {
      const dept = DEPARTMENTS.includes(t.department)
        ? t.department
        : 'Support Team';
      counts[dept] += 1;
      if (isSolvedStatus(t.status)) solvedMap[dept] += 1;
      else if (isForwardedDoubt(t)) forwardedMap[dept] += 1;
      else pendingMap[dept] += 1;
    });

    const total = rangedTickets.length;
    return DEPARTMENTS.map((name) => {
      const count = counts[name];
      return {
        name,
        count,
        solved: solvedMap[name],
        pending: pendingMap[name],
        forwarded: forwardedMap[name],
        percent: total > 0 ? Math.round((count / total) * 100) : 0,
        completionRate:
          count > 0 ? Math.round((solvedMap[name] / count) * 100) : 0,
      };
    });
  }, [rangedTickets]);

  // 4. Batch summary rows
  const batchRows = useMemo(() => {
    const map = {};
    rangedTickets.forEach((t) => {
      const batch = getTicketBatchLabel(t);
      const key = batch === '—' ? 'Unspecified Batch' : batch;
      if (!map[key]) {
        map[key] = {
          batch: key,
          total: 0,
          solved: 0,
          pending: 0,
          forwarded: 0,
        };
      }
      map[key].total += 1;
      if (isSolvedStatus(t.status)) map[key].solved += 1;
      else if (isForwardedDoubt(t)) map[key].forwarded += 1;
      else map[key].pending += 1;
    });
    return Object.values(map)
      .map((row) => ({
        ...row,
        completionRate:
          row.total > 0 ? Math.round((row.solved / row.total) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [rangedTickets]);

  // 5. Pending / Forwarded student doubts
  const pendingAndForwarded = useMemo(
    () =>
      rangedTickets.filter(
        (t) => isPendingDoubt(t) || isForwardedDoubt(t)
      ),
    [rangedTickets]
  );

  // Matching student doubts when clicking a summary row
  const drilldownTickets = useMemo(() => {
    if (!drilldown) return [];
    if (drilldown.type === 'employee') {
      return rangedTickets.filter(
        (t) => resolveTicketExecutiveId(t) === drilldown.id
      );
    }
    if (drilldown.type === 'department') {
      return rangedTickets.filter((t) => {
        const dept = DEPARTMENTS.includes(t.department)
          ? t.department
          : 'Support Team';
        return dept === drilldown.id;
      });
    }
    if (drilldown.type === 'batch') {
      return rangedTickets.filter((t) => {
        const b = getTicketBatchLabel(t);
        const key = b === '—' ? 'Unspecified Batch' : b;
        return key === drilldown.id;
      });
    }
    if (drilldown.type === 'daily') {
      return rangedTickets.filter(
        (t) => getISTDateKey(t.createdAt) === drilldown.id
      );
    }
    return [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drilldown, rangedTickets, activeExecutiveIds, executiveNameToId]);

  const handleExportCsv = () => {
    const headers = [
      'Doubt ID',
      'Student Name',
      'Student Mobile',
      'Batch',
      'Response',
      'Student Problem',
      'Student Solution',
      'Status',
      'Forward',
      'Executive',
      'Logged Date',
    ];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const exportSource =
      currentTab === 'pending'
        ? pendingAndForwarded
        : drilldown
        ? drilldownTickets
        : rangedTickets;
    const rows = exportSource.map((t) =>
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
        t.assignedTo?.name || 'Unassigned',
        t.createdAt ? new Date(t.createdAt).toLocaleString('en-IN') : '',
      ]
        .map(esc)
        .join(',')
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zinmatt-report-${currentTab}-${dateRange}-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderDoubtRow = (ticket) => {
    const st = STATUS_PILL_STYLES[ticket.status] || STATUS_PILL_STYLES.Pending;
    const displayStatus =
      ticket.status === 'Resolved' ? 'Solved' : ticket.status;
    const forwardLabel = getTicketForwardLabel(ticket);
    const reason = getActionReason(ticket);
    const problemText = ticket.description || ticket.subject || '';
    const solutionText = getTicketSolutionText(ticket);

    return (
      <tr key={ticket._id} className="hover:bg-gray-50/70 transition-colors">
        <td className="px-5 py-3.5 align-middle text-xs font-semibold text-[#FB7336] whitespace-nowrap">
          {ticket.ticketCode}
        </td>
        <td className="px-4 py-3.5 align-middle text-xs font-semibold text-[#111827] whitespace-nowrap">
          {ticket.studentName}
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
        <td className="px-4 py-3.5 align-middle min-w-[175px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${st.bg} ${st.text} ${st.border}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
              {displayStatus}
            </span>
            {reason && (
              <span
                title={
                  reason === 'Forwarded'
                    ? forwardLabel !== 'None'
                      ? `Routed to ${forwardLabel}`
                      : 'Forwarded to another department or team member'
                    : 'Pending student follow-up'
                }
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-semibold whitespace-nowrap ${
                  reason === 'Forwarded'
                    ? 'border-[#C7D2FE] bg-[#EEF2FF] text-[#3730A3]'
                    : 'border-[#FCD9BD] bg-[#FEF3EB] text-[#B45309]'
                }`}
              >
                {reason}
              </span>
            )}
          </div>
          {forwardLabel !== 'None' && (
            <div
              title={`Forwarded to ${forwardLabel}`}
              className="mt-1 text-xs font-medium text-slate-600 leading-snug whitespace-nowrap"
            >
              → {forwardLabel}
            </div>
          )}
        </td>
        <td className="px-5 py-3.5 align-middle text-right whitespace-nowrap">
          <button
            type="button"
            onClick={() => onManageTicket(ticket._id)}
            className="rounded-lg bg-[#111827] hover:bg-[#1F2937] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            Manage
          </button>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-5">
      {/* Simple Top Tabs + Time Selector + Export CSV */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {REPORT_TABS.map((tab) => {
            const active = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabSwitch(tab.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer border ${
                  active
                    ? 'brand-gradient border-transparent text-white font-semibold shadow-xs'
                    : 'bg-white border-[#E5E7EB] text-gray-700 hover:bg-gray-50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative">
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              aria-label="Report time period"
              className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3.5 pr-8 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 focus:border-[#FB7336] focus:outline-none cursor-pointer"
            >
              <option value="today">Today</option>
              <option value="7d">7 Days</option>
              <option value="30d">30 Days</option>
              <option value="all">All Time</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#111827] hover:bg-[#1F2937] px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* 4 Clean KPI Cards: Solved, Pending, Forwarded, Active Team */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-600">Solved</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECFDF3] text-[#15803D]">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="font-heading text-3xl font-bold text-[#111827] tabular-nums mt-2">
            {kpis.solvedCount.toLocaleString()}
          </div>
          <div className="text-[11.5px] text-gray-500 mt-1.5">
            Out of {kpis.totalCount} total doubts
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-600">Pending</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF4EC] text-[#C2410C]">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="font-heading text-3xl font-bold text-[#111827] tabular-nums mt-2">
            {kpis.pendingCount.toLocaleString()}
          </div>
          <div className="text-[11.5px] text-gray-500 mt-1.5">
            Awaiting follow-up
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-600">
              Forwarded
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5]">
              <Forward className="w-4 h-4" />
            </span>
          </div>
          <div className="font-heading text-3xl font-bold text-[#111827] tabular-nums mt-2">
            {kpis.forwardedCount.toLocaleString()}
          </div>
          <div className="text-[11.5px] text-gray-500 mt-1.5">
            Routed across teams
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-600">
              Active Team
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gray-100 text-[#111827]">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="font-heading text-3xl font-bold text-[#111827] tabular-nums mt-2">
            {kpis.activeMembersCount.toLocaleString()}
          </div>
          <div className="text-[11.5px] text-gray-500 mt-1.5">
            Across {DEPARTMENTS.length} departments
          </div>
        </div>
      </section>

      {/* Active Tab Summary Table */}
      {currentTab === 'pending' ? (
        <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-[15px] font-bold text-[#111827]">
                Pending / Forwarded Doubts
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Student doubts awaiting follow-up or routed to another team
              </p>
            </div>
            <span className="rounded-full bg-[#FFF4EC] border border-[#FDBA8C]/60 px-2.5 py-1 text-[11px] font-semibold text-[#C2410C] tabular-nums">
              {pendingAndForwarded.length} open
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[980px]">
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
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Status &amp; Reason
                  </th>
                  <th className="px-5 py-3 text-[12px] font-semibold text-slate-600 text-right whitespace-nowrap">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {pendingAndForwarded.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-10 text-center text-xs text-gray-500"
                    >
                      No pending or forwarded student doubts in this period.
                    </td>
                  </tr>
                ) : (
                  pendingAndForwarded.map(renderDoubtRow)
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : currentTab === 'daily' ? (
        <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB]">
            <h2 className="font-heading text-[15px] font-bold text-[#111827]">
              Daily Summary
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Click any date row to view matching student doubts below
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-gray-50/50">
                  <th className="px-5 py-3 text-[12px] font-semibold text-slate-600">
                    Date (IST)
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Total Doubts
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600">
                    Solved
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600">
                    Pending
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600">
                    Forwarded
                  </th>
                  <th className="px-5 py-3 text-[12px] font-semibold text-slate-600 text-right">
                    Completion
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {dailyRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-10 text-center text-xs text-gray-500"
                    >
                      No student doubts logged in this time period.
                    </td>
                  </tr>
                ) : (
                  dailyRows.map((row) => {
                    const isSelected =
                      drilldown?.type === 'daily' &&
                      drilldown.id === row.dateKey;
                    return (
                      <tr
                        key={row.dateKey}
                        onClick={() =>
                          toggleDrilldown({
                            type: 'daily',
                            id: row.dateKey,
                            label: `Date: ${row.label}`,
                          })
                        }
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#FFF4EC]/70'
                            : 'hover:bg-gray-50/70'
                        }`}
                      >
                        <td className="px-5 py-3.5 text-xs font-semibold text-[#111827]">
                          {row.label}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-[#111827] tabular-nums">
                          {row.total}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-emerald-700 tabular-nums">
                          {row.solved}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-[#C2410C] tabular-nums">
                          {row.pending}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-indigo-700 tabular-nums">
                          {row.forwarded}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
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
      ) : currentTab === 'department' ? (
        <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB]">
            <h2 className="font-heading text-[15px] font-bold text-[#111827]">
              Department Summary
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Click any department row to view matching student doubts below
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-gray-50/50">
                  <th className="px-5 py-3 text-[12px] font-semibold text-slate-600">
                    Department
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Total Doubts
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600">
                    Share
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600">
                    Solved
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600">
                    Pending
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600">
                    Forwarded
                  </th>
                  <th className="px-5 py-3 text-[12px] font-semibold text-slate-600 text-right">
                    Completion
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {departmentRows.map((row) => {
                  const isSelected =
                    drilldown?.type === 'department' &&
                    drilldown.id === row.name;
                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        toggleDrilldown({
                          type: 'department',
                          id: row.name,
                          label: `Department: ${row.name}`,
                        })
                      }
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#FFF4EC]/70'
                          : 'hover:bg-gray-50/70'
                      }`}
                    >
                      <td className="px-5 py-3.5 text-xs font-semibold text-[#111827]">
                        {row.name}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-[#111827] tabular-nums">
                        {row.count}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-gray-600 tabular-nums">
                        {row.percent}%
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-emerald-700 tabular-nums">
                        {row.solved}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-[#C2410C] tabular-nums">
                        {row.pending}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-indigo-700 tabular-nums">
                        {row.forwarded}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                            row.count > 0 && row.completionRate >= 80
                              ? 'bg-[#ECFDF3] text-[#15803D]'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {row.completionRate}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : currentTab === 'batch' ? (
        <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB]">
            <h2 className="font-heading text-[15px] font-bold text-[#111827]">
              Batch Summary
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Click any batch row to view matching student doubts below
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-gray-50/50">
                  <th className="px-5 py-3 text-[12px] font-semibold text-slate-600">
                    Batch
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Total Doubts
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600">
                    Solved
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600">
                    Pending
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600">
                    Forwarded
                  </th>
                  <th className="px-5 py-3 text-[12px] font-semibold text-slate-600 text-right">
                    Completion
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {batchRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-10 text-center text-xs text-gray-500"
                    >
                      No batch doubts logged in this time period.
                    </td>
                  </tr>
                ) : (
                  batchRows.map((row) => {
                    const isSelected =
                      drilldown?.type === 'batch' && drilldown.id === row.batch;
                    return (
                      <tr
                        key={row.batch}
                        onClick={() =>
                          toggleDrilldown({
                            type: 'batch',
                            id: row.batch,
                            label: `Batch: ${row.batch}`,
                          })
                        }
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#FFF4EC]/70'
                            : 'hover:bg-gray-50/70'
                        }`}
                      >
                        <td className="px-5 py-3.5 text-xs font-semibold text-[#111827]">
                          {row.batch}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-[#111827] tabular-nums">
                          {row.total}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-emerald-700 tabular-nums">
                          {row.solved}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-[#C2410C] tabular-nums">
                          {row.pending}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-indigo-700 tabular-nums">
                          {row.forwarded}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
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
      ) : (
        <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB]">
            <h2 className="font-heading text-[15px] font-bold text-[#111827]">
              Team Summary
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Click any team member row to view matching student doubts below
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[740px]">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-gray-50/50">
                  <th className="px-5 py-3 text-[12px] font-semibold text-slate-600">
                    Team Member
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600">
                    Department
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Total Doubts
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600">
                    Solved
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600">
                    Pending
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600">
                    Forwarded
                  </th>
                  <th className="px-5 py-3 text-[12px] font-semibold text-slate-600 text-right">
                    Completion
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {employeeRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-10 text-center text-xs text-gray-500"
                    >
                      No active team members found. Create team members from Team &amp; HOD.
                    </td>
                  </tr>
                ) : (
                  employeeRows.map((row) => {
                    const av = getAvatarColors(row.email || row.name);
                    const isSelected =
                      drilldown?.type === 'employee' && drilldown.id === row.id;
                    return (
                      <tr
                        key={row.id}
                        onClick={() =>
                          toggleDrilldown({
                            type: 'employee',
                            id: row.id,
                            label: `Team Member: ${row.name}`,
                          })
                        }
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#FFF4EC]/70'
                            : 'hover:bg-gray-50/70'
                        }`}
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <span
                              style={{ backgroundColor: av.bg, color: av.text }}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[10.5px] font-bold shrink-0"
                            >
                              {getInitials(row.name)}
                            </span>
                            <span className="text-xs font-semibold text-[#111827]">
                              {row.name}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-gray-600">
                          {row.department}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-[#111827] tabular-nums">
                          {row.totalLogged}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-emerald-700 tabular-nums">
                          {row.solved}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-[#C2410C] tabular-nums">
                          {row.pending}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-indigo-700 tabular-nums">
                          {row.forwarded}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                              row.totalLogged > 0 && row.completionRate >= 80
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
      )}

      {/* Matching Student Doubts Drill-Down Panel (when clicking a row in Team, Daily, Department, or Batch) */}
      {currentTab !== 'pending' && drilldown && (
        <section className="rounded-2xl border border-[#FDBA8C] bg-white overflow-hidden shadow-xs">
          <div className="px-5 py-3.5 border-b border-[#E5E7EB] bg-[#FFF8F3]/60 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center flex-wrap gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF4EC] text-[#FB7336]">
                <Filter className="w-3.5 h-3.5" />
              </span>
              <div>
                <h3 className="font-heading text-sm font-bold text-[#111827]">
                  {drilldown.label}
                </h3>
                <p className="text-[11.5px] text-gray-500">
                  {drilldownTickets.length} matching doubt
                  {drilldownTickets.length !== 1 ? 's' : ''} · Click Manage to inspect or update
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDrilldown(null)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white hover:bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear Filter</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[980px]">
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
                  <th className="px-4 py-3 text-[12px] font-semibold text-slate-600 whitespace-nowrap">
                    Status &amp; Reason
                  </th>
                  <th className="px-5 py-3 text-[12px] font-semibold text-slate-600 text-right whitespace-nowrap">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {drilldownTickets.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-8 text-center text-xs text-gray-500"
                    >
                      No student doubts match this selection in the chosen time period.
                    </td>
                  </tr>
                ) : (
                  drilldownTickets.map(renderDoubtRow)
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
