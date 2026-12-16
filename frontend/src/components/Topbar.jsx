import { useEffect, useRef, useState } from 'react';
import {
  Menu,
  Plus,
  Bell,
  Settings,
  AlertCircle,
  Clock,
  RefreshCw,
  LogOut,
  Users,
} from 'lucide-react';
import { getAvatarColors, getInitials } from '../data/constants';

const VIEW_META = {
  overview: {
    breadcrumb: 'Overview & Student Doubts',
    title: 'Overview & Student Doubts',
  },
  'all-tickets': {
    breadcrumb: 'All Student Doubts',
    title: 'All Student Doubts',
  },
  'ticket-database': {
    breadcrumb: 'Student Doubts Database',
    title: 'Student Doubts Database',
  },
  'my-tickets': {
    breadcrumb: "Today's Work",
    title: "Today's Work",
  },
  'my-progress': {
    breadcrumb: 'My Progress',
    title: 'My Progress',
  },
  reports: {
    breadcrumb: 'Reports',
    title: 'Reports',
  },
  team: {
    breadcrumb: 'Team & HOD',
    title: 'Team & HOD',
  },
  'hod-hierarchy': {
    breadcrumb: 'Team & HOD',
    title: 'Team & HOD',
  },
};

export default function Topbar({
  activeView,
  viewingMember = null,
  currentUser,
  teamMembers = [],
  tickets = [],
  loading,
  onRefresh,
  onOpenMobileMenu,
  onOpenCreateModal,
  onOpenSettings,
  onNavigate,
  onSelectTicket,
  onLogout,
}) {
  const [showNotif, setShowNotif] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotif(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfileMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isAdmin = currentUser?.role === 'ADMIN';
  const baseMeta = VIEW_META[activeView] || VIEW_META.overview;
  const meta =
    activeView === 'my-progress' && viewingMember
      ? {
          breadcrumb: `Team & HOD > ${viewingMember.name} — My Progress`,
          title: `${viewingMember.name} — My Progress`,
        }
      : activeView === 'my-tickets' && viewingMember
      ? {
          breadcrumb: `Team & HOD > ${viewingMember.name} — Today's Work`,
          title: `${viewingMember.name} — Today's Work`,
        }
      : (activeView === 'all-tickets' || activeView === 'ticket-database') &&
        viewingMember
      ? {
          breadcrumb: `Team & HOD > ${viewingMember.name} — All Student Doubts`,
          title: `${viewingMember.name} — All Student Doubts`,
        }
      : activeView === 'team' || activeView === 'hod-hierarchy'
      ? {
          breadcrumb: 'Team & HOD',
          title: 'Team & HOD',
        }
      : !isAdmin && activeView === 'my-tickets'
      ? { breadcrumb: "Today's Work", title: "Today's Work" }
      : baseMeta;
  const activeMembers = [];
  const seenKeys = new Set();
  for (const member of teamMembers) {
    if (!member || member.isActive === false) continue;
    const key = String(member._id || member.id || member.email || '');
    if (!key || seenKeys.has(key)) continue;
    seenKeys.add(key);
    activeMembers.push(member);
  }
  const previewMembers = activeMembers.slice(0, 3);
  const remainingActiveCount = Math.max(
    0,
    activeMembers.length - previewMembers.length
  );

  const alerts = tickets
    .filter((t) => t.status === 'Overdue' || t.status === 'Open')
    .slice(0, 4);

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-[#E5E7EB]">
      <div className="flex flex-wrap items-center justify-between gap-3 px-2.5 sm:px-3 py-3">
        {/* Left: Mobile Menu + Breadcrumb & Arial Bold Page Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-lg border border-[#E5E7EB] text-gray-600 hover:bg-gray-50 cursor-pointer"
            aria-label="Open menu"
          >
            <Menu className="w-4 h-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
              <span>Zinmatt Support CRM</span>
              <span className="text-gray-300">&gt;</span>
              <span className="text-gray-800 font-medium">
                {meta.breadcrumb}
              </span>
            </div>
            <h1 className="font-heading text-lg sm:text-[20px] font-bold text-[#111827] leading-tight truncate">
              {meta.title}
            </h1>
          </div>
        </div>

        {/* Right: Team Avatars, + Create New Ticket, Filter, Bell, Settings, Logged-in User Badge */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Real Active Team Avatars (Admin) */}
          {isAdmin && activeMembers.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('team', 'team')}
              title={`${activeMembers.length} active team member${
                activeMembers.length !== 1 ? 's' : ''
              }`}
              className="hidden xl:flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer"
            >
              <div className="flex items-center -space-x-2">
                {previewMembers.map((member) => {
                  const av = getAvatarColors(member.email || member.name);
                  return (
                    <span
                      key={member._id || member.id}
                      title={`${member.name}${
                        member.department ? ` (${member.department})` : ''
                      }`}
                      style={{ backgroundColor: av.bg, color: av.text }}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-[10px] font-bold shadow-xs"
                    >
                      {getInitials(member.name)}
                    </span>
                  );
                })}
              </div>
              {remainingActiveCount > 0 ? (
                <span className="rounded-full bg-gray-100 border border-[#E5E7EB] px-2 py-0.5 text-[11px] font-semibold text-gray-700 tabular-nums">
                  +{remainingActiveCount} active
                </span>
              ) : (
                <span className="rounded-full bg-gray-100 border border-[#E5E7EB] px-2 py-0.5 text-[11px] font-semibold text-gray-700 tabular-nums">
                  {activeMembers.length} active
                </span>
              )}
            </button>
          )}

          {/* Primary Gradient CTA */}
          {onOpenCreateModal && (
            <button
              type="button"
              onClick={onOpenCreateModal}
              className="brand-gradient brand-gradient-hover inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span className="hidden sm:inline">Log Student Doubt</span>
              <span className="sm:hidden">Log Doubt</span>
            </button>
          )}

          {/* Refresh */}
          <button
            type="button"
            onClick={onRefresh}
            title="Sync with MongoDB"
            aria-label="Sync with MongoDB"
            className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-gray-600 hover:bg-gray-50 transition-colors cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                loading ? 'animate-spin text-[#FB7336]' : ''
              }`}
            />
          </button>

          {/* Notification Bell */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setShowNotif((prev) => !prev);
                setShowProfileMenu(false);
              }}
              aria-label="Notifications"
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-gray-600 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {alerts.length > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#FB7336] ring-2 ring-white" />
              )}
            </button>

            {showNotif && (
              <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#E5E7EB] bg-white shadow-xl z-50 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-[#E5E7EB]">
                  <span className="font-heading text-xs font-bold text-[#111827]">
                    Live Ticket Alerts
                  </span>
                  <span className="text-[11px] font-semibold text-[#EA580C]">
                    {alerts.length} active
                  </span>
                </div>
                <div className="divide-y divide-[#E5E7EB] max-h-72 overflow-y-auto">
                  {alerts.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-gray-500">
                      No urgent alerts right now.
                    </div>
                  ) : (
                    alerts.map((t) => (
                      <button
                        key={t._id}
                        type="button"
                        onClick={() => {
                          onSelectTicket(t._id);
                          setShowNotif(false);
                        }}
                        className="w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors flex items-start gap-2.5 cursor-pointer"
                      >
                        {t.status === 'Overdue' ? (
                          <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                        ) : (
                          <Clock className="w-4 h-4 text-[#FB7336] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[#111827] truncate">
                            {t.ticketCode} &middot; {t.studentName}
                          </div>
                          <div className="text-[11px] text-gray-500 truncate mt-0.5">
                            {t.subject}
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Account & Security Settings Gear */}
          <button
            type="button"
            onClick={() => {
              setShowNotif(false);
              setShowProfileMenu(false);
              if (onOpenSettings) onOpenSettings();
            }}
            title="Account & Security Settings"
            aria-label="Account & Security Settings"
            className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-gray-600 hover:bg-gray-50 transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          <div className="hidden sm:block h-6 w-px bg-[#E5E7EB]" />

          {/* Logged-in User / HOD Profile Dropdown */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => {
                setShowProfileMenu((prev) => !prev);
                setShowNotif(false);
              }}
              className="flex items-center gap-2 rounded-xl px-1.5 py-1 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <div className="h-8 w-8 rounded-full bg-[#111827] text-white flex items-center justify-center text-xs font-bold shrink-0">
                {getInitials(currentUser?.name)}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <div className="text-xs font-semibold text-[#111827]">
                  {currentUser?.name}
                </div>
                <div className="text-[10.5px] text-gray-500">
                  {currentUser?.role === 'ADMIN'
                    ? 'HOD'
                    : currentUser?.department}
                </div>
              </div>
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#E5E7EB] bg-white shadow-xl z-50 p-1.5 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowProfileMenu(false);
                    if (onOpenSettings) onOpenSettings();
                  }}
                  className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-[#FB7336]" />
                  <span>Account &amp; Security</span>
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('team', 'team');
                      setShowProfileMenu(false);
                    }}
                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5 text-[#FB7336]" />
                    <span>Team &amp; HOD</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowProfileMenu(false);
                    if (onLogout) onLogout();
                  }}
                  className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
