import { useMemo, useState } from 'react';
import {
  UserPlus,
  Search,
  ChevronDown,
  Eye,
  EyeOff,
  Copy,
  Check,
  X,
  CheckCircle2,
  Clock,
  Hourglass,
  Power,
  KeyRound,
  ShieldCheck,
  Briefcase,
  MessageSquare,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import api from '../services/api';
import {
  DEPARTMENTS,
  STATUS_PILL_STYLES,
  formatFullDayDateTimeIST,
  getAvatarColors,
  getInitials,
} from '../data/constants';

function generateTempPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let out = 'Zmt@';
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export default function TeamManagementView({
  users = [],
  admins = [],
  activeSubTab = 'team',
  onChangeSubTab,
  currentAdminId,
  onCreateMember,
  onUpdateUser,
  onResetPassword,
  onManageTicket,
  onOpenMemberPortal,
}) {
  const isHodTab = activeSubTab === 'hod';
  const [search, setSearch] = useState('');
  const [adminSearch, setAdminSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [snapshotScope, setSnapshotScope] = useState('today');

  // Create Account Modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'EXECUTIVE',
    department: DEPARTMENTS[0],
  });
  const [showCreatePass, setShowCreatePass] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createdCreds, setCreatedCreds] = useState(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Individual Work & Activity Drawer state
  const [drawerMember, setDrawerMember] = useState(null);
  const [drawerMetrics, setDrawerMetrics] = useState(null);
  const [drawerRecentWork, setDrawerRecentWork] = useState([]);
  const [drawerLoading, setDrawerLoading] = useState(false);

  // Reset Password inline state inside drawer
  const [newPassword, setNewPassword] = useState('');
  const [showResetPass, setShowResetPass] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetNotice, setResetNotice] = useState('');
  const [copiedReset, setCopiedReset] = useState(false);

  const teamMembers = useMemo(
    () =>
      users.filter(
        (member) => String(member.role || '').toUpperCase() !== 'ADMIN'
      ),
    [users]
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teamMembers.filter((u) => {
      const isMemberActive = u.isActive !== false;
      if (deptFilter !== 'ALL' && u.department !== deptFilter) return false;
      if (statusFilter === 'ACTIVE' && !isMemberActive) return false;
      if (statusFilter === 'INACTIVE' && isMemberActive) return false;
      if (q) {
        const hay = [u.name, u.email, u.department, u.role]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [teamMembers, search, deptFilter, statusFilter]);

  const openMemberWorkDrawer = async (member) => {
    setDrawerMember(member);
    setDrawerMetrics({
      solvedCount: member.solvedCount ?? member.resolvedTotal ?? 0,
      solvedTodayCount: member.solvedTodayCount ?? member.solvedToday ?? 0,
      pendingCount: member.pendingCount ?? member.pendingDoubts ?? 0,
      inProgressCount: member.inProgressCount ?? 0,
      overdueCount: member.overdueCount ?? 0,
      avgResolutionTime:
        member.avgResolutionTime || member.avgResolutionLabel || '0m',
      slaScore: member.slaScore ?? 100,
    });
    setDrawerRecentWork(member.recentWork || []);
    setNewPassword('');
    setResetNotice('');
    setDrawerLoading(true);
    try {
      const data = await api.getAdminUserTickets(member._id);
      if (data.user) setDrawerMember(data.user);
      if (data.metrics) setDrawerMetrics(data.metrics);
      setDrawerRecentWork(data.recentWork || []);
    } catch {
      // Keep summary data if refresh fails
    } finally {
      setDrawerLoading(false);
    }
  };

  const handleOpenCreateModal = (defaultRole = 'EXECUTIVE') => {
    setCreateForm({
      name: '',
      email: '',
      password: '',
      role: defaultRole === 'ADMIN' ? 'ADMIN' : 'EXECUTIVE',
      department: DEPARTMENTS[0],
    });
    setShowCreatePass(false);
    setCreateError('');
    setCreatedCreds(null);
    setCopiedCreds(false);
    setCreateOpen(true);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setCreateError('');
    if (
      !createForm.name.trim() ||
      !createForm.email.trim() ||
      !createForm.password
    ) {
      setCreateError('Full Name, Work Email, and Password are required.');
      return;
    }
    if (createForm.password.length < 6) {
      setCreateError('Password must be at least 6 characters.');
      return;
    }

    const isAdminAccount = createForm.role === 'ADMIN';
    setCreateSubmitting(true);
    try {
      const result = await onCreateMember({
        name: createForm.name.trim(),
        email: createForm.email.trim().toLowerCase(),
        password: createForm.password,
        role: createForm.role,
        department: isAdminAccount ? 'Administration' : createForm.department,
      });
      setCreatedCreds({
        name: result.user.name,
        email: result.user.email,
        password: createForm.password,
        role: result.user.role,
        department: result.user.department,
      });
    } catch (err) {
      setCreateError(err.message || 'Could not create account.');
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleCopyCredentials = async (creds) => {
    const roleLabel =
      creds.role === 'ADMIN' ? 'Admin / HOD' : 'Team Member (Executive)';
    const text = [
      'Zinmatt Support CRM — Account Login Credentials',
      `Login URL: ${window.location.origin}/login`,
      `Name: ${creds.name}`,
      `Role: ${roleLabel}`,
      `Department: ${creds.department}`,
      `Work Email: ${creds.email}`,
      `Password: ${creds.password}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      setTimeout(() => setCopiedCreds(false), 2500);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDrawerDepartmentChange = async (nextDept) => {
    if (!drawerMember) return;
    await onUpdateUser(drawerMember._id, { department: nextDept });
    setDrawerMember((prev) => (prev ? { ...prev, department: nextDept } : prev));
  };

  const handleDrawerToggleActive = async () => {
    if (!drawerMember) return;
    const nextActive = !drawerMember.isActive;
    await onUpdateUser(drawerMember._id, { isActive: nextActive });
    setDrawerMember((prev) =>
      prev ? { ...prev, isActive: nextActive } : prev
    );
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (!drawerMember || newPassword.length < 6) return;
    setResetBusy(true);
    setResetNotice('');
    try {
      await onResetPassword(drawerMember._id, newPassword);
      setResetNotice(newPassword);
      setNewPassword('');
    } finally {
      setResetBusy(false);
    }
  };

  const handleCopyResetPassword = async () => {
    if (!drawerMember || !resetNotice) return;
    const text = `Zinmatt Support CRM — Updated Password\nEmail: ${drawerMember.email}\nNew Password: ${resetNotice}\nLogin: ${window.location.origin}/login`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedReset(true);
      setTimeout(() => setCopiedReset(false), 2500);
    } catch {
      // ignore
    }
  };

  const activeCount = teamMembers.filter((u) => u.isActive !== false).length;
  const inactiveCount = Math.max(0, teamMembers.length - activeCount);
  const isToday = snapshotScope === 'today';

  const getMemberSnapshot = (u) => {
    const logged = isToday
      ? u.loggedTodayCount ?? 0
      : u.loggedCount ?? u.assignedCount ?? u.totalAssigned ?? 0;
    const solved = isToday
      ? u.solvedTodayCount ?? u.solvedToday ?? 0
      : u.solvedCount ?? u.resolvedTotal ?? 0;
    const pending = isToday
      ? u.pendingTodayCount ?? 0
      : u.pendingCount ?? u.pendingDoubts ?? 0;
    const responseRate = isToday
      ? u.responseRateToday ?? 0
      : u.responseRate ?? 0;
    return { logged, solved, pending, responseRate };
  };

  const totalLoggedScope = teamMembers.reduce(
    (sum, u) => sum + getMemberSnapshot(u).logged,
    0
  );
  const totalSolvedScope = teamMembers.reduce(
    (sum, u) => sum + getMemberSnapshot(u).solved,
    0
  );
  const totalPendingScope = teamMembers.reduce(
    (sum, u) => sum + getMemberSnapshot(u).pending,
    0
  );
  const membersWithActivity = teamMembers.filter(
    (u) => getMemberSnapshot(u).logged > 0
  );
  const avgResponseRate =
    membersWithActivity.length > 0
      ? Math.round(
          membersWithActivity.reduce(
            (sum, u) => sum + getMemberSnapshot(u).responseRate,
            0
          ) / membersWithActivity.length
        )
      : 0;

  const filteredAdmins = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    if (!q) return admins;
    return admins.filter((a) =>
      [a.name, a.email, a.department].join(' ').toLowerCase().includes(q)
    );
  }, [admins, adminSearch]);

  const activeAdminCount = admins.filter((a) => a.isActive !== false).length;
  const inactiveAdminCount = Math.max(0, admins.length - activeAdminCount);

  return (
    <div className="space-y-5">
      {/* Top Header Bar: Team & HOD Work Monitor + Sub-Tabs + Create Action */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center flex-wrap gap-2">
            <h2 className="font-heading text-xl font-bold text-[#111827]">
              Team &amp; HOD Work Monitor
            </h2>
            {isHodTab ? (
              <>
                <span className="rounded-full border border-[#E5E7EB] bg-gray-50 px-2.5 py-0.5 text-[11px] font-semibold text-gray-700 tabular-nums">
                  {admins.length} Admin{admins.length !== 1 ? 's' : ''}
                </span>
                <span className="rounded-full bg-[#ECFDF3] border border-[#BBF7D0] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D] tabular-nums">
                  {activeAdminCount} Active
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                    inactiveAdminCount > 0
                      ? 'border-[#FCD9BD] bg-[#FEF3EB] text-[#B45309]'
                      : 'border-[#E5E7EB] bg-slate-100 text-slate-600'
                  }`}
                >
                  {inactiveAdminCount} Inactive
                </span>
              </>
            ) : (
              <>
                <span className="rounded-full border border-[#E5E7EB] bg-gray-50 px-2.5 py-0.5 text-[11px] font-semibold text-gray-700 tabular-nums">
                  {teamMembers.length} Member{teamMembers.length !== 1 ? 's' : ''}
                </span>
                <span className="rounded-full bg-[#ECFDF3] border border-[#BBF7D0] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D] tabular-nums">
                  {activeCount} Active
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                    inactiveCount > 0
                      ? 'border-[#FCD9BD] bg-[#FEF3EB] text-[#B45309]'
                      : 'border-[#E5E7EB] bg-slate-100 text-slate-600'
                  }`}
                >
                  {inactiveCount} Inactive
                </span>
              </>
            )}
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Manage team members, Admin / HOD accounts, and daily work progress
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onChangeSubTab && (
            <div className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-1 whitespace-nowrap">
              <button
                type="button"
                onClick={() => onChangeSubTab('team')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  !isHodTab
                    ? 'brand-gradient text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-white/70'
                }`}
              >
                Team ({teamMembers.length})
              </button>
              <button
                type="button"
                onClick={() => onChangeSubTab('hod')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  isHodTab
                    ? 'brand-gradient text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-white/70'
                }`}
              >
                Admin / HOD ({admins.length})
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() =>
              handleOpenCreateModal(isHodTab ? 'ADMIN' : 'EXECUTIVE')
            }
            className="brand-gradient brand-gradient-hover inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs transition-all cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span>
              {isHodTab ? '+ Create Admin / HOD' : '+ Create Team Member'}
            </span>
          </button>
        </div>
      </div>

      {!isHodTab ? (
        <>
          {/* Team Summary KPI Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
              <div className="text-xs font-medium text-gray-500">
                Provisioned Accounts
              </div>
              <div className="font-heading text-2xl font-bold text-[#111827] mt-1.5 tabular-nums">
                {teamMembers.length}
              </div>
              <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1.5 flex-wrap">
                <span className="font-semibold text-[#15803D] tabular-nums">
                  {activeCount} Active
                </span>
                <span className="text-gray-300">&middot;</span>
                <span
                  className={`font-semibold tabular-nums ${
                    inactiveCount > 0 ? 'text-[#B45309]' : 'text-slate-500'
                  }`}
                >
                  {inactiveCount} Inactive
                </span>
                <span>across {DEPARTMENTS.length} departments</span>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
              <div className="text-xs font-medium text-gray-500">
                {isToday ? 'Solved Today' : 'Total Solved by Team'}
              </div>
              <div className="font-heading text-2xl font-bold text-emerald-700 mt-1.5 tabular-nums">
                {totalSolvedScope}
                <span className="ml-2 text-xs font-medium text-gray-500">
                  / {totalLoggedScope} logged
                </span>
              </div>
              <div className="text-[11px] text-emerald-600 font-medium mt-1">
                Response Rate (Yes): {avgResponseRate}%
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
              <div className="text-xs font-medium text-gray-500">
                {isToday ? 'Pending Today' : 'Team Pending Queue'}
              </div>
              <div className="font-heading text-2xl font-bold text-[#C2410C] mt-1.5 tabular-nums">
                {totalPendingScope}
              </div>
              <div className="text-[11px] text-gray-500 mt-1">
                Click any member to inspect exact work history
              </div>
            </div>
          </section>

          {/* Team Members Table Card */}
          <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-heading text-[15px] font-bold text-[#111827]">
                  Daily Team Snapshot
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Review each member&apos;s logged, solved, pending counts, and Yes response rate at a glance.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-0.5">
                  <button
                    type="button"
                    onClick={() => setSnapshotScope('today')}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                      isToday
                        ? 'brand-gradient text-white shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setSnapshotScope('all')}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                      !isToday
                        ? 'brand-gradient text-white shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    All Time
                  </button>
                </div>

                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name or email..."
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-3 py-1.5 text-xs text-gray-800 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none"
                  />
                </div>

                <div className="relative">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    aria-label="Filter by member status"
                    className="appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-3 pr-8 py-1.5 text-xs font-medium text-gray-700 focus:border-[#FB7336] focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">All Status</option>
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <div className="relative">
                  <select
                    value={deptFilter}
                    onChange={(e) => setDeptFilter(e.target.value)}
                    aria-label="Filter by department"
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
              <table className="w-full text-left border-collapse min-w-[920px]">
                <thead>
                  <tr className="border-b border-[#E5E7EB] bg-gray-50/60">
                    <th className="px-5 py-3.5 text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                      Team Member
                    </th>
                    <th className="px-4 py-3.5 text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                      Department
                    </th>
                    <th className="px-4 py-3.5 text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                      Status
                    </th>
                    <th className="px-4 py-3.5 text-center text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                      Logged
                    </th>
                    <th className="px-4 py-3.5 text-center text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                      Solved
                    </th>
                    <th className="px-4 py-3.5 text-center text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                      Pending
                    </th>
                    <th className="px-4 py-3.5 text-center text-[13px] font-semibold text-slate-600 whitespace-nowrap">
                      Response Rate (Yes %)
                    </th>
                    <th className="px-5 py-3.5 text-[13px] font-semibold text-slate-600 text-right whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-6 py-12 text-center text-[14px] text-gray-500"
                      >
                        No team members found. Click{' '}
                        <button
                          type="button"
                          onClick={() => handleOpenCreateModal('EXECUTIVE')}
                          className="font-semibold text-[#EA580C] hover:underline cursor-pointer"
                        >
                          + Create Team Member
                        </button>{' '}
                        to provision an executive account.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((member) => {
                      const av = getAvatarColors(member.email || member.name);
                      const { logged, solved, pending, responseRate } =
                        getMemberSnapshot(member);

                      return (
                        <tr
                          key={member._id}
                          onClick={() => openMemberWorkDrawer(member)}
                          className={`transition-colors cursor-pointer ${
                            member.isActive
                              ? 'bg-white hover:bg-gray-50/80'
                              : 'bg-gray-50/60 opacity-75 hover:bg-gray-100/60'
                          }`}
                        >
                          <td className="px-5 py-3.5 align-middle whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <span
                                style={{ backgroundColor: av.bg, color: av.text }}
                                className="h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                              >
                                {getInitials(member.name)}
                              </span>
                              <div className="min-w-0 leading-tight">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[15px] font-semibold text-[#111827] truncate">
                                    {member.name}
                                  </span>
                                  {member.role === 'ADMIN' && (
                                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FFF4EC] px-2 py-0.5 text-[11px] font-semibold text-[#C2410C]">
                                      <ShieldCheck className="w-3 h-3" />
                                      HOD
                                    </span>
                                  )}
                                </div>
                                <div className="text-[12px] text-gray-500 truncate mt-0.5">
                                  {member.email}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                            <span className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 text-[13px] font-semibold text-gray-700">
                              {member.department}
                            </span>
                          </td>

                          <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold ${
                                member.isActive
                                  ? 'bg-[#ECFDF3] text-[#15803D]'
                                  : 'bg-gray-100 text-gray-500'
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  member.isActive
                                    ? 'bg-emerald-500'
                                    : 'bg-gray-400'
                                }`}
                              />
                              {member.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>

                          <td className="px-4 py-3.5 align-middle text-center text-[15px] font-semibold text-[#111827] tabular-nums whitespace-nowrap">
                            {logged}
                          </td>

                          <td className="px-4 py-3.5 align-middle text-center text-[15px] font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                            {solved}
                          </td>

                          <td className="px-4 py-3.5 align-middle text-center text-[15px] font-semibold text-amber-700 tabular-nums whitespace-nowrap">
                            {pending}
                          </td>

                          <td className="px-4 py-3.5 align-middle text-center whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-full border px-3 py-1 text-[13px] font-semibold tabular-nums ${
                                logged === 0
                                  ? 'border-[#E5E7EB] bg-gray-50 text-gray-500'
                                  : responseRate >= 80
                                  ? 'border-[#BBF7D0] bg-[#ECFDF3] text-[#15803D]'
                                  : 'border-[#FDBA8C] bg-[#FFF4EC] text-[#C2410C]'
                              }`}
                            >
                              {responseRate}%
                            </span>
                          </td>

                          <td className="px-5 py-3.5 align-middle text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-2">
                              {onOpenMemberPortal && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenMemberPortal(member);
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#FDBA8C] bg-[#FFF4EC] hover:bg-[#FEE8D6] px-3.5 py-2 text-[13px] font-semibold text-[#C2410C] whitespace-nowrap transition-colors cursor-pointer"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                  <span>Open Portal</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openMemberWorkDrawer(member);
                                }}
                                className="rounded-lg bg-[#111827] hover:bg-[#1F2937] px-4 py-2 text-[13px] font-semibold text-white whitespace-nowrap transition-colors cursor-pointer"
                              >
                                View Work
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        /* Admin / HOD Accounts Focused Section */
        <section className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#FB7336]" />
                <h3 className="font-heading text-[15px] font-bold text-[#111827]">
                  Admin / HOD Directory
                </h3>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Full portal administrators with access across all 5 departments, reports, and team provisioning.
              </p>
            </div>

            <div className="relative w-full sm:w-60">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={adminSearch}
                onChange={(e) => setAdminSearch(e.target.value)}
                placeholder="Search admin name or email..."
                className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-3 py-1.5 text-xs text-gray-800 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none"
              />
            </div>
          </div>

          <div className="divide-y divide-[#E5E7EB]">
            {filteredAdmins.length === 0 ? (
              <div className="px-6 py-12 text-center text-[14px] text-gray-500">
                No Admin / HOD accounts match your search.
              </div>
            ) : (
              filteredAdmins.map((admin) => {
                const av = getAvatarColors(admin.email || admin.name);
                const isSelf = String(admin._id) === String(currentAdminId);
                return (
                  <div
                    key={admin._id}
                    className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 bg-white hover:bg-gray-50/60 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        style={{ backgroundColor: av.bg, color: av.text }}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold shrink-0"
                      >
                        {getInitials(admin.name)}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center flex-wrap gap-2">
                          <span className="text-[15px] font-semibold text-[#111827] truncate">
                            {admin.name}
                          </span>
                          <span className="rounded-full bg-[#FFF4EC] border border-[#FDBA8C]/60 px-2 py-0.5 text-[11px] font-semibold text-[#C2410C]">
                            Admin / HOD
                          </span>
                          {isSelf && (
                            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-600">
                              You
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-gray-500 truncate mt-0.5">
                          {admin.email} &bull; {admin.department || 'Administration'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        title="Doubts logged directly by this HOD account (separate from Team)"
                        className="inline-flex items-center rounded-full border border-[#E5E7EB] bg-gray-50 px-2.5 py-1 text-xs font-medium text-gray-700 tabular-nums"
                      >
                        {admin.hodLoggedCount ?? 0} HOD log
                        {(admin.hodLoggedCount ?? 0) !== 1 ? 's' : ''}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                          admin.isActive !== false
                            ? 'bg-[#ECFDF3] text-[#15803D]'
                            : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            admin.isActive !== false
                              ? 'bg-emerald-500'
                              : 'bg-gray-400'
                          }`}
                        />
                        {admin.isActive !== false ? 'Active' : 'Inactive'}
                      </span>

                      {!isSelf && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateUser(admin._id, {
                              isActive: !(admin.isActive !== false),
                            })
                          }
                          className="rounded-lg border border-[#E5E7EB] bg-white hover:bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-700 cursor-pointer"
                        >
                          {admin.isActive !== false ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* CREATE ACCOUNT MODAL (Executive or Admin / HOD) */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-team-member-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
              <div>
                <h3
                  id="create-team-member-title"
                  className="font-heading text-lg font-bold text-[#111827]"
                >
                  {createdCreds
                    ? 'Account Created'
                    : createForm.role === 'ADMIN'
                    ? 'Create Admin / HOD Account'
                    : 'Create Team Member Account'}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {createdCreds
                    ? 'Share these login credentials securely with the user.'
                    : createForm.role === 'ADMIN'
                    ? 'Provision a new Admin / HOD account with full portal control.'
                    : 'Provision a new Executive workspace with work email and password.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-2 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createdCreds ? (
              <div className="p-6 space-y-5">
                <div className="rounded-2xl border border-emerald-200 bg-[#ECFDF3] p-4 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-heading text-sm font-bold text-emerald-900">
                      Account Created — Share Email &amp; Password
                    </div>
                    <p className="text-xs text-emerald-800 mt-0.5">
                      {createdCreds.name} can now sign in immediately at{' '}
                      <strong>http://localhost:5173/login</strong>.
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 space-y-2.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-500">Full Name</span>
                    <span className="font-semibold text-[#111827]">
                      {createdCreds.name}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-500">Account Role</span>
                    <span className="font-semibold text-[#111827]">
                      {createdCreds.role === 'ADMIN'
                        ? 'Admin / HOD'
                        : 'Team Member / Executive'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-500">Department</span>
                    <span className="font-semibold text-[#111827]">
                      {createdCreds.department}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-500">Work Email</span>
                    <span className="font-mono font-semibold text-[#111827]">
                      {createdCreds.email}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-500">Password</span>
                    <span className="font-mono font-semibold text-[#EA580C]">
                      {createdCreds.password}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => handleCopyCredentials(createdCreds)}
                    className="brand-gradient brand-gradient-hover flex-1 inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold text-white shadow-xs cursor-pointer"
                  >
                    {copiedCreds ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Credentials Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Copy Login Credentials</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="rounded-xl border border-[#E5E7EB] bg-white hover:bg-gray-50 px-4 py-2.5 text-xs font-semibold text-gray-700 cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateSubmit} className="p-6 space-y-4">
                {createError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {createError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.name}
                    onChange={(e) =>
                      setCreateForm((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder="e.g. Vikram Singh"
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Work Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={createForm.email}
                    onChange={(e) =>
                      setCreateForm((p) => ({ ...p, email: e.target.value }))
                    }
                    placeholder="vikram.singh@zinmatt.com"
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-gray-700">
                      Password <span className="text-red-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCreateForm((p) => ({
                          ...p,
                          password: generateTempPassword(),
                        }));
                        setShowCreatePass(true);
                      }}
                      className="text-[11px] font-semibold text-[#EA580C] hover:underline cursor-pointer"
                    >
                      Generate Strong Password
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showCreatePass ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={createForm.password}
                      onChange={(e) =>
                        setCreateForm((p) => ({
                          ...p,
                          password: e.target.value,
                        }))
                      }
                      placeholder="Minimum 6 characters"
                      className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-3.5 pr-10 py-2.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCreatePass((prev) => !prev)}
                      aria-label="Toggle password visibility"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                    >
                      {showCreatePass ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Account Role <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={createForm.role}
                    onChange={(e) =>
                      setCreateForm((p) => ({
                        ...p,
                        role: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-xs font-medium text-gray-900 focus:border-[#FB7336] focus:outline-none cursor-pointer"
                  >
                    <option value="EXECUTIVE">Team Member / Executive</option>
                    <option value="ADMIN">Admin / HOD</option>
                  </select>
                </div>

                {createForm.role === 'ADMIN' ? (
                  <div className="rounded-xl border border-[#FDBA8C]/60 bg-[#FFF4EC]/60 px-3.5 py-2.5 text-[11.5px] text-[#9A3412]">
                    Department defaults to <strong>Administration</strong>. Admin / HOD accounts can manage all departments, reports, and team accounts.
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Department
                    </label>
                    <select
                      value={createForm.department}
                      onChange={(e) =>
                        setCreateForm((p) => ({
                          ...p,
                          department: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-xs text-gray-900 focus:border-[#FB7336] focus:outline-none cursor-pointer"
                    >
                      {DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E5E7EB]">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={createSubmitting}
                    className="brand-gradient brand-gradient-hover inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs disabled:opacity-50 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>
                      {createSubmitting
                        ? 'Creating Account...'
                        : createForm.role === 'ADMIN'
                        ? 'Create Admin / HOD'
                        : 'Create Team Member'}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* INDIVIDUAL WORK & ACTIVITY SLIDE-OVER DRAWER */}
      {drawerMember && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/25 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={`Work history for ${drawerMember.name}`}
        >
          <div
            className="flex-1"
            onClick={() => setDrawerMember(null)}
            aria-hidden="true"
          />

          <div className="relative w-full max-w-xl bg-white border-l border-[#E5E7EB] h-full shadow-2xl flex flex-col">
            {/* Drawer Header */}
            <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  style={{
                    backgroundColor: getAvatarColors(drawerMember.email).bg,
                    color: getAvatarColors(drawerMember.email).text,
                  }}
                  className="h-11 w-11 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
                >
                  {getInitials(drawerMember.name)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-heading text-base font-bold text-[#111827] truncate">
                      {drawerMember.name}
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        drawerMember.isActive
                          ? 'bg-[#ECFDF3] text-[#15803D]'
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {drawerMember.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500 truncate">
                    {drawerMember.email}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDrawerMember(null)}
                className="p-2 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 cursor-pointer shrink-0"
                aria-label="Close drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* 1. Work Summary Cards */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-[#E5E7EB] bg-white p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Total Solved</span>
                  </div>
                  <div className="font-heading text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                    {drawerMetrics?.solvedCount ?? 0}
                  </div>
                  <div className="text-[10.5px] text-gray-500 mt-0.5">
                    {drawerMetrics?.solvedTodayCount ?? 0} solved today
                  </div>
                </div>

                <div className="rounded-xl border border-[#E5E7EB] bg-white p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500">
                    <Hourglass className="w-3.5 h-3.5 text-[#FB7336]" />
                    <span>Pending / Active</span>
                  </div>
                  <div className="font-heading text-2xl font-bold text-[#111827] mt-1 tabular-nums">
                    {(drawerMetrics?.pendingCount ?? 0) +
                      (drawerMetrics?.inProgressCount ?? 0)}
                  </div>
                  <div className="text-[10.5px] text-red-600 mt-0.5">
                    {drawerMetrics?.overdueCount ?? 0} overdue
                  </div>
                </div>

                <div className="rounded-xl border border-[#E5E7EB] bg-white p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500">
                    <Clock className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Avg Resolution</span>
                  </div>
                  <div className="font-heading text-2xl font-bold text-[#111827] mt-1 tabular-nums">
                    {drawerMetrics?.avgResolutionTime || '0m'}
                  </div>
                  <div className="text-[10.5px] text-gray-500 mt-0.5">
                    SLA {drawerMetrics?.slaScore ?? 100}%
                  </div>
                </div>
              </div>

              {/* 2. Quick Controls: Department, Activate/Deactivate, Reset Password */}
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 space-y-4">
                <h4 className="font-heading text-xs font-bold text-[#111827] uppercase tracking-wide flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-[#FB7336]" />
                  <span>Account Controls</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                      Department
                    </label>
                    <select
                      value={drawerMember.department}
                      onChange={(e) =>
                        handleDrawerDepartmentChange(e.target.value)
                      }
                      className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#111827] focus:border-[#FB7336] focus:outline-none cursor-pointer"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col justify-end">
                    {String(drawerMember._id) !== String(currentAdminId) ? (
                      <button
                        type="button"
                        onClick={handleDrawerToggleActive}
                        className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition-colors cursor-pointer ${
                          drawerMember.isActive
                            ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>
                          {drawerMember.isActive
                            ? 'Deactivate Account'
                            : 'Activate Account'}
                        </span>
                      </button>
                    ) : (
                      <div className="rounded-xl border border-[#E5E7EB] bg-gray-50 py-2 text-center text-[11px] font-medium text-gray-500">
                        Current Admin Session
                      </div>
                    )}
                  </div>
                </div>

                {/* Reset Password Form */}
                <form
                  onSubmit={handleResetPasswordSubmit}
                  className="pt-3 border-t border-[#E5E7EB] space-y-2"
                >
                  <label className="block text-[11px] font-semibold text-gray-500 flex items-center gap-1">
                    <KeyRound className="w-3 h-3 text-[#FB7336]" />
                    <span>Reset Team Member Password</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <input
                        type={showResetPass ? 'text' : 'password'}
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Enter new password (min 6 chars)"
                        className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-3 pr-9 py-2 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowResetPass((p) => !p)}
                        aria-label="Toggle password visibility"
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                      >
                        {showResetPass ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={resetBusy || newPassword.length < 6}
                      className="rounded-xl bg-[#111827] hover:bg-[#1F2937] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      {resetBusy ? 'Saving...' : 'Reset Password'}
                    </button>
                  </div>

                  {resetNotice && (
                    <div className="rounded-xl border border-emerald-200 bg-[#ECFDF3] px-3 py-2 flex items-center justify-between gap-2 text-xs text-emerald-800">
                      <span>
                        Updated password:{' '}
                        <strong className="font-mono">{resetNotice}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyResetPassword}
                        className="inline-flex items-center gap-1 rounded-lg bg-white border border-emerald-200 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                      >
                        {copiedReset ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </form>
              </div>

              {/* 3. What Work They Did (Recent Activity & Solved Tickets) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-heading text-xs font-bold text-[#111827] uppercase tracking-wide flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-[#FB7336]" />
                    <span>
                      Recent Activity &amp; Solved Tickets (
                      {drawerRecentWork.length})
                    </span>
                  </h4>
                  {drawerLoading && (
                    <RefreshCw className="w-3.5 h-3.5 text-[#FB7336] animate-spin" />
                  )}
                </div>

                {drawerRecentWork.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#E5E7EB] p-8 text-center text-xs text-gray-500">
                    {drawerMember.name} has not been assigned or replied to any
                    student doubts yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {drawerRecentWork.map((item) => {
                      const st =
                        STATUS_PILL_STYLES[item.status] ||
                        STATUS_PILL_STYLES.Open;
                      const displayStatus =
                        item.status === 'Resolved' ? 'Solved' : item.status;
                      const batchText =
                        item.batch || item.courseBatch || item.courseName || '—';
                      const responseText = item.callResponse || 'Yes';
                      const forwardText =
                        item.forwardedTo && item.forwardedTo !== 'None'
                          ? item.forwardedTo
                          : 'None (Handled by Me)';
                      const solutionText = item.solutionGiven?.trim();

                      return (
                        <div
                          key={item.ticketId}
                          className="rounded-xl border border-[#E5E7EB] bg-white p-4 space-y-3 hover:border-gray-300 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center flex-wrap gap-2">
                              <span className="text-[15px] font-semibold text-[#FB7336]">
                                {item.ticketCode}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${st.bg} ${st.text} ${st.border}`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${st.dot}`}
                                />
                                {displayStatus}
                              </span>
                              <span className="rounded-full border border-[#E5E7EB] bg-gray-50 px-2.5 py-0.5 text-[12px] font-medium text-slate-700">
                                {responseText}
                              </span>
                              <span className="text-[12px] text-slate-500 font-medium">
                                {formatFullDayDateTimeIST(item.timestamp)}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setDrawerMember(null);
                                onManageTicket(item.ticketId);
                              }}
                              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#EA580C] hover:underline cursor-pointer shrink-0"
                            >
                              <span>Manage</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13.5px] text-slate-700 bg-[#F9FAFB] rounded-xl p-3 border border-[#E5E7EB]/70">
                            <div>
                              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block">
                                Student Name
                              </span>
                              <span className="font-semibold text-[#111827]">
                                {item.studentName}
                              </span>
                            </div>
                            <div>
                              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block">
                                Mobile
                              </span>
                              <span className="tabular-nums">
                                {item.studentPhone || item.studentEmail || '—'}
                              </span>
                            </div>
                            <div>
                              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block">
                                Batch
                              </span>
                              <span>{batchText}</span>
                            </div>
                            <div>
                              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block">
                                Forward
                              </span>
                              <span
                                className={
                                  forwardText !== 'None (Handled by Me)'
                                    ? 'font-semibold text-[#C2410C]'
                                    : ''
                                }
                              >
                                {forwardText}
                              </span>
                            </div>
                          </div>

                          <div>
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block mb-1">
                              Student Problem
                            </span>
                            <p
                              title={item.description || item.subject}
                              className="text-[14px] font-medium text-[#111827] leading-snug line-clamp-2"
                            >
                              {item.description || item.subject}
                            </p>
                          </div>

                          <div className="pt-2 border-t border-[#E5E7EB]">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block mb-1">
                              {solutionText
                                ? 'Student Solution'
                                : item.isInternalNote
                                ? 'Latest Internal Team Note'
                                : 'Latest Solution / Activity Log'}
                            </span>
                            <p
                              title={solutionText || item.latestNote}
                              className="text-[14px] text-slate-700 leading-snug line-clamp-2"
                            >
                              {solutionText || item.latestNote}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
