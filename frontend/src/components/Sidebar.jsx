import { useEffect, useRef, useState } from 'react';
import {
  Search,
  Plus,
  X,
  ChevronDown,
  ChevronRight,
  LogOut,
  Settings,
} from 'lucide-react';
import { getInitials } from '../data/constants';
import ZinmattLogo from './ZinmattLogo';

const ALL_TICKETS_SUBLINKS = [
  { id: 'all', label: 'All Doubts' },
  { id: 'solved', label: 'Solved' },
  { id: 'pending', label: 'Pending' },
  { id: 'forwarded', label: 'Forwarded' },
];

const MY_TICKETS_SUBLINKS = [
  { id: 'all', label: 'All Logged' },
  { id: 'solved', label: 'Solved' },
  { id: 'pending', label: 'Pending' },
  { id: 'forwarded', label: 'Forwarded' },
];

const REPORTS_SUBLINKS = [
  { id: 'employee', label: 'Employee-wise Reports' },
  { id: 'daily', label: 'Daily Doubt Reports' },
  { id: 'department', label: 'Department-wise Reports' },
  { id: 'batch', label: 'Batch-wise Reports' },
  { id: 'pending', label: 'Pending & Forwarded' },
];

function getInitialOpenGroup(activeView) {
  if (activeView === 'all-tickets' || activeView === 'ticket-database') {
    return 'all-tickets';
  }
  if (activeView === 'my-tickets') return 'my-tickets';
  if (activeView === 'reports') return 'reports';
  return null;
}

