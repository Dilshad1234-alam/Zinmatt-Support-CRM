import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  buildMobileCountMap,
  normalizeMobileKey,
} from '../data/constants';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import TicketDetailDrawer from './TicketDetailDrawer';
import LogDoubtModal from './LogDoubtModal';
import AccountSettingsModal from './AccountSettingsModal';
import TeamManagementView from './TeamManagementView';
import OverviewDashboard from '../pages/OverviewDashboard';
import AllTicketsView from '../pages/AllTicketsView';
import TicketDatabaseView from '../pages/TicketDatabaseView';
import MyTicketsView from '../pages/MyTicketsView';
import MyProgressView from '../pages/MyProgressView';
import ReportsView from '../pages/ReportsView';
import HodHierarchyView from '../pages/HodHierarchyView';

const ADMIN_ALLOWED_VIEWS = new Set([
  'overview',
  'all-tickets',
  'ticket-database',
  'reports',
  'team',
  'hod-hierarchy',
  'my-tickets',
  'my-progress',
]);

const EXEC_ALLOWED_VIEWS = new Set([
  'my-tickets',
  'my-progress',
  'all-tickets',
  'ticket-database',
]);

function readInitialNavState({
  searchParams,
  storageKey,
  isAdmin,
  defaultView,
  defaultSub,
}) {
  let view = searchParams.get('view') || '';
  let sub = searchParams.get('sub') || '';
  let memberId = searchParams.get('member') || '';

  if (!view && storageKey) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
      if (saved && typeof saved === 'object') {
        view = saved.view || '';
        sub = saved.sub || '';
        memberId = saved.memberId || '';
      }
    } catch {
      // ignore storage errors
    }
  }

  const allowed = isAdmin ? ADMIN_ALLOWED_VIEWS : EXEC_ALLOWED_VIEWS;
  if (!view || !allowed.has(view)) {
    return { view: defaultView, sub: defaultSub, memberId: '' };
  }
  if (
    isAdmin &&
    (view === 'my-tickets' || view === 'my-progress') &&
    !memberId
  ) {
    return { view: 'overview', sub: '', memberId: '' };
  }
  if (!isAdmin) {
    memberId = '';
  }
  return { view, sub, memberId };
}

