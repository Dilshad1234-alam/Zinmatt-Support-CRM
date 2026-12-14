import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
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
import ReportsView from '../pages/ReportsView';
import HodHierarchyView from '../pages/HodHierarchyView';

export default function CrmWorkspaceShell({
  initialView = 'overview',
  initialSubSection = '',
}) {
  const { user, logout, updateProfile } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const resolvedInitialView =
    !isAdmin && initialView === 'overview' ? 'my-tickets' : initialView;
  const resolvedInitialSub =
    !isAdmin && initialView === 'overview' ? 'all' : initialSubSection;

  const [activeView, setActiveView] = useState(resolvedInitialView);
  const [activeSubSection, setActiveSubSection] = useState(resolvedInitialSub);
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

  const effectiveView =
    !isAdmin && activeView === 'overview' ? 'my-tickets' : activeView;

  return (
    <div className="min-h-screen bg-white text-[#111827] flex">
      {/* Persistent Left Sidebar */}
      <Sidebar
        activeView={effectiveView}
        activeSubSection={activeSubSection}
        isAdmin={isAdmin}
        currentUser={user}
        searchQuery={globalSearch}
        onSearchChange={handleGlobalSearch}
        onNavigate={handleNavigate}
        onOpenCreateModal={openCreateModalFresh}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onLogout={logout}
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      {/* Right Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col bg-white">
        <Topbar
          activeView={effectiveView}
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
          onLogout={logout}
        />

        <main className="flex-1 px-2.5 sm:px-3 py-4 w-full">
          {effectiveView === 'overview' && isAdmin && (
            <OverviewDashboard
              tickets={tickets}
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
              activeTab={activeSubSection || 'all'}
              onChangeTab={(tab) => setActiveSubSection(tab)}
              globalSearch={globalSearch}
              onOpenCreateModal={openCreateModalFresh}
              onSelectTicket={(id) => setSelectedTicketId(id)}
              onOpenFullQueue={() => handleNavigate('all-tickets', 'all')}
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
              currentAdminId={user?._id || user?.id}
              onCreateMember={handleCreateTeamMember}
              onUpdateUser={handleUpdateUser}
              onResetPassword={handleResetMemberPassword}
              onManageTicket={(id) => setSelectedTicketId(id)}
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
        onClose={() => setSelectedTicketId(null)}
        onUpdateTicket={handleUpdateTicket}
        onAddNewForStudent={handleAddNewForStudent}
        onSelectTicket={(id) => setSelectedTicketId(id)}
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