export default function Sidebar({
  activeView,
  activeSubSection,
  isAdmin = false,
  currentUser,
  searchQuery,
  onSearchChange,
  onNavigate,
  onOpenCreateModal,
  onOpenSettings,
  onLogout,
  isOpen,
  onClose,
}) {
  const searchRef = useRef(null);
  const [openGroup, setOpenGroup] = useState(() =>
    getInitialOpenGroup(activeView)
  );

  useEffect(() => {
    function handleKeyDown(e) {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const isAllTicketsGroupActive =
    activeView === 'all-tickets' || activeView === 'ticket-database';

  const handleDirectSelect = (view, subSection = '') => {
    setOpenGroup(null);
    onNavigate(view, subSection);
    if (onClose) onClose();
  };

  const handleSubSelect = (groupId, view, subSection) => {
    setOpenGroup(groupId);
    onNavigate(view, subSection);
    if (onClose) onClose();
  };

  const handleAccordionToggle = (groupId, defaultView, defaultSub = '') => {
    const isGroupCurrentlyActive =
      (groupId === 'all-tickets' && isAllTicketsGroupActive) ||
      activeView === groupId;

    if (isGroupCurrentlyActive && openGroup === groupId) {
      setOpenGroup(null);
      return;
    }

    setOpenGroup(groupId);
    onNavigate(defaultView, defaultSub);
  };

  const sidebarBody = (
    <aside className="flex h-full w-[256px] flex-col bg-white border-r border-[#E5E7EB] select-none">
      {/* Top Brand */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#E5E7EB]">
        <button
          type="button"
          onClick={() =>
            handleDirectSelect(
              isAdmin ? 'overview' : 'my-tickets',
              isAdmin ? '' : 'all'
            )
          }
          className="flex items-center gap-2.5 text-left focus:outline-none cursor-pointer"
        >
          <ZinmattLogo size={32} />
          <div>
            <div className="font-heading text-[18px] font-bold text-[#111827] leading-tight">
              Zinmatt
            </div>
            <div className="text-[11.5px] font-medium text-gray-500 leading-tight">
              Support CRM
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden p-1.5 rounded-lg text-gray-500 hover:bg-gray-100"
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Search */}
      <div className="px-3.5 pt-3.5 pb-3">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Quick search..."
            className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-9 pr-8 py-2 text-xs text-gray-800 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15 transition-colors"
          />
          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-gray-400 border border-[#E5E7EB] bg-gray-50 rounded px-1.5 py-0.5 leading-none pointer-events-none">
            /
          </span>
        </div>
      </div>

      {/* Clean Collapsible Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 pb-3 space-y-1.5">
        {/* Overview Dashboard (Admin Only) */}
        {isAdmin && (
          <button
            type="button"
            onClick={() => handleDirectSelect('overview')}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[15px] font-semibold transition-all cursor-pointer ${
              activeView === 'overview'
                ? 'brand-gradient text-white shadow-xs'
                : 'text-[#111827] hover:bg-gray-50'
            }`}
          >
            <span className="truncate">Overview Dashboard</span>
          </button>
        )}

        {/* Executive-first order: My Student Doubts first for Executive */}
        {!isAdmin && (
          <div>
            <button
              type="button"
              aria-expanded={openGroup === 'my-tickets'}
              onClick={() =>
                handleAccordionToggle('my-tickets', 'my-tickets', 'all')
              }
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-[15px] font-semibold transition-all cursor-pointer ${
                activeView === 'my-tickets'
                  ? 'brand-gradient text-white shadow-xs'
                  : 'text-[#111827] hover:bg-gray-50'
              }`}
            >
              <span className="truncate">My Student Doubts</span>
              {openGroup === 'my-tickets' ? (
                <ChevronDown
                  className={`w-4 h-4 shrink-0 ${
                    activeView === 'my-tickets'
                      ? 'text-white'
                      : 'text-gray-400'
                  }`}
                />
              ) : (
                <ChevronRight
                  className={`w-4 h-4 shrink-0 ${
                    activeView === 'my-tickets'
                      ? 'text-white'
                      : 'text-gray-400'
                  }`}
                />
              )}
            </button>

            {openGroup === 'my-tickets' && (
              <div className="mt-1 ml-3.5 pl-2.5 border-l border-[#E5E7EB] space-y-0.5">
                {MY_TICKETS_SUBLINKS.map((item) => {
                  const isSubActive =
                    activeView === 'my-tickets' &&
                    (activeSubSection || 'all') === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        handleSubSelect('my-tickets', 'my-tickets', item.id)
                      }
                      className={`w-full text-left px-2.5 py-2 rounded-lg text-[14px] transition-colors flex items-center gap-2 cursor-pointer ${
                        isSubActive
                          ? 'bg-[#FFF5EE] text-[#EA580C] font-semibold'
                          : 'text-gray-700 font-medium hover:bg-gray-50 hover:text-[#111827]'
                      }`}
                    >
                      {isSubActive && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#FB7336] shrink-0" />
                      )}
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    onOpenCreateModal();
                    if (onClose) onClose();
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg text-[14px] font-semibold text-[#EA580C] hover:bg-[#FFF5EE] transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Log Student Doubt</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* All Student Doubts (Collapsible Dropdown) */}
        <div>
          <button
            type="button"
            aria-expanded={openGroup === 'all-tickets'}
            onClick={() =>
              handleAccordionToggle('all-tickets', 'all-tickets', 'all')
            }
            className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-[15px] font-semibold transition-all cursor-pointer ${
              isAllTicketsGroupActive
                ? 'brand-gradient text-white shadow-xs'
                : 'text-[#111827] hover:bg-gray-50'
            }`}
          >
            <span className="truncate">All Student Doubts</span>
            {openGroup === 'all-tickets' ? (
              <ChevronDown
                className={`w-4 h-4 shrink-0 ${
                  isAllTicketsGroupActive ? 'text-white' : 'text-gray-400'
                }`}
              />
            ) : (
              <ChevronRight
                className={`w-4 h-4 shrink-0 ${
                  isAllTicketsGroupActive ? 'text-white' : 'text-gray-400'
                }`}
              />
            )}
          </button>

          {openGroup === 'all-tickets' && (
            <div className="mt-1 ml-3.5 pl-2.5 border-l border-[#E5E7EB] space-y-0.5">
              {ALL_TICKETS_SUBLINKS.map((item) => {
                const isSubActive =
                  activeView === 'all-tickets' &&
                  (activeSubSection || 'all') === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      handleSubSelect('all-tickets', 'all-tickets', item.id)
                    }
                    className={`w-full text-left px-2.5 py-2 rounded-lg text-[14px] transition-colors flex items-center gap-2 cursor-pointer ${
                      isSubActive
                        ? 'bg-[#FFF5EE] text-[#EA580C] font-semibold'
                        : 'text-gray-700 font-medium hover:bg-gray-50 hover:text-[#111827]'
                    }`}
                  >
                    {isSubActive && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#FB7336] shrink-0" />
                    )}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* My Tickets (Admin position — Collapsible Dropdown) */}
        {isAdmin && (
          <div>
            <button
              type="button"
              aria-expanded={openGroup === 'my-tickets'}
              onClick={() =>
                handleAccordionToggle('my-tickets', 'my-tickets', 'all')
              }
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-[15px] font-semibold transition-all cursor-pointer ${
                activeView === 'my-tickets'
                  ? 'brand-gradient text-white shadow-xs'
                  : 'text-[#111827] hover:bg-gray-50'
              }`}
            >
              <span className="truncate">My Student Doubts</span>
              {openGroup === 'my-tickets' ? (
                <ChevronDown
                  className={`w-4 h-4 shrink-0 ${
                    activeView === 'my-tickets'
                      ? 'text-white'
                      : 'text-gray-400'
                  }`}
                />
              ) : (
                <ChevronRight
                  className={`w-4 h-4 shrink-0 ${
                    activeView === 'my-tickets'
                      ? 'text-white'
                      : 'text-gray-400'
                  }`}
                />
              )}
            </button>

            {openGroup === 'my-tickets' && (
              <div className="mt-1 ml-3.5 pl-2.5 border-l border-[#E5E7EB] space-y-0.5">
                {MY_TICKETS_SUBLINKS.map((item) => {
                  const isSubActive =
                    activeView === 'my-tickets' &&
                    (activeSubSection || 'all') === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        handleSubSelect('my-tickets', 'my-tickets', item.id)
                      }
                      className={`w-full text-left px-2.5 py-2 rounded-lg text-[14px] transition-colors flex items-center gap-2 cursor-pointer ${
                        isSubActive
                          ? 'bg-[#FFF5EE] text-[#EA580C] font-semibold'
                          : 'text-gray-700 font-medium hover:bg-gray-50 hover:text-[#111827]'
                      }`}
                    >
                      {isSubActive && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#FB7336] shrink-0" />
                      )}
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    onOpenCreateModal();
                    if (onClose) onClose();
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg text-[14px] font-semibold text-[#EA580C] hover:bg-[#FFF5EE] transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Log Student Doubt</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Reports (Admin Only — Collapsible Dropdown) */}
        {isAdmin && (
          <div>
            <button
              type="button"
              aria-expanded={openGroup === 'reports'}
              onClick={() =>
                handleAccordionToggle('reports', 'reports', 'employee')
              }
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-[15px] font-semibold transition-all cursor-pointer ${
                activeView === 'reports'
                  ? 'brand-gradient text-white shadow-xs'
                  : 'text-[#111827] hover:bg-gray-50'
              }`}
            >
              <span className="truncate">Reports</span>
              {openGroup === 'reports' ? (
                <ChevronDown
                  className={`w-4 h-4 shrink-0 ${
                    activeView === 'reports' ? 'text-white' : 'text-gray-400'
                  }`}
                />
              ) : (
                <ChevronRight
                  className={`w-4 h-4 shrink-0 ${
                    activeView === 'reports' ? 'text-white' : 'text-gray-400'
                  }`}
                />
              )}
            </button>

            {openGroup === 'reports' && (
              <div className="mt-1 ml-3.5 pl-2.5 border-l border-[#E5E7EB] space-y-0.5">
                {REPORTS_SUBLINKS.map((item) => {
                  const isSubActive =
                    activeView === 'reports' &&
                    (activeSubSection || 'employee') === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        handleSubSelect('reports', 'reports', item.id)
                      }
                      className={`w-full text-left px-2.5 py-2 rounded-lg text-[14px] transition-colors flex items-center gap-2 cursor-pointer ${
                        isSubActive
                          ? 'bg-[#FFF5EE] text-[#EA580C] font-semibold'
                          : 'text-gray-700 font-medium hover:bg-gray-50 hover:text-[#111827]'
                      }`}
                    >
                      {isSubActive && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#FB7336] shrink-0" />
                      )}
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Team (Admin Only — Direct Single-Click) */}
        {isAdmin && (
          <button
            type="button"
            onClick={() => handleDirectSelect('team')}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[15px] font-semibold transition-all cursor-pointer ${
              activeView === 'team'
                ? 'brand-gradient text-white shadow-xs'
                : 'text-[#111827] hover:bg-gray-50'
            }`}
          >
            <span className="truncate">Team</span>
          </button>
        )}
      </nav>

      {/* Bottom Logged-in Profile Card (opens Account & Security Settings) + Logout Button */}
      <div className="p-3 border-t border-[#E5E7EB] space-y-2">
        <button
          type="button"
          onClick={() => {
            if (onClose) onClose();
            if (onOpenSettings) onOpenSettings();
          }}
          title="Account & Security Settings"
          className="w-full rounded-xl border border-[#E5E7EB] bg-white hover:bg-gray-50 p-2.5 text-left transition-all cursor-pointer flex items-center gap-2.5 text-[#111827]"
        >
          <div className="h-8 w-8 rounded-full bg-[#111827] text-white flex items-center justify-center text-xs font-bold shrink-0">
            {getInitials(currentUser?.name)}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="text-[13px] font-semibold truncate">
              {currentUser?.name || (isAdmin ? 'HOD' : 'Executive')}
            </div>
            <div className="text-[11px] text-gray-500 truncate mt-0.5">
              {isAdmin ? 'HOD' : currentUser?.department || 'Support Team'}
            </div>
          </div>
          <Settings className="w-3.5 h-3.5 text-gray-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => {
            if (onClose) onClose();
            if (onLogout) onLogout();
          }}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-red-50 hover:text-red-600 hover:border-red-200 py-2 text-[13px] font-semibold text-gray-700 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block shrink-0 h-screen sticky top-0">
        {sidebarBody}
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/25 backdrop-blur-[1px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full shadow-xl">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
