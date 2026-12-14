import { useEffect, useRef, useState } from 'react';
import { X, Plus, Phone, CheckCircle2, History } from 'lucide-react';
import api from '../services/api';
import {
  CALL_RESPONSES,
  COURSES,
  DEPARTMENTS,
  LOG_STATUSES,
  deriveProblemSummary,
} from '../data/constants';

export default function LogDoubtModal({
  isOpen,
  onClose,
  currentUser,
  teamMembers = [],
  prefillStudent = null,
  onSubmitDoubt,
}) {
  const myUserId = String(currentUser?._id || currentUser?.id || '');

  const activeExecutives = teamMembers.filter(
    (m) =>
      m.isActive !== false &&
      String(m.role || '').toUpperCase() !== 'ADMIN' &&
      String(m._id || m.id || '') !== myUserId
  );

  const buildInitialForm = () => ({
    studentName: '',
    studentMobile: '',
    course: COURSES[0],
    batch: '',
    response: 'Yes',
    studentProblem: '',
    studentSolution: '',
    status: 'Solved',
    forward: 'NONE',
  });

  const [form, setForm] = useState(buildInitialForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [existingMatch, setExistingMatch] = useState(null);
  const lastLookedUpRef = useRef('');

  useEffect(() => {
    if (isOpen) {
      setForm({
        studentName: prefillStudent?.studentName || '',
        studentMobile: prefillStudent?.studentMobile || '',
        course: COURSES[0],
        batch: prefillStudent?.batch || '',
        response: 'Yes',
        studentProblem: '',
        studentSolution: '',
        status: 'Solved',
        forward: 'NONE',
      });
      setError('');
      setExistingMatch(null);
      lastLookedUpRef.current = '';
    }
  }, [isOpen, prefillStudent]);

  // Smart mobile lookup: auto-fill Student Name & Batch if mobile exists in MongoDB
  useEffect(() => {
    if (!isOpen) return;
    const digits = form.studentMobile.replace(/\D/g, '');
    if (digits.length < 10) {
      setExistingMatch(null);
      lastLookedUpRef.current = '';
      return;
    }

    const last10 = digits.slice(-10);
    if (lastLookedUpRef.current === last10) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.getStudentHistory(last10);
        if (cancelled) return;
        lastLookedUpRef.current = last10;
        if (res?.count > 0 && res?.student) {
          setExistingMatch({
            count: res.count,
            studentName: res.student.studentName,
            batch: res.student.batch,
          });
          setForm((prev) => ({
            ...prev,
            studentName: prev.studentName.trim()
              ? prev.studentName
              : res.student.studentName || '',
            batch: prev.batch.trim() ? prev.batch : res.student.batch || '',
          }));
        } else {
          setExistingMatch(null);
        }
      } catch {
        if (!cancelled) setExistingMatch(null);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, form.studentMobile]);

  if (!isOpen) return null;

  const isSolvedSelected = form.status === 'Solved';

  const handleField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const digits = form.studentMobile.replace(/\D/g, '');
    if (!form.studentName.trim()) {
      setError('Student Name is required.');
      return;
    }
    if (!form.studentMobile.trim() || digits.length < 10) {
      setError('Please enter a valid 10-digit Student Mobile number.');
      return;
    }
    if (!form.course) {
      setError('Please select a Course.');
      return;
    }
    if (!form.batch.trim()) {
      setError('Please enter Batch.');
      return;
    }
    if (!form.studentProblem.trim()) {
      setError('Student Problem is required.');
      return;
    }
    if (isSolvedSelected && !form.studentSolution.trim()) {
      setError('Student Solution is required when Status is Solved.');
      return;
    }

    const trimmedProblem = form.studentProblem.trim();
    const trimmedSolution = form.studentSolution.trim();

    setSubmitting(true);
    try {
      await onSubmitDoubt({
        studentName: form.studentName.trim(),
        studentPhone: form.studentMobile.trim(),
        course: form.course,
        batch: form.batch.trim(),
        callResponse: form.response,
        subject: deriveProblemSummary(trimmedProblem),
        description: trimmedProblem,
        solutionGiven: trimmedSolution,
        status: form.status,
        forward: form.forward,
      });
      setForm(buildInitialForm());
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save student doubt entry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-doubt-modal-title"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB] bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl brand-gradient flex items-center justify-center text-white shadow-xs shrink-0">
              <Phone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="log-doubt-modal-title"
                className="font-heading text-lg font-bold text-[#111827] leading-tight"
              >
                Log Student Doubt &amp; Solution
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Quickly log the student call details, problem, solution, and status.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean 8-Field Form */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4"
        >
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {/* Row 1: 1. Student Name & 2. Student Mobile */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Student Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.studentName}
                onChange={(e) => handleField('studentName', e.target.value)}
                placeholder="e.g. Kabir Malhotra"
                className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="text-xs font-semibold text-gray-700">
                  Student Mobile <span className="text-red-500">*</span>
                </label>
                {existingMatch && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF4EC] border border-[#FDBA8C]/70 px-2 py-0.5 text-[10.5px] font-semibold text-[#C2410C]">
                    <History className="w-3 h-3" />
                    <span>
                      Existing Student &bull; {existingMatch.count} previous
                      doubt{existingMatch.count !== 1 ? 's' : ''}
                    </span>
                  </span>
                )}
              </div>
              <input
                type="tel"
                required
                value={form.studentMobile}
                onChange={(e) => handleField('studentMobile', e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15"
              />
            </div>
          </div>

          {/* Row 2: Course, Batch (Text), Response */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Course <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={form.course}
                onChange={(e) => handleField('course', e.target.value)}
                className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-xs text-gray-900 focus:border-[#FB7336] focus:outline-none cursor-pointer"
              >
                {COURSES.map((course) => (
                  <option key={course} value={course}>
                    {course}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Batch <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.batch}
                onChange={(e) => handleField('batch', e.target.value)}
                placeholder="e.g. Batch 01 / Morning"
                className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Response
              </label>
              <select
                value={form.response}
                onChange={(e) => handleField('response', e.target.value)}
                className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-xs text-gray-900 focus:border-[#FB7336] focus:outline-none cursor-pointer"
              >
                {CALL_RESPONSES.map((resp) => (
                  <option key={resp} value={resp}>
                    {resp}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 5. Student Problem */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Student Problem <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={3}
              required
              value={form.studentProblem}
              onChange={(e) => handleField('studentProblem', e.target.value)}
              placeholder="Describe the student's doubt or issue..."
              className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15 resize-none"
            />
          </div>

          {/* 6. Student Solution */}
          <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB]/70 p-3.5">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-semibold text-[#111827] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  Student Solution{' '}
                  {isSolvedSelected && <span className="text-red-500">*</span>}
                </span>
              </label>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  isSolvedSelected
                    ? 'bg-[#ECFDF3] text-[#15803D]'
                    : 'bg-gray-100 text-gray-500'
                }`}
              >
                {isSolvedSelected
                  ? 'Required for Solved'
                  : 'Optional for follow-up'}
              </span>
            </div>
            <textarea
              rows={3}
              required={isSolvedSelected}
              value={form.studentSolution}
              onChange={(e) => handleField('studentSolution', e.target.value)}
              placeholder={
                isSolvedSelected
                  ? 'Write the exact solution given to the student...'
                  : 'Optional: write initial guidance or update later...'
              }
              className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15 resize-none"
            />
          </div>

          {/* Row 3: 7. Status & 8. Forward */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Status <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={form.status}
                onChange={(e) => handleField('status', e.target.value)}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-xs font-semibold focus:outline-none cursor-pointer ${
                  isSolvedSelected
                    ? 'border-emerald-300 bg-[#ECFDF3] text-[#15803D]'
                    : 'border-[#E5E7EB] bg-white text-gray-900 focus:border-[#FB7336]'
                }`}
              >
                {LOG_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Forward
              </label>
              <select
                value={form.forward}
                onChange={(e) => handleField('forward', e.target.value)}
                className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-xs text-gray-900 focus:border-[#FB7336] focus:outline-none cursor-pointer"
              >
                <option value="NONE">None (Handled by Me)</option>
                <optgroup label="Forward to Department">
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={`DEPT:${dept}`}>
                      {dept}
                    </option>
                  ))}
                </optgroup>
                {activeExecutives.length > 0 && (
                  <optgroup label="Forward to Team Member">
                    {activeExecutives.map((exec) => (
                      <option key={exec._id} value={`EXEC:${exec._id}`}>
                        {exec.name} — {exec.department}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E5E7EB]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="brand-gradient brand-gradient-hover inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>
                {submitting
                  ? 'Saving Entry...'
                  : isSolvedSelected
                  ? 'Save Solved Entry'
                  : 'Save Doubt Entry'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
