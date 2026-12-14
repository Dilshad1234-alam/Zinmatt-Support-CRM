import { useMemo, useState } from 'react';
import {
  Search,
  ChevronDown,
  Eye,
  Power,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  DEPARTMENTS,
  STATUS_PILL_STYLES,
  formatRelativeTime,
  getAvatarColors,
  getInitials,
} from '../data/constants';

export default function TeamMonitorView({
  users,
  currentAdminId,
  onUpdateUser,
  onInspectUserQueue,
  inspectedMember,
  inspectedTickets,
  onClearInspected,
  onManageTicket,
}) {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (deptFilter !== 'ALL' && u.department !== deptFilter) return false;
      if (q) {
        const hay = [u.name, u.email, u.department, u.role]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, search, deptFilter]);

  const activeExecCount = users.filter(
    (u) => u.role === 'EXECUTIVE' && u.isActive
  ).length;
  const solvedTodayTotal = users.reduce((sum, u) => sum + (u.solvedToday || 0), 0);

  return (
    <div className="space-y-5">
      {/* Top Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
          <div className="text-xs font-medium text-gray-500">
            Registered Team Members
          </div>
          <div className="font-heading text-2xl font-bold text-[#111827] mt-1.5 tabular-nums">
            {users.length}
          </div>
          <div className="text-[11px] text-emerald-600 font-medium mt-1">
            {activeExecCount} active executives online
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
          <div className="text-xs font-medium text-gray-500">
            Doubts Solved Today (All Teams)
          </div>
          <div className="font-heading text-2xl font-bold text-emerald-700 mt-1.5 tabular-nums">
            {solvedTodayTotal}
          </div>
          <div className="text-[11px] text-gray-500 mt-1">
            Live across {DEPARTMENTS.length} departments
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
          <div className="text-xs font-medium text-gray-500">
            Pending Across Team
          </div>
          <div className="font-heading text-2xl font-bold text-[#C2410C] mt-1.5 tabular-nums">
            {users.reduce((sum, u) => sum + (u.pendingDoubts || 0), 0)}
          </div>
          <div className="text-[11px] text-gray-500 mt-1">
            Click &ldquo;Inspect Queue&rdquo; to view any member&apos;s doubts
          </div>
        </div>
      </div>

      {/* Team Directory Table Card */}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#FB7336]" />
            <div>
              <h2 className="font-heading text-[15px] font-bold text-[#111827]">
                Team Members &amp; Daily Work Monitor
              </h2>
              <p className="text-xs text-gray-500">
                Change departments, activate/deactivate accounts, or inspect any member&apos;s live doubt queue.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search member or email..."
                className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-3 py-1.5 text-xs text-gray-800 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none"
              />
            </div>

            <div className="relative">
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3 pr-8 py-1.5 text-xs font-medium text-gray-700 focus:border-[#FB7336] focus:outline-none cursor-pointer"
              >
                <option value="ALL">Department: All</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1040px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-gray-50/60">
                <th className="px-5 py-3 text-[11.5px] font-semibold text-gray-600">
                  Team Member
                </th>
                <th className="px-3 py-3 text-[11.5px] font-semibold text-gray-600">
                  Department
                </th>
                <th className="px-3 py-3 text-[11.5px] font-semibold text-gray-600">
                  Assigned
                </th>
                <th className="px-3 py-3 text-[11.5px] font-semibold text-gray-600">
                  Solved Today
                </th>
                <th className="px-3 py-3 text-[11.5px] font-semibold text-gray-600">
                  Pending
                </th>
                <th className="px-3 py-3 text-[11.5px] font-semibold text-gray-600">
                  Overdue
                </th>
                <th className="px-3 py-3 text-[11.5px] font-semibold text-gray-600">
                  Avg Resolution
                </th>
                <th className="px-3 py-3 text-[11.5px] font-semibold text-gray-600">
                  Status
                </th>
                <th className="px-5 py-3 text-[11.5px] font-semibold text-gray-600 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filteredUsers.map((member) => {
                const av = getAvatarColors(member.email);
                const isSelf = String(member._id) === String(currentAdminId);
                return (
                  <tr
                    key={member._id}
                    className={`transition-colors ${
                      member.isActive ? 'bg-white hover:bg-gray-50/70' : 'bg-gray-50/60 opacity-75'
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <span
                          style={{ backgroundColor: av.bg, color: av.text }}
                          className="h-8 w-8 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0"
                        >
                          {getInitials(member.name)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-[#111827] truncate">
                              {member.name}
                            </span>
                            {member.role === 'ADMIN' && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FFF4EC] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#C2410C]">
                                <ShieldCheck className="w-2.5 h-2.5" />
                                HOD
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-gray-500 truncate">
                            {member.email}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <div className="relative inline-flex items-center">
                        <select
                          value={member.department}
                          onChange={(e) =>
                            onUpdateUser(member._id, {
                              department: e.target.value,
                            })
                          }
                          aria-label={`Department for ${member.name}`}
                          className="appearance-none rounded-lg border border-[#E5E7EB] bg-white pl-2.5 pr-7 py-1.5 text-xs font-medium text-gray-800 focus:border-[#FB7336] focus:outline-none cursor-pointer"
                        >
                          {DEPARTMENTS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3 h-3 text-gray-400 absolute right-2 pointer-events-none" />
                      </div>
                    </td>

                    <td className="px-3 py-3.5 text-xs font-semibold text-[#111827] tabular-nums">
                      {member.totalAssigned}
                    </td>

                    <td className="px-3 py-3.5 text-xs font-semibold text-emerald-700 tabular-nums">
                      {member.solvedToday}
                    </td>

                    <td className="px-3 py-3.5 text-xs font-semibold text-amber-700 tabular-nums">
                      {member.pendingDoubts}
                    </td>

                    <td className="px-3 py-3.5 text-xs font-semibold text-red-600 tabular-nums">
                      {member.overdueCount}
                    </td>

                    <td className="px-3 py-3.5 text-xs text-gray-700 font-medium tabular-nums">
                      {member.avgResolutionLabel || '0m'}
                    </td>

                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          member.isActive
                            ? 'bg-[#ECFDF3] text-[#15803D]'
                            : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            member.isActive ? 'bg-emerald-500' : 'bg-gray-400'
                          }`}
                        />
                        {member.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>

                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onInspectUserQueue(member._id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#111827] hover:bg-[#1F2937] px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Inspect Queue</span>
                        </button>
                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateUser(member._id, {
                                isActive: !member.isActive,
                              })
                            }
                            title={
                              member.isActive
                                ? 'Deactivate member'
                                : 'Activate member'
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                              member.isActive
                                ? 'border-[#E5E7EB] bg-white text-gray-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            <Power className="w-3 h-3" />
                            <span>{member.isActive ? 'Deactivate' : 'Activate'}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Live Inspected Executive Queue Panel */}
      {inspectedMember && (
        <section className="rounded-2xl border border-[#FDBA8C] bg-white overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-[#E5E7EB] bg-[#FFF8F3] flex items-center justify-between gap-3">
            <div>
              <h3 className="font-heading text-sm font-bold text-[#111827]">
                Live Queue Inspector: {inspectedMember.name} ({inspectedMember.department})
              </h3>
              <p className="text-xs text-gray-600 mt-0.5">
                Viewing {inspectedTickets.length} student doubts currently assigned to{' '}
                {inspectedMember.name}.
              </p>
            </div>
            <button
              type="button"
              onClick={onClearInspected}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
          </div>

          {inspectedTickets.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-500">
              No student doubts currently assigned to {inspectedMember.name}.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E7EB]">
              {inspectedTickets.map((t) => {
                const st =
                  STATUS_PILL_STYLES[t.status] || STATUS_PILL_STYLES.Open;
                return (
                  <div
                    key={t._id}
                    className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-gray-50/70"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#111827]">
                          {t.ticketCode}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${st.bg} ${st.text} ${st.border}`}
                        >
                          {t.status}
                        </span>
                        <span className="text-[11px] text-gray-400">
                          {formatRelativeTime(t.createdAt)}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-gray-800 mt-1">
                        {t.subject}
                      </div>
                      <div className="text-[11px] text-gray-500">
                        {t.studentName} &bull; {t.courseName}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onManageTicket(t._id)}
                      className="rounded-lg bg-[#111827] hover:bg-[#1F2937] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Manage
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
