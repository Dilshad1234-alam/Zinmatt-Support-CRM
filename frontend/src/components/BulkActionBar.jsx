import { useState } from 'react';
import { CheckCircle2, Download, Trash2, X, Loader2 } from 'lucide-react';
import {
  getTicketBatchLabel,
  getTicketForwardLabel,
  getTicketResponseLabel,
  getTicketSolutionText,
} from '../data/constants';

function escapeCsvCell(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

function downloadSelectedCsv(selectedTickets) {
  const header = [
    'ID',
    'Student Name',
    'Mobile / Batch',
    'Response',
    'Student Problem',
    'Student Solution',
    'Status',
    'Forward',
  ].join(',');

  const rows = selectedTickets.map((t) => {
    const mobile = t.studentPhone || t.studentEmail || '';
    const batch = getTicketBatchLabel(t);
    const mobileBatch = batch && batch !== '—' ? `${mobile} / ${batch}` : mobile;
    const forward = getTicketForwardLabel(t);
    const forwardDisplay =
      forward !== 'None'
        ? forward
        : t.assignedTo?.name
        ? `${t.assignedTo.name}${
            t.assignedTo.department ? ` (${t.assignedTo.department})` : ''
          }`
        : 'None';

    return [
      t.ticketCode || '',
      t.studentName || '',
      mobileBatch,
      getTicketResponseLabel(t),
      t.description || t.subject || '',
      getTicketSolutionText(t),
      t.status === 'Resolved' ? 'Solved' : t.status || '',
      forwardDisplay,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const blob = new Blob([[header, ...rows].join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `zinmatt-selected-doubts-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function BulkActionBar({
  selectedTickets = [],
  onMarkSolved,
  onDeleteSelected,
  onClearSelection,
  onExportComplete,
}) {
  const [busyAction, setBusyAction] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const count = selectedTickets.length;
  if (count === 0) return null;

  const selectedIds = selectedTickets.map((t) => t._id);

  const handleMarkSolved = async () => {
    if (!onMarkSolved || busyAction) return;
    setBusyAction('solve');
    setConfirmingDelete(false);
    try {
      await onMarkSolved(selectedIds);
      if (onClearSelection) onClearSelection();
    } finally {
      setBusyAction('');
    }
  };

  const handleExport = () => {
    if (busyAction) return;
    setConfirmingDelete(false);
    downloadSelectedCsv(selectedTickets);
    if (onExportComplete) onExportComplete(count);
    if (onClearSelection) onClearSelection();
  };

  const handleConfirmDelete = async () => {
    if (!onDeleteSelected || busyAction) return;
    setBusyAction('delete');
    try {
      await onDeleteSelected(selectedIds);
      setConfirmingDelete(false);
      if (onClearSelection) onClearSelection();
    } finally {
      setBusyAction('');
    }
  };

  return (
    <div
      role="region"
      aria-label="Bulk actions for selected student doubts"
      className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#FDBA8C] bg-[#FFF8F3] px-4 py-2.5"
    >
      <div className="flex items-center gap-2.5">
        <span className="inline-flex items-center rounded-full brand-gradient px-2.5 py-0.5 text-xs font-semibold text-white tabular-nums">
          {count} selected
        </span>
        <button
          type="button"
          disabled={Boolean(busyAction)}
          onClick={() => {
            setConfirmingDelete(false);
            if (onClearSelection) onClearSelection();
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white hover:bg-gray-50 px-2.5 py-1 text-xs font-medium text-gray-700 transition-colors cursor-pointer disabled:opacity-50"
        >
          <X className="w-3.5 h-3.5 text-gray-400" />
          <span>Clear</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onMarkSolved && (
          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={handleMarkSolved}
            className="brand-gradient brand-gradient-hover inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            {busyAction === 'solve' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            <span>Mark Solved</span>
          </button>
        )}

        <button
          type="button"
          disabled={Boolean(busyAction)}
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-gray-50 px-3 py-1.5 text-xs font-semibold text-[#111827] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
        >
          <Download className="w-3.5 h-3.5 text-gray-500" />
          <span>Export Selected</span>
        </button>

        {onDeleteSelected && !confirmingDelete && (
          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={() => setConfirmingDelete(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        )}

        {onDeleteSelected && confirmingDelete && (
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/80 px-2.5 py-1">
            <span className="text-xs font-semibold text-red-700 whitespace-nowrap">
              Delete {count} doubt{count !== 1 ? 's' : ''}?
            </span>
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={handleConfirmDelete}
              className="inline-flex items-center gap-1 rounded-md bg-red-600 hover:bg-red-700 px-2.5 py-1 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {busyAction === 'delete' && (
                <Loader2 className="w-3 h-3 animate-spin" />
              )}
              <span>Confirm</span>
            </button>
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => setConfirmingDelete(false)}
              className="rounded-md border border-[#E5E7EB] bg-white hover:bg-gray-50 px-2 py-1 text-xs font-medium text-gray-700 cursor-pointer disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