export default function CrmWorkspaceShell({
  initialView = 'overview',
  initialSubSection = '',
}) {
  const { user, logout, updateProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const isAdmin = user?.role === 'ADMIN';
  const navStorageKey = `zinmatt_active_nav_${user?._id || user?.id || (isAdmin ? 'admin' : 'exec')}`;

  const defaultView =
    !isAdmin && initialView === 'overview' ? 'my-tickets' : initialView;
  const defaultSub =
    !isAdmin && initialView === 'overview' ? 'all' : initialSubSection;

  const initialNav = useMemo(
    () =>
      readInitialNavState({
        searchParams,
        storageKey: navStorageKey,
        isAdmin,
        defaultView,
        defaultSub,
      }),
    // Only compute once on mount for the current user session
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [activeView, setActiveView] = useState(initialNav.view);
  const [activeSubSection, setActiveSubSection] = useState(initialNav.sub);
  const [portalMemberId, setPortalMemberId] = useState(initialNav.memberId);
  const [cachedPortalMember, setCachedPortalMember] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live MongoDB state
  const [tickets, setTickets] = useState([]);
  const [users, setUsers] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);

  // Shared UI filters
  const [globalSearch, setGlobalSearch] = useState('');
  const [allTicketsExecFilter, setAllTicketsExecFilter] = useState('ALL');
  const [showAllTicketsExtraFilters, setShowAllTicketsExtraFilters] =
    useState(false);

  // Drawer, Modal, Settings, Admin Queue Inspector, Toast
  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [prefillStudent, setPrefillStudent] = useState(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [inspectedMember, setInspectedMember] = useState(null);
  const [inspectedTickets, setInspectedTickets] = useState([]);
  const [toastMessage, setToastMessage] = useState('');

  // Persist current view, sub-section, and member portal preview across page refreshes
  useEffect(() => {
    const isMemberPreviewView =
      activeView === 'my-tickets' || activeView === 'my-progress';
    const nextParams = new URLSearchParams();
    if (activeView) nextParams.set('view', activeView);
    if (activeSubSection) nextParams.set('sub', activeSubSection);
    if (isAdmin && isMemberPreviewView && portalMemberId) {
      nextParams.set('member', portalMemberId);
    }

    if (nextParams.toString() !== searchParams.toString()) {
      setSearchParams(nextParams, { replace: true });
    }

    try {
      sessionStorage.setItem(
        navStorageKey,
        JSON.stringify({
          view: activeView,
          sub: activeSubSection,
          memberId: isAdmin && isMemberPreviewView ? portalMemberId : '',
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [
    activeView,
    activeSubSection,
    portalMemberId,
    isAdmin,
    navStorageKey,
    searchParams,
    setSearchParams,
  ]);

  const portalMember = useMemo(() => {
    if (!isAdmin || !portalMemberId) return null;
    const found = users.find(
      (u) => String(u._id || u.id) === String(portalMemberId)
    );
    if (found) return found;
    if (
      cachedPortalMember &&
      String(cachedPortalMember._id || cachedPortalMember.id) ===
        String(portalMemberId)
    ) {
      return cachedPortalMember;
    }
    return null;
  }, [isAdmin, portalMemberId, users, cachedPortalMember]);

  const handleLogout = () => {
    try {
      sessionStorage.removeItem(navStorageKey);
    } catch {
      // ignore
    }
    logout();
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    window.clearTimeout(window.__zinmattToastTimer);
    window.__zinmattToastTimer = window.setTimeout(() => {
      setToastMessage('');
    }, 3000);
  };

  const fetchData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      if (isAdmin) {
        const [ticketsRes, usersRes] = await Promise.all([
          api.getAllTickets(),
          api.getAdminUsers(),
        ]);
        setTickets(ticketsRes.tickets || []);
        setUsers(usersRes.users || []);
        setAdmins(usersRes.admins || []);
      } else {
        // EXECUTIVE: strictly scoped to own assigned doubts + unassigned doubts in own department
        const [myRes, deptRes, execRes] = await Promise.all([
          api.getMyTickets(),
          api.getDepartmentQueue(),
          api.getExecutives().catch(() => ({ executives: [] })),
        ]);
        const myList = myRes.tickets || [];
        const deptList = deptRes.tickets || [];
        const seen = new Set(myList.map((t) => t._id));
        const merged = [
          ...myList,
          ...deptList.filter((t) => !seen.has(t._id)),
        ];
        setTickets(merged);
        setUsers(
          execRes?.executives?.length
            ? execRes.executives
            : user
            ? [user]
            : []
        );
      }
    } catch (err) {
      showToast(err.message || 'Failed to sync with server.');
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t._id === selectedTicketId) || null,
    [tickets, selectedTicketId]
  );

  const mobileCountMap = useMemo(() => buildMobileCountMap(tickets), [tickets]);

  const selectedTicketRepeatCount = selectedTicket
    ? mobileCountMap.get(normalizeMobileKey(selectedTicket.studentPhone)) || 0
    : 0;

  const handleNavigate = (view, subSection = '') => {
    if (
      !isAdmin &&
      (view === 'overview' ||
        view === 'reports' ||
        view === 'team' ||
        view === 'hod-hierarchy')
    ) {
      setActiveView('my-tickets');
      setActiveSubSection('all');
      return;
    }
    if (
      isAdmin &&
      (view === 'my-tickets' || view === 'my-progress') &&
      !portalMemberId
    ) {
      setActiveView('overview');
      setActiveSubSection('');
      return;
    }
    if (view !== 'my-tickets' && view !== 'my-progress') {
      setPortalMemberId('');
      setCachedPortalMember(null);
    }
    setActiveView(view);
    setActiveSubSection(subSection);

    if (view === 'all-tickets') {
      if (subSection === 'filters' || subSection === 'executive') {
        setShowAllTicketsExtraFilters(true);
      } else {
        setShowAllTicketsExtraFilters(false);
      }
      if (subSection === '') {
        setAllTicketsExecFilter('ALL');
      }
    } else if (view !== 'ticket-database') {
      setShowAllTicketsExtraFilters(false);
    }
  };

  const handleGlobalSearch = (val) => {
    setGlobalSearch(val);
    if (
      val.trim() &&
      (activeView === 'reports' || activeView === 'hod-hierarchy')
    ) {
      setActiveView('all-tickets');
      setActiveSubSection('');
    }
  };

  const handleTopbarFilter = () => {
    if (activeView === 'all-tickets') {
      setShowAllTicketsExtraFilters((prev) => !prev);
    } else if (activeView !== 'ticket-database') {
      setActiveView('all-tickets');
      setActiveSubSection('filters');
      setShowAllTicketsExtraFilters(true);
    }
  };

  const openCreateModalFresh = () => {
    setPrefillStudent(null);
    setIsCreateModalOpen(true);
  };

  const handleAddNewForStudent = (studentData) => {
    setSelectedTicketId(null);
    setPrefillStudent(studentData);
    setIsCreateModalOpen(true);
  };

  const handleCreateTicket = async (payload) => {
    const { ticket } = await api.createTicket(payload);
    await fetchData();
    setPrefillStudent(null);
    showToast(`Doubt ${ticket.ticketCode} logged successfully.`);
  };

  const handleClaimTicket = async (ticketId) => {
    try {
      const { ticket } = await api.claimTicket(ticketId);
      await fetchData();
      setSelectedTicketId(ticket._id);
      showToast(`Claimed ${ticket.ticketCode} into your queue.`);
    } catch (err) {
      showToast(err.message || 'Could not claim doubt.');
    }
  };

  const handleReassignTicket = async (ticketId, targetUserId) => {
    try {
      await api.assignTicket(ticketId, targetUserId);
      await fetchData();
      if (inspectedMember) {
        const res = await api.getAdminUserTickets(inspectedMember._id);
        setInspectedTickets(res.tickets || []);
      }
      showToast('Executive assignment updated.');
    } catch (err) {
      showToast(err.message || 'Could not assign ticket.');
    }
  };

  const handleUpdateTicket = async (ticketId, payload) => {
    await api.updateTicket(ticketId, payload);
    await fetchData();
    if (inspectedMember) {
      const res = await api.getAdminUserTickets(inspectedMember._id);
      setInspectedTickets(res.tickets || []);
    }
    showToast('Student doubt updated successfully.');
  };

  const handleChangeStatus = async (ticketId, nextStatus) => {
    try {
      await api.updateTicketStatus(ticketId, nextStatus);
      await fetchData();
      if (inspectedMember) {
        const res = await api.getAdminUserTickets(inspectedMember._id);
        setInspectedTickets(res.tickets || []);
      }
      showToast(`Ticket marked as ${nextStatus}.`);
    } catch (err) {
      showToast(err.message || 'Could not update ticket status.');
    }
  };

  const handleBulkStatusChange = async (ticketIds, nextStatus) => {
    try {
      await Promise.all(
        ticketIds.map((id) => api.updateTicketStatus(id, nextStatus))
      );
      await fetchData();
      showToast(
        `Updated ${ticketIds.length} ticket${
          ticketIds.length > 1 ? 's' : ''
        } to ${nextStatus}.`
      );
    } catch (err) {
      showToast(err.message || 'Bulk update partially failed.');
    }
  };

  const handleCreateTeamMember = async (payload) => {
    const res = await api.createAdminUser(payload);
    await fetchData();
    showToast(
      res.user.role === 'ADMIN'
        ? `Created Admin / HOD account for ${res.user.name}.`
        : `Created account for ${res.user.name}.`
    );
    return res;
  };

  const handleSaveProfile = async (payload) => {
    const res = await updateProfile(payload);
    if (isAdmin) {
      await fetchData();
    }
    showToast(res?.message || 'Account settings updated.');
    return res;
  };

  const handleResetMemberPassword = async (userId, password) => {
    const res = await api.resetAdminUserPassword(userId, password);
    showToast(res.message || 'Password updated.');
    return res;
  };

  const handleUpdateUser = async (userId, payload) => {
    try {
      await api.updateAdminUser(userId, payload);
      await fetchData();
      showToast('Team member updated.');
    } catch (err) {
      showToast(err.message || 'Could not update user.');
    }
  };

  const handleInspectUserQueue = async (userId) => {
    if (!isAdmin) return;
    try {
      const res = await api.getAdminUserTickets(userId);
      setInspectedMember(res.user);
      setInspectedTickets(res.tickets || []);
    } catch (err) {
      showToast(err.message || 'Could not load member queue.');
    }
  };

  const handleOpenMemberPortal = (member) => {
    if (!isAdmin || !member) return;
    const id = String(member._id || member.id || '');
    setPortalMemberId(id);
    setCachedPortalMember(member);
    setActiveView('my-tickets');
    setActiveSubSection('all');
  };

  const handleExitMemberPortal = () => {
    setPortalMemberId('');
    setCachedPortalMember(null);
    setActiveView('team');
    setActiveSubSection('team');
  };

  const hasMemberPreview = isAdmin && Boolean(portalMemberId);
  const effectiveView =
    !isAdmin && activeView === 'overview'
      ? 'my-tickets'
      : isAdmin &&
        (activeView === 'my-tickets' || activeView === 'my-progress') &&
        !hasMemberPreview
      ? 'overview'
      : activeView;

  return (
    <div className="min-h-screen bg-white text-[#111827] flex">
      {/* Persistent Left Sidebar */}
      <Sidebar
        activeView={hasMemberPreview ? 'team' : effectiveView}
        activeSubSection={hasMemberPreview ? 'team' : activeSubSection}
        isAdmin={isAdmin}
        currentUser={user}
        searchQuery={globalSearch}
        onSearchChange={handleGlobalSearch}
        onNavigate={handleNavigate}
        onOpenCreateModal={openCreateModalFresh}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onLogout={handleLogout}
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      {/* Right Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col bg-white">
        <Topbar
          activeView={effectiveView}
          activeSubSection={activeSubSection}
          viewingMember={portalMember}
          currentUser={user}
          teamMembers={users.filter((u) => u.isActive !== false)}
          tickets={tickets}
          loading={loading}
          onRefresh={fetchData}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenCreateModal={openCreateModalFresh}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onToggleFilter={handleTopbarFilter}
          onNavigate={handleNavigate}
          onSelectTicket={(id) => setSelectedTicketId(id)}
          onLogout={handleLogout}
        />

        <main className="flex-1 px-2.5 sm:px-3 py-4 w-full">
          {effectiveView === 'overview' && isAdmin && (
            <OverviewDashboard
              tickets={tickets}
              teamMembers={users}
              currentUser={user}
              globalSearch={globalSearch}
              onManageTicket={(id) => setSelectedTicketId(id)}
              onClaimTicket={handleClaimTicket}
            />
          )}

          {effectiveView === 'all-tickets' && (
            <AllTicketsView
              tickets={tickets}
              teamMembers={users}
              currentUser={user}
              activeFilterTab={activeSubSection || 'all'}
              onChangeFilterTab={(tab) => setActiveSubSection(tab)}
              globalSearch={globalSearch}
              executiveFilter={allTicketsExecFilter}
              onExecutiveFilterChange={setAllTicketsExecFilter}
              showExtraFilters={showAllTicketsExtraFilters}
              onToggleExtraFilters={() =>
                setShowAllTicketsExtraFilters((prev) => !prev)
              }
              onOpenTicketDatabase={() =>
                handleNavigate('ticket-database', 'ticket-database')
              }
              onReassignTicket={handleReassignTicket}
              onChangeStatus={handleChangeStatus}
              onClaimTicket={handleClaimTicket}
              onManageTicket={(id) => setSelectedTicketId(id)}
            />
          )}

          {effectiveView === 'ticket-database' && (
            <TicketDatabaseView
              tickets={tickets}
              teamMembers={users}
              globalSearch={globalSearch}
              onBulkStatusChange={handleBulkStatusChange}
              onManageTicket={(id) => setSelectedTicketId(id)}
            />
          )}

          {effectiveView === 'my-tickets' && (
            <MyTicketsView
              tickets={tickets}
              currentUser={user}
              viewingMember={portalMember}
              onExitMemberPortal={handleExitMemberPortal}
              onOpenMemberProgress={() => {
                setActiveView('my-progress');
                setActiveSubSection('');
              }}
              activeTab={activeSubSection || 'all'}
              onChangeTab={(tab) => setActiveSubSection(tab)}
              globalSearch={globalSearch}
              onOpenCreateModal={openCreateModalFresh}
              onSelectTicket={(id) => setSelectedTicketId(id)}
              onOpenFullQueue={() => {
                setPortalMemberId('');
                setCachedPortalMember(null);
                handleNavigate('all-tickets', 'all');
              }}
            />
          )}

          {effectiveView === 'my-progress' && (
            <MyProgressView
              tickets={tickets}
              currentUser={user}
              viewingMember={portalMember}
              onExitMemberPortal={handleExitMemberPortal}
              onOpenTodaysWork={() => {
                setActiveView('my-tickets');
                setActiveSubSection('all');
              }}
              onSelectTicket={(id) => setSelectedTicketId(id)}
            />
          )}

          {effectiveView === 'reports' && isAdmin && (
            <ReportsView
              tickets={tickets}
              users={users}
              activeTab={activeSubSection || 'employee'}
              onChangeTab={(tab) => setActiveSubSection(tab)}
              onManageTicket={(id) => setSelectedTicketId(id)}
            />
          )}

          {effectiveView === 'team' && isAdmin && (
            <TeamManagementView
              users={users}
              admins={admins}
              activeSubTab={activeSubSection === 'hod' ? 'hod' : 'team'}
              currentAdminId={user?._id || user?.id}
              onCreateMember={handleCreateTeamMember}
              onUpdateUser={handleUpdateUser}
              onResetPassword={handleResetMemberPassword}
              onManageTicket={(id) => setSelectedTicketId(id)}
              onOpenMemberPortal={handleOpenMemberPortal}
            />
          )}

          {effectiveView === 'hod-hierarchy' && isAdmin && (
            <HodHierarchyView
              tickets={tickets}
              users={users}
              currentUser={user}
              onUpdateUser={handleUpdateUser}
              onInspectUserQueue={handleInspectUserQueue}
              inspectedMember={inspectedMember}
              inspectedTickets={inspectedTickets}
              onClearInspected={() => {
                setInspectedMember(null);
                setInspectedTickets([]);
              }}
              onManageTicket={(id) => setSelectedTicketId(id)}
            />
          )}
        </main>
      </div>

      {/* Ticket Detail / Manage Slide-Over Drawer */}
      <TicketDetailDrawer
        ticket={selectedTicket}
        teamMembers={users}
        repeatCount={selectedTicketRepeatCount}
        onClose={() => setSelectedTicketId(null)}
        onUpdateTicket={handleUpdateTicket}
        onAddNewForStudent={handleAddNewForStudent}
        onSelectTicket={(id) => setSelectedTicketId(id)}
        onNotify={showToast}
      />

      {/* Create New Ticket / Log Student Doubt Modal */}
      <LogDoubtModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setPrefillStudent(null);
        }}
        currentUser={user}
        teamMembers={users}
        prefillStudent={prefillStudent}
        onSubmitDoubt={handleCreateTicket}
      />

      {/* Account & Security Settings Modal */}
      <AccountSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        currentUser={user}
        onSaveProfile={handleSaveProfile}
      />

      {/* Live Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#111827] shadow-lg"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
