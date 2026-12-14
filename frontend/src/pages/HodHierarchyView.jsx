import { useMemo, useState } from 'react';
import { ShieldCheck, Users, Network, ArrowUpRight } from 'lucide-react';
import {
  DEPARTMENTS,
  getAvatarColors,
  getInitials,
  isSolvedStatus,
} from '../data/constants';
import TeamMonitorView from '../components/TeamMonitorView';

export default function HodHierarchyView({
  tickets,
  users = [],
  currentUser,
  onUpdateUser,
  onInspectUserQueue,
  inspectedMember,
  inspectedTickets,
  onClearInspected,
  onManageTicket,
}) {
  const isAdmin = currentUser?.role === 'ADMIN';
  const [tab, setTab] = useState('hierarchy');

  const activeCount = tickets.filter(
    (t) => t.status === 'Open' || t.status === 'In Progress'
  ).length;
  const pendingCount = tickets.filter(
    (t) => t.status === 'Pending' || t.status === 'Overdue'
  ).length;
  const resolvedCount = tickets.filter((t) => isSolvedStatus(t.status)).length;

  const hodProfile = {
    name:
      currentUser?.role === 'ADMIN'
        ? currentUser.name
        : currentUser?.name || 'Head of Department',
    email:
      currentUser?.role === 'ADMIN'
        ? currentUser.email
        : currentUser?.email || '',
  };

  const executiveMembers = useMemo(
    () =>
      users.filter(
        (member) => String(member.role || '').toUpperCase() !== 'ADMIN'
      ),
    [users]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-bold text-[#111827]">
            HOD Support Escalation Hierarchy
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            HOD &rarr; Department Teams &rarr; Individual Support Executives
          </p>
        </div>

        {isAdmin && (
          <div className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white p-1">
            <button
              type="button"
              onClick={() => setTab('hierarchy')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === 'hierarchy'
                  ? 'brand-gradient text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              <span>HOD Org Chart</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('monitor')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === 'monitor'
                  ? 'brand-gradient text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Team Work Monitor ({executiveMembers.length})</span>
            </button>
          </div>
        )}
      </div>

      {tab === 'monitor' && isAdmin ? (
        <TeamMonitorView
          users={executiveMembers}
          currentAdminId={currentUser?._id || currentUser?.id}
          onUpdateUser={onUpdateUser}
          onInspectUserQueue={onInspectUserQueue}
          inspectedMember={inspectedMember}
          inspectedTickets={inspectedTickets}
          onClearInspected={onClearInspected}
          onManageTicket={onManageTicket}
        />
      ) : (
        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-8">
          {/* Root HOD Card */}
          <div className="flex flex-col items-center">
            <div className="w-full max-w-xl rounded-2xl brand-gradient p-5 text-white shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-12 w-12 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center font-heading text-base font-bold shrink-0">
                    {getInitials(hodProfile.name)}
                  </div>
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
                      <ShieldCheck className="w-3 h-3" />
                      <span>Head of Department (HOD)</span>
                    </div>
                    <h3 className="font-heading text-lg font-bold leading-snug mt-1 truncate">
                      {hodProfile.name}
                    </h3>
                    {hodProfile.email && (
                      <div className="text-xs text-white/90 truncate">
                        {hodProfile.email}
                      </div>
                    )}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold shrink-0">
                  <span className="h-2 w-2 rounded-full bg-emerald-300" />
                  Active Shift
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 mt-4 pt-4 border-t border-white/25 text-center">
                <div className="rounded-xl bg-white/15 py-2">
                  <div className="font-heading text-lg font-bold tabular-nums">
                    {activeCount}
                  </div>
                  <div className="text-[11px] text-white/90">Active</div>
                </div>
                <div className="rounded-xl bg-white/15 py-2">
                  <div className="font-heading text-lg font-bold tabular-nums">
                    {pendingCount}
                  </div>
                  <div className="text-[11px] text-white/90">Pending</div>
                </div>
                <div className="rounded-xl bg-white/15 py-2">
                  <div className="font-heading text-lg font-bold tabular-nums">
                    {resolvedCount}
                  </div>
                  <div className="text-[11px] text-white/90">Resolved</div>
                </div>
              </div>
            </div>

            {/* Direct Tree Connector from HOD to Departments */}
            <div className="h-8 w-px bg-[#E5E7EB]" />
            <div className="hidden lg:block w-[68%] h-px bg-[#E5E7EB]" />
          </div>

          {/* 5 Zinmatt Department Branches */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4 lg:mt-6">
            {DEPARTMENTS.map((dept, index) => {
              const members = executiveMembers.filter(
                (m) => m.department === dept
              );
              const isTopRow = index < 3;

              return (
                <div
                  key={dept}
                  className="relative rounded-2xl border border-[#E5E7EB] bg-white p-4 space-y-3"
                >
                  {isTopRow && (
                    <div className="hidden lg:block absolute -top-6 left-1/2 -translate-x-1/2 h-6 w-px bg-[#E5E7EB]" />
                  )}

                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E5E7EB]">
                    <h4 className="font-heading text-xs font-bold text-[#111827] truncate">
                      {dept}
                    </h4>
                    <span className="rounded-full bg-[#FFF4EC] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#C2410C] shrink-0">
                      {members.length} executive{members.length !== 1 ? 's' : ''}
                    </span>
                  </div>

                  {members.length === 0 ? (
                    <div className="py-5 text-center text-xs text-gray-400">
                      No executives in this department
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {members.map((m) => {
                        const av = getAvatarColors(m.email || m.name);
                        const memberActive =
                          (m.pendingCount ?? m.pendingDoubts ?? 0) +
                          (m.inProgressCount ?? 0);
                        const memberSolved =
                          m.solvedCount ?? m.resolvedTotal ?? 0;

                        return (
                          <div
                            key={m._id}
                            onClick={() => {
                              if (isAdmin) {
                                onInspectUserQueue(m._id);
                                setTab('monitor');
                              }
                            }}
                            className={`rounded-xl border border-[#E5E7EB] p-3 flex items-center justify-between gap-2 transition-colors ${
                              isAdmin
                                ? 'hover:bg-gray-50/80 hover:border-gray-300 cursor-pointer'
                                : 'bg-white'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                style={{ backgroundColor: av.bg, color: av.text }}
                                className="h-8 w-8 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0"
                              >
                                {getInitials(m.name)}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#111827] truncate">
                                  {m.name}
                                </div>
                                <div className="text-[10.5px] text-gray-500">
                                  Active: {memberActive} &middot; Solved:{' '}
                                  {memberSolved}
                                </div>
                              </div>
                            </div>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onInspectUserQueue(m._id);
                                  setTab('monitor');
                                }}
                                title={`Inspect ${m.name}'s live queue`}
                                className="p-1.5 rounded-lg border border-[#E5E7EB] text-gray-600 hover:bg-[#111827] hover:text-white transition-colors cursor-pointer shrink-0"
                              >
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
