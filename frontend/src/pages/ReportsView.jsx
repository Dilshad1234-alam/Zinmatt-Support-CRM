import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Forward,
  Users,
  Download,
  ChevronDown,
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
  { id: 'employee', label: 'Employee-wise Reports' },
  { id: 'daily', label: 'Daily Doubt Reports' },
  { id: 'department', label: 'Department-wise Reports' },
  { id: 'batch', label: 'Batch-wise Reports' },
  { id: 'pending', label: 'Pending & Forwarded' },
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

  // Employee-wise metrics computed strictly from active EXECUTIVE accounts & ranged MongoDB doubts
  const employeeRows = useMemo(() => {
    const map = new Map();
    activeExecutives.forEach((exec) => {
      const id = String(exec._id || exec.id);
      map.set(id, {
        id,
        name: exec.name,
        shortName: exec.name.split(' ')[0],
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
      const targetId = map.has(assignedId)
        ? assignedId
        : map.has(createdId)
        ? createdId
        : null;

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
      .sort((a, b) => b.totalLogged - a.totalLogged || a.name.localeCompare(b.name));
  }, [activeExecutives, rangedTickets]);

  // Department-wise breakdown across the exact 5 Zinmatt departments
  const departmentBreakdown = useMemo(() => {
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
        shortName: name.split(' ')[0],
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

  // Daily doubt grouping
  const dailyRows = useMemo(() => {
    const map = {};
    rangedTickets.forEach((t) => {
      const d = new Date(t.createdAt);
      const key = d.toISOString().slice(0, 10);
      if (!map[key]) {
        map[key] = {
          dateKey: key,
          label: d.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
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
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
      .slice(-10);
  }, [rangedTickets]);

  // Batch-wise grouping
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

  // Pending & Forwarded queue
  const pendingAndForwarded = useMemo(
    () =>
      rangedTickets.filter(
        (t) => isPendingDoubt(t) || isForwardedDoubt(t)
      ),
    [rangedTickets]
  );

  // Left chart dataset driven by active report tab
  const chartSeries = useMemo(() => {
    if (currentTab === 'daily') {
      return {
        title: 'Daily Doubt Volume',
        subtitle: 'Logged vs. solved student doubts per day',
        bars: dailyRows.map((d) => ({
          id: d.dateKey,
          label: d.label,
          value: d.total,
          display: `${d.solved}/${d.total}`,
          tooltip: `${d.label}: ${d.solved} solved / ${d.total} logged`,
        })),
      };
    }
    if (currentTab === 'department') {
      return {
        title: 'Department-wise Doubt Volume',
        subtitle: 'Student doubt volume across all 5 Zinmatt departments',
        bars: departmentBreakdown.map((d) => ({
          id: d.name,
          label: d.shortName,
          value: d.count,
          display: `${d.solved}/${d.count}`,
          tooltip: `${d.name}: ${d.solved} solved / ${d.count} logged`,
        })),
      };
    }
    if (currentTab === 'batch') {
      return {
        title: 'Batch-wise Doubt Volume',
        subtitle: 'Top student batches by logged doubt count',
        bars: batchRows.slice(0, 8).map((b) => ({
          id: b.batch,
          label: b.batch,
          value: b.total,
          display: `${b.solved}/${b.total}`,
          tooltip: `${b.batch}: ${b.solved} solved / ${b.total} logged`,
        })),
      };
    }
    if (currentTab === 'pending') {
      return {
        title: 'Pending & Forwarded by Executive',
        subtitle: 'Open follow-ups and forwarded doubts per team member',
        bars: employeeRows.map((emp) => ({
          id: emp.id,
          label: emp.shortName,
          value: emp.pending + emp.forwarded,
          display: `${emp.pending + emp.forwarded}`,
          tooltip: `${emp.name}: ${emp.pending} pending, ${emp.forwarded} forwarded`,
        })),
      };
    }
    return {
      title: 'Employee-wise Doubt Volume',
      subtitle: `Solved / total doubts per executive (${
        dateRange === '7d'
          ? 'Last 7 Days'
          : dateRange === '30d'
          ? 'Last 30 Days'
          : 'All Time'
      })`,
      bars: employeeRows.map((emp) => ({
        id: emp.id,
        label: emp.shortName,
        value: emp.totalLogged,
        display: `${emp.solved}/${emp.totalLogged}`,
        tooltip: `${emp.name}: ${emp.solved} solved / ${emp.totalLogged} total logged`,
      })),
    };
  }, [
    currentTab,
    dailyRows,
    departmentBreakdown,
    batchRows,
    employeeRows,
    dateRange,
  ]);

  const maxBarValue = Math.max(
    1,
    ...chartSeries.bars.map((b) => b.value)
  );

  // Export CSV with exact 8-field CRM columns + Executive & Logged Date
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
    const rows = rangedTickets.map((t) =>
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
    a.download = `zinmatt-student-doubts-report-${dateRange}-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Top Tabs + Date Range + Export CSV */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {REPORT_TABS.map((tab) => {
            const active = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all cursor-pointer border ${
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
              aria-label="Report date range"
              className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3.5 pr-8 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 focus:border-[#FB7336] focus:outline-none cursor-pointer"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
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

      {/* 4 Real Live KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-600">
              Total Solved Doubts
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECFDF3] text-[#15803D]">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="font-heading text-3xl font-bold text-[#111827] tabular-nums mt-2.5">
            {kpis.solvedCount.toLocaleString()}
          </div>
          <div className="text-[11.5px] text-gray-500 mt-2">
            Out of {kpis.totalCount} logged student doubt
            {kpis.totalCount !== 1 ? 's' : ''}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-600">
              Pending Doubts
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF4EC] text-[#C2410C]">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="font-heading text-3xl font-bold text-[#111827] tabular-nums mt-2.5">
            {kpis.pendingCount.toLocaleString()}
          </div>
          <div className="text-[11.5px] text-gray-500 mt-2">
            Not solved or awaiting follow-up
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-600">
              Forwarded Doubts
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5]">
              <Forward className="w-4 h-4" />
            </span>
          </div>
          <div className="font-heading text-3xl font-bold text-[#111827] tabular-nums mt-2.5">
            {kpis.forwardedCount.toLocaleString()}
          </div>
          <div className="text-[11.5px] text-gray-500 mt-2">
            Routed to another department or executive
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-600">
              Active Team Members
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gray-100 text-[#111827]">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="font-heading text-3xl font-bold text-[#111827] tabular-nums mt-2.5">
            {kpis.activeMembersCount.toLocaleString()}
          </div>
          <div className="text-[11.5px] text-gray-500 mt-2">
            Across {DEPARTMENTS.length} Zinmatt departments
          </div>
        </div>
      </section>

      {/* Middle 2-Column Analytics Section */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Vertical Brand-Gradient Bar Chart */}
        <div className="xl:col-span-7 rounded-2xl border border-[#E5E7EB] bg-white p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="font-heading text-[15px] font-bold text-[#111827]">
                {chartSeries.title}
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                {chartSeries.subtitle}
              </p>
            </div>
            <span className="rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-gray-700 tabular-nums shrink-0">
              {kpis.totalCount} total
            </span>
          </div>

          {chartSeries.bars.length === 0 ? (
            <div className="flex-1 flex items-center justify-center min-h-[220px] text-xs text-gray-400">
              No student doubts logged in this date range yet.
            </div>
          ) : (
            <div className="flex-1 flex items-end justify-between gap-3 pt-4 pb-1 px-2 min-h-[220px]">
              {chartSeries.bars.map((bar) => {
                const heightPct =
                  bar.value > 0
                    ? Math.max(14, Math.round((bar.value / maxBarValue) * 100))
                    : 4;
                return (
                  <div
                    key={bar.id}
                    className="flex-1 flex flex-col items-center gap-2 min-w-0"
                  >
                    <span className="text-[11px] font-semibold text-gray-700 tabular-nums">
                      {bar.display}
                    </span>
                    <div className="w-full max-w-[44px] h-[160px] flex items-end justify-center">
                      <div
                        className={`w-full rounded-t-xl transition-all duration-300 ${
                          bar.value > 0 ? 'brand-gradient' : 'bg-gray-100'
                        }`}
                        style={{ height: `${heightPct}%` }}
                        title={bar.tooltip}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-gray-600 truncate max-w-full">
                      {bar.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Department-wise Doubt Breakdown (5 Zinmatt Departments) */}
        <div className="xl:col-span-5 rounded-2xl border border-[#E5E7EB] bg-white p-5">
          <h2 className="font-heading text-[15px] font-bold text-[#111827]">
            Department-wise Doubt Breakdown
          </h2>
          <p className="text-xs text-gray-500 mt-0.5 mb-5">
            Live student doubt distribution across all 5 Zinmatt departments
          </p>

          <div className="space-y-4">
            {departmentBreakdown.map((dept) => (
              <div key={dept.name}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-[#111827] truncate pr-2">
                    {dept.name}
                  </span>
                  <span className="font-semibold text-gray-700 tabular-nums shrink-0">
                    {dept.count} ({dept.percent}%)
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className="h-full rounded-full brand-gradient transition-all duration-300"
                    style={{
                      width: `${dept.count > 0 ? Math.max(6, dept.percent) : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom Summary Table — Switches cleanly for Pending & Forwarded or Batch-wise, else Employee-wise Performance Summary */}
      {currentTab === 'pending' ? (
        <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
            <div>
              <h2 className="font-heading text-[15px] font-bold text-[#111827]">
                Pending &amp; Forwarded Student Doubts
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Student doubts awaiting follow-up or routed to another team
              </p>
            </div>
            <span className="rounded-full bg-[#FFF4EC] px-2.5 py-1 text-[11px] font-semibold text-[#C2410C]">
              {pendingAndForwarded.length} open
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-gray-50/50">
                  <th className="px-5 py-3 text-[11.5px] font-semibold text-gray-600">
                    Doubt ID
                  </th>
                  <th className="px-4 py-3 text-[11.5px] font-semibold text-gray-600">
                    Student Name &amp; Mobile
                  </th>
                  <th className="px-4 py-3 text-[11.5px] font-semibold text-gray-600">
                    Batch &amp; Response
                  </th>
                  <th className="px-4 py-3 text-[11.5px] font-semibold text-gray-600">
                    Student Problem
                  </th>
                  <th className="px-4 py-3 text-[11.5px] font-semibold text-gray-600">
                    Status &amp; Forward
                  </th>
                  <th className="px-5 py-3 text-[11.5px] font-semibold text-gray-600 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {pendingAndForwarded.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-10 text-center text-xs text-gray-500"
                    >
                      No pending or forwarded student doubts right now.
                    </td>
                  </tr>
                ) : (
                  pendingAndForwarded.map((ticket) => {
                    const st =
                      STATUS_PILL_STYLES[ticket.status] ||
                      STATUS_PILL_STYLES.Pending;
                    const forwardLabel = getTicketForwardLabel(ticket);
                    return (
                      <tr key={ticket._id} className="hover:bg-gray-50/70">
                        <td className="px-5 py-3.5 text-xs font-semibold text-[#111827] whitespace-nowrap">
                          {ticket.ticketCode}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="text-xs font-semibold text-[#111827]">
                            {ticket.studentName}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            {ticket.studentPhone || ticket.studentEmail || '—'}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="text-xs font-medium text-[#111827]">
                            {getTicketBatchLabel(ticket)}
                          </div>
                          <div className="text-[10.5px] text-gray-500">
                            {getTicketResponseLabel(ticket)}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 max-w-[240px]">
                          <p className="text-xs text-gray-700 line-clamp-2">
                            {ticket.description || ticket.subject}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${st.bg} ${st.text} ${st.border}`}
                          >
                            {ticket.status}
                          </span>
                          {forwardLabel !== 'None' && (
                            <div className="text-[10.5px] font-medium text-[#C2410C] mt-1">
                              Fwd: {forwardLabel}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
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
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : currentTab === 'batch' ? (
        <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB]">
            <h2 className="font-heading text-[15px] font-bold text-[#111827]">
              Batch-wise Student Doubt Summary
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Total logged, solved, pending, forwarded, and completion rate by batch
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-gray-50/50">
                  <th className="px-5 py-3 text-[11.5px] font-semibold text-gray-600">
                    Batch
                  </th>
                  <th className="px-4 py-3 text-[11.5px] font-semibold text-gray-600">
                    Total Logged
                  </th>
                  <th className="px-4 py-3 text-[11.5px] font-semibold text-gray-600">
                    Solved
                  </th>
                  <th className="px-4 py-3 text-[11.5px] font-semibold text-gray-600">
                    Pending
                  </th>
                  <th className="px-4 py-3 text-[11.5px] font-semibold text-gray-600">
                    Forwarded
                  </th>
                  <th className="px-5 py-3 text-[11.5px] font-semibold text-gray-600 text-right">
                    Completion Rate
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
                      No batch-wise student doubts logged in this period.
                    </td>
                  </tr>
                ) : (
                  batchRows.map((row) => (
                    <tr key={row.batch} className="hover:bg-gray-50/70">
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
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB]">
            <h2 className="font-heading text-[15px] font-bold text-[#111827]">
              Employee-wise Performance Summary
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Logged doubts, solved count, pending follow-ups, forwarded entries, and completion rate per team member
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[740px]">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-gray-50/50">
                  <th className="px-5 py-3 text-[11.5px] font-semibold text-gray-600">
                    Team Member
                  </th>
                  <th className="px-4 py-3 text-[11.5px] font-semibold text-gray-600">
                    Department
                  </th>
                  <th className="px-4 py-3 text-[11.5px] font-semibold text-gray-600">
                    Total Logged
                  </th>
                  <th className="px-4 py-3 text-[11.5px] font-semibold text-gray-600">
                    Solved
                  </th>
                  <th className="px-4 py-3 text-[11.5px] font-semibold text-gray-600">
                    Pending
                  </th>
                  <th className="px-4 py-3 text-[11.5px] font-semibold text-gray-600">
                    Forwarded
                  </th>
                  <th className="px-5 py-3 text-[11.5px] font-semibold text-gray-600 text-right">
                    Completion Rate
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
                      No active team members found. Create team members from the Team section.
                    </td>
                  </tr>
                ) : (
                  employeeRows.map((row) => {
                    const av = getAvatarColors(row.email || row.name);
                    return (
                      <tr key={row.id} className="hover:bg-gray-50/70">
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
    </div>
  );
}
