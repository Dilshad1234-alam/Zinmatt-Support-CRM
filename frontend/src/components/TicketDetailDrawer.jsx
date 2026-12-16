import { useEffect, useState } from 'react';
import {
  X,
  CheckCircle2,
  Save,
  Phone,
  Copy,
  Check,
  Plus,
  History,
  UserCheck,
  RefreshCw,
} from 'lucide-react';
import api from '../services/api';
import {
  DEPARTMENTS,
  STATUSES,
  STATUS_PILL_STYLES,
  formatFullDayDateTimeIST,
  getTicketBatchLabel,
  getTicketForwardLabel,
  getTicketResponseLabel,
  getTicketSolutionText,
  getTicketSourceRole,
  isSolvedStatus,
} from '../data/constants';

const DRAWER_RESPONSES = [
  'Yes',
  'No',
  'Call Back Later',
  'Not Reachable',
  'Busy',
  'Wrong Number',
];

export default function TicketDetailDrawer({
  ticket,
  teamMembers = [],
  repeatCount = 0,
  onClose,
  onUpdateTicket,
  onAddNewForStudent,
  onSelectTicket,
  onNotify,
}) {
  const [form, setForm] = useState({
    studentName: '',
    studentPhone: '',
    batch: '',
    callResponse: 'Yes',
    status: 'Solved',
    forward: 'NONE',
    description: '',
    solutionGiven: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Full Student Doubt History timeline (matched by mobile number)
  const [historyTickets, setHistoryTickets] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const executiveMembers = teamMembers.filter(
    (m) =>
      m.isActive !== false &&
      String(m.role || '').toUpperCase() !== 'ADMIN'
  );

  useEffect(() => {
    if (!ticket) return;

    const initialBatch =
      ticket.batch?.trim() ||
      (getTicketBatchLabel(ticket) === '—' ? '' : getTicketBatchLabel(ticket));
    const initialResponse = getTicketResponseLabel(ticket);
    const initialStatus =
      ticket.status === 'Resolved' ? 'Solved' : ticket.status || 'Solved';
    const forwardLabel = getTicketForwardLabel(ticket);

    let initialForward = 'NONE';
    if (forwardLabel && forwardLabel !== 'None') {
      if (DEPARTMENTS.includes(forwardLabel)) {
        initialForward = `DEPT:${forwardLabel}`;
      } else {
        const assigneeId = String(
          ticket.assignedTo?._id || ticket.assignedTo?.id || ''
        );
        if (assigneeId) {
          initialForward = `EXEC:${assigneeId}`;
        }
      }
    }

    setForm({
      studentName: ticket.studentName || '',
      studentPhone: ticket.studentPhone || '',
      batch: initialBatch,
      callResponse: initialResponse,
      status: initialStatus,
      forward: initialForward,
      description: ticket.description || ticket.subject || '',
      solutionGiven: getTicketSolutionText(ticket),
    });
    setError('');
  }, [ticket]);

  useEffect(() => {
    let active = true;
    const mobile = ticket?.studentPhone?.trim() || '';
    if (!ticket || mobile.replace(/\D/g, '').length < 10) {
      setHistoryTickets(ticket ? [ticket] : []);
      setHistoryLoading(false);
      return;
    }

    setHistoryLoading(true);
    api
      .getStudentHistory(mobile)
      .then((res) => {
        if (!active) return;
        setHistoryTickets(res?.tickets?.length ? res.tickets : [ticket]);
      })
      .catch(() => {
        if (!active) return;
        setHistoryTickets([ticket]);
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ticket, ticket?._id, ticket?.updatedAt, ticket?.studentPhone]);

  if (!ticket) return null;

  const isSolved = isSolvedStatus(form.status);
  const displayHeaderStatus =
    ticket.status === 'Resolved' ? 'Solved' : ticket.status;
  const headerStatusStyle =
    STATUS_PILL_STYLES[ticket.status] || STATUS_PILL_STYLES.Open;

  const responseOptions = DRAWER_RESPONSES.includes(form.callResponse)
    ? DRAWER_RESPONSES
    : [form.callResponse, ...DRAWER_RESPONSES];

  const statusOptions = STATUSES.includes(form.status)
    ? STATUSES
    : [form.status, ...STATUSES];

  const loggedByName =
    ticket.createdBy?.name ||
    ticket.assignedTo?.name ||
    ticket.replies?.[0]?.senderName ||
    'Team Member';
  const loggedAtText = formatFullDayDateTimeIST(ticket.createdAt);

  const handleField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError('');
  };

  const submitUpdate = async (overrideStatus = null) => {
    const nextStatus = overrideStatus || form.status;
    const trimmedName = form.studentName.trim();
    const trimmedPhone = form.studentPhone.trim();
    const trimmedBatch = form.batch.trim();
    const trimmedProblem = form.description.trim();
    const trimmedSolution = form.solutionGiven.trim();

    if (!trimmedName) {
      setError('Student Name is required.');
      return;
    }
    if (!trimmedPhone || trimmedPhone.replace(/\D/g, '').length < 10) {
      setError('Please enter a valid 10-digit Student Mobile number.');
      return;
    }
    if (!trimmedBatch) {
      setError('Batch is required.');
      return;
    }
    if (!trimmedProblem) {
      setError('Student Problem is required.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onUpdateTicket(ticket._id, {
        studentName: trimmedName,
        studentPhone: trimmedPhone,
        batch: trimmedBatch,
        callResponse: form.callResponse,
        status: nextStatus,
        forward: form.forward,
        description: trimmedProblem,
        solutionGiven: trimmedSolution,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await submitUpdate(null);
  };

  const handleQuickMarkSolved = async () => {
    if (saving || isSolvedStatus(ticket.status)) return;
    setForm((prev) => ({ ...prev, status: 'Solved' }));
    await submitUpdate('Solved');
  };

  const handleNewDoubtClick = () => {
    if (!onAddNewForStudent) return;
    onAddNewForStudent({
      studentName: form.studentName.trim() || ticket.studentName || '',
      studentMobile: form.studentPhone.trim() || ticket.studentPhone || '',
      batch: form.batch.trim() || ticket.batch || '',
    });
  };

  const effectiveRepeatCount = Math.max(
    historyTickets.length,
    Number(repeatCount) || 0
  );

  const handleCopySummary = async () => {
    const summaryText = [
      `Student Name: ${form.studentName.trim() || ticket.studentName || '—'}`,
      `Batch: ${form.batch.trim() || getTicketBatchLabel(ticket)}`,
      `Mobile: ${form.studentPhone.trim() || ticket.studentPhone || '—'}`,
      `Status: ${form.status || displayHeaderStatus}`,
      `Problem: ${form.description.trim() || ticket.description || ticket.subject || '—'}`,
      `Solution: ${form.solutionGiven.trim() || 'Pending'}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2000);
      if (onNotify) {
        onNotify('Student doubt summary copied to clipboard.');
      }
    } catch {
      if (onNotify) {
        onNotify('Could not copy summary to clipboard.');
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/25 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Manage Doubt ${ticket.ticketCode}`}
    >
      <div className="flex-1" onClick={onClose} aria-hidden="true" />

      <div className="relative w-full max-w-xl bg-white border-l border-[#E5E7EB] h-[100dvh] max-h-[100dvh] shadow-2xl flex flex-col overflow-hidden">
        {/* Clean Two-Row Pinned Header (wrap-safe on narrow widths) */}
        <div className="shrink-0 px-6 py-4 border-b border-[#E5E7EB] bg-white space-y-3">
          {/* Row 1: ID + Status + Repeat Badge + Close */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center flex-wrap gap-2 min-w-0">
              <h2 className="font-heading text-lg font-bold text-[#FB7336] whitespace-nowrap shrink-0">
                {ticket.ticketCode}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap shrink-0 ${headerStatusStyle.bg} ${headerStatusStyle.text} ${headerStatusStyle.border}`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full shrink-0 ${headerStatusStyle.dot}`}
                />
                {displayHeaderStatus}
              </span>
              <span
                title={
                  getTicketSourceRole(ticket) === 'ADMIN'
                    ? 'Logged by HOD / Admin'
                    : 'Logged by Team Executive'
                }
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                  getTicketSourceRole(ticket) === 'ADMIN'
                    ? 'border-[#FDBA8C]/80 bg-[#FFF4EC] text-[#C2410C]'
                    : 'border-[#E5E7EB] bg-slate-50 text-slate-700'
                }`}
              >
                {getTicketSourceRole(ticket) === 'ADMIN' ? 'HOD' : 'Team'}
              </span>
              {effectiveRepeatCount > 1 && (
                <span
                  title={`${effectiveRepeatCount} logged doubts for this student`}
                  className="inline-flex items-center rounded-full border border-[#FDBA8C]/80 bg-[#FFF4EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#C2410C] whitespace-nowrap shrink-0"
                >
                  Repeat ({effectiveRepeatCount})
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors cursor-pointer shrink-0"
              aria-label="Close drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Row 2: Single-Line Action Toolbar */}
          <div className="flex items-center flex-wrap gap-1.5">
            {form.studentPhone && (
              <a
                href={`tel:${form.studentPhone}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-gray-50 px-3 py-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition-colors"
                title={`Call ${form.studentPhone}`}
              >
                <Phone className="w-3.5 h-3.5 text-[#FB7336] shrink-0" />
                <span>Call</span>
              </a>
            )}

            <button
              type="button"
              onClick={handleCopySummary}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                copiedSummary
                  ? 'border-emerald-200 bg-[#ECFDF3] text-[#15803D]'
                  : 'border-[#E5E7EB] bg-white hover:bg-gray-50 text-slate-700'
              }`}
              title="Copy plain-text doubt summary"
            >
              {copiedSummary ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              )}
              <span>{copiedSummary ? 'Copied' : 'Copy Summary'}</span>
            </button>

            {onAddNewForStudent && (
              <button
                type="button"
                onClick={handleNewDoubtClick}
                className="inline-flex items-center gap-1 rounded-xl border border-[#FDBA8C] bg-[#FFF4EC] hover:bg-[#FEE8D6] px-3 py-1.5 text-xs font-semibold text-[#C2410C] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                title="Add a new doubt for this student"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                <span>New Doubt</span>
              </button>
            )}

            {!isSolvedStatus(ticket.status) && (
              <button
                type="button"
                disabled={saving}
                onClick={handleQuickMarkSolved}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Mark as Solved</span>
              </button>
            )}
          </div>
        </div>

        {/* Single-Form 8-Field Editor + Student Doubt History Timeline */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 flex flex-col overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            {/* 1. Student Name & 2. Student Mobile */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Student Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={saving}
                  value={form.studentName}
                  onChange={(e) => handleField('studentName', e.target.value)}
                  placeholder="Student full name"
                  className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Student Mobile <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  disabled={saving}
                  value={form.studentPhone}
                  onChange={(e) => handleField('studentPhone', e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15 tabular-nums"
                />
              </div>
            </div>

            {/* 3. Batch & 4. Response */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Batch <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={saving}
                  value={form.batch}
                  onChange={(e) => handleField('batch', e.target.value)}
                  placeholder="e.g. Batch 01 / Morning"
                  className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Response
                </label>
                <select
                  disabled={saving}
                  value={form.callResponse}
                  onChange={(e) => handleField('callResponse', e.target.value)}
                  className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] focus:border-[#FB7336] focus:outline-none cursor-pointer"
                >
                  {responseOptions.map((resp) => (
                    <option key={resp} value={resp}>
                      {resp}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 5. Status & 6. Forward */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Status <span className="text-red-500">*</span>
                </label>
                <select
                  disabled={saving}
                  value={form.status}
                  onChange={(e) => handleField('status', e.target.value)}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-[14px] font-semibold focus:outline-none cursor-pointer ${
                    isSolved
                      ? 'border-emerald-300 bg-[#ECFDF3] text-[#15803D]'
                      : 'border-[#E5E7EB] bg-white text-[#111827] focus:border-[#FB7336]'
                  }`}
                >
                  {statusOptions.map((st) => (
                    <option
                      key={st}
                      value={st}
                      className="bg-white text-[#111827]"
                    >
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Forward
                </label>
                <select
                  disabled={saving}
                  value={form.forward}
                  onChange={(e) => handleField('forward', e.target.value)}
                  className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] focus:border-[#FB7336] focus:outline-none cursor-pointer"
                >
                  <option value="NONE">None (Handled by Me)</option>
                  <optgroup label="Forward to Department">
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={`DEPT:${dept}`}>
                        {dept}
                      </option>
                    ))}
                  </optgroup>
                  {executiveMembers.length > 0 && (
                    <optgroup label="Forward to Team Member">
                      {executiveMembers.map((member) => (
                        <option key={member._id} value={`EXEC:${member._id}`}>
                          {member.name} ({member.department})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
            </div>

            {/* 7. Student Problem */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Student Problem <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={4}
                required
                disabled={saving}
                value={form.description}
                onChange={(e) => handleField('description', e.target.value)}
                placeholder="Describe the student's exact problem or doubt..."
                className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] leading-relaxed placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15 resize-y"
              />
            </div>

            {/* 8. Student Solution */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  {isSolved && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  )}
                  <span>Student Solution</span>
                </label>
                {isSolved && (
                  <span className="rounded-full bg-[#ECFDF3] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                    Solved
                  </span>
                )}
              </div>
              <textarea
                rows={4}
                disabled={saving}
                value={form.solutionGiven}
                onChange={(e) => handleField('solutionGiven', e.target.value)}
                placeholder="Write the exact solution provided to the student..."
                className={`w-full rounded-xl border px-3.5 py-2.5 text-[14px] leading-relaxed placeholder:text-gray-400 focus:outline-none focus:ring-2 resize-y ${
                  isSolved
                    ? 'border-emerald-200 bg-[#ECFDF3]/40 text-emerald-950 focus:border-emerald-400 focus:ring-emerald-200/50'
                    : 'border-[#E5E7EB] bg-white text-[#111827] focus:border-[#FB7336] focus:ring-[#FB7336]/15'
                }`}
              />
            </div>

            {/* Student Doubt History Timeline (matched by mobile) */}
            <div className="pt-4 border-t border-[#E5E7EB] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-xs font-bold text-[#111827] uppercase tracking-wide flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#FB7336]" />
                  <span>
                    Student Doubt History ({historyTickets.length})
                  </span>
                </h3>
                {historyLoading && (
                  <RefreshCw className="w-3.5 h-3.5 text-[#FB7336] animate-spin" />
                )}
              </div>

              <div className="space-y-2.5">
                {historyTickets.map((item) => {
                  const isCurrent = String(item._id) === String(ticket._id);
                  const st =
                    STATUS_PILL_STYLES[item.status] || STATUS_PILL_STYLES.Open;
                  const statusLabel =
                    item.status === 'Resolved' ? 'Solved' : item.status;
                  const solText = getTicketSolutionText(item);
                  const handledBy =
                    item.assignedTo?.name ||
                    item.createdBy?.name ||
                    'Unassigned';

                  return (
                    <div
                      key={item._id}
                      className={`rounded-xl border p-3.5 space-y-2 transition-colors ${
                        isCurrent
                          ? 'border-[#FDBA8C] bg-[#FFF8F3]/60'
                          : 'border-[#E5E7EB] bg-white hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center flex-wrap gap-2">
                          <span className="text-[13.5px] font-semibold text-[#FB7336]">
                            {item.ticketCode}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${st.bg} ${st.text} ${st.border}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${st.dot}`}
                            />
                            {statusLabel}
                          </span>
                          {isCurrent && (
                            <span className="rounded-full bg-[#FFF4EC] border border-[#FDBA8C]/70 px-2 py-0.5 text-[10.5px] font-semibold text-[#C2410C]">
                              Viewing
                            </span>
                          )}
                        </div>

                        {!isCurrent && onSelectTicket && (
                          <button
                            type="button"
                            onClick={() => onSelectTicket(item._id)}
                            className="text-[11.5px] font-semibold text-[#EA580C] hover:underline cursor-pointer"
                          >
                            Open
                          </button>
                        )}
                      </div>

                      <div className="text-[11.5px] font-medium text-slate-500">
                        {formatFullDayDateTimeIST(item.createdAt)}
                      </div>

                      <div className="text-[13px] text-[#111827] leading-snug">
                        <span className="font-semibold text-slate-600">
                          Problem:{' '}
                        </span>
                        {item.description || item.subject}
                      </div>

                      {solText && (
                        <div className="text-[13px] text-slate-700 leading-snug">
                          <span className="font-semibold text-emerald-700">
                            Solution:{' '}
                          </span>
                          {solText}
                        </div>
                      )}

                      <div className="flex items-center gap-1.5 text-[11.5px] text-slate-500 pt-1">
                        <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          Handled by{' '}
                          <strong className="text-slate-700">
                            {handledBy}
                          </strong>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Compact Audit Metadata + Sticky Footer Actions */}
          <div className="shrink-0 border-t border-[#E5E7EB] bg-white px-6 py-4 space-y-3">
            <div className="text-[12px] text-slate-500">
              Logged by{' '}
              <strong className="text-slate-700">{loggedByName}</strong>
              {loggedAtText ? ` • ${loggedAtText}` : ''}
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="rounded-xl border border-[#E5E7EB] bg-white hover:bg-gray-50 px-4 py-2 text-xs font-semibold text-gray-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="brand-gradient brand-gradient-hover inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold text-white shadow-xs transition-all cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
