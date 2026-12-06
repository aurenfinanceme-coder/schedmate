import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  FileCheck2,
  FileText,
  History,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { runLocalCorOcr, validateCorFile } from '../../lib/ocr/corOcrEngine';
import { parseCorDays } from '../../lib/ocr/corParser';
import type { CorDocumentDraft, CorStatus, CorSubjectDraft } from '../../types/cor';
import { useAuth } from '../auth/AuthContext';
import {
  archiveCorDocument,
  listCorDocuments,
  replaceApprovedCor,
  saveCorDocument,
} from './corService';

const STATUS_BADGE: Record<CorStatus, string> = {
  uploaded: 'bg-slate-100 text-slate-700 border-slate-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  needs_correction: 'bg-rose-50 text-rose-700 border-rose-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  replaced: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  archived: 'bg-slate-100 text-slate-500 border-slate-200',
};

function createEmptyDraft(school?: string | null, course?: string | null): CorDocumentDraft {
  return {
    file_name: 'Manual COR Entry',
    file_type: 'manual',
    status: 'pending',
    student_name: '',
    student_number: '',
    school: school ?? '',
    course: course ?? '',
    year_level: '',
    academic_term: '',
    raw_ocr_text: '',
    overall_confidence: null,
    subjects: [],
  };
}

function createEmptySubject(): CorSubjectDraft {
  return {
    localId: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    subject_code: '',
    subject_description: '',
    class_days: [],
    raw_days: '',
    start_time: '',
    end_time: '',
    room: '',
    modality: '',
    instructor: '',
    confidence: null,
    needs_verification: false,
  };
}

export function CorWorkspace() {
  const { user, profile } = useAuth();
  const [history, setHistory] = useState<CorDocumentDraft[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [fromCache, setFromCache] = useState(false);

  const [draft, setDraft] = useState<CorDocumentDraft | null>(null);
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);
  const [ocrLabel, setOcrLabel] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showReplaceConfirm, setShowReplaceConfirm] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    setLoadingHistory(true);
    const res = await listCorDocuments(user.id);
    setHistory(res.documents);
    setFromCache(res.fromCache);
    setLoadingHistory(false);
  }, [user]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  if (!user || !profile) return null;

  const existingApproved = history.find(
    (doc) => doc.status === 'approved' && doc.id !== draft?.id
  );

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setNotice(null);

    const validationError = validateCorFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      setOcrProgress(5);
      setOcrLabel('Validating COR file...');
      const extracted = await runLocalCorOcr(file, (pct, label) => {
        setOcrProgress(pct);
        setOcrLabel(label);
      });

      const hasFlaggedRows =
        extracted.subjects.length === 0 ||
        extracted.subjects.some((s) => s.needs_verification);

      setDraft({
        file_name: file.name,
        file_type: file.type || 'unknown',
        status: hasFlaggedRows ? 'needs_correction' : 'pending',
        student_name: extracted.metadata.student_name || profile?.full_name || '',
        student_number: extracted.metadata.student_number || profile?.student_number || '',
        school: extracted.metadata.school || profile?.school || '',
        course: extracted.metadata.course || profile?.department || '',
        year_level: extracted.metadata.year_level || profile?.year_level || '',
        academic_term: extracted.metadata.academic_term || '',
        raw_ocr_text: extracted.rawText,
        overall_confidence: extracted.overallConfidence,
        subjects: extracted.subjects,
      });

      setNotice(
        extracted.subjects.length === 0
          ? 'OCR finished, but no subject rows were automatically matched. Please review the raw text or add rows manually.'
          : 'OCR extraction complete. Review every field carefully before approving.'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? `OCR failed: ${err.message}. You can still use Manual COR Entry.`
          : 'OCR failed. You can still use Manual COR Entry.'
      );
    } finally {
      setOcrProgress(null);
      setOcrLabel('');
    }
  }

  function updateSubject(localId: string, patch: Partial<CorSubjectDraft>) {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        subjects: prev.subjects.map((s) => {
          if (s.localId !== localId) return s;
          const updated = { ...s, ...patch };
          if (patch.raw_days !== undefined) {
            const parsed = parseCorDays(patch.raw_days);
            updated.class_days = parsed.days;
          }
          return updated;
        }),
      };
    });
  }

  function removeSubject(localId: string) {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        subjects: prev.subjects.filter((s) => s.localId !== localId),
      };
    });
  }

  async function persistDraft(targetStatus: CorStatus, confirmReplacement = false) {
    if (!user || !draft) return;

    if (targetStatus === 'approved') {
      if (draft.subjects.length === 0) {
        setError('Add at least one subject before approving the COR.');
        return;
      }
      const unparsedDays = draft.subjects.some((s) => s.class_days.length === 0);
      if (unparsedDays) {
        setError(
          'One or more subjects have unrecognized or empty class days (e.g., use MTH, TF, MWF). Fix them before approving.'
        );
        return;
      }
      if (existingApproved?.id && !confirmReplacement) {
        setShowReplaceConfirm(true);
        return;
      }
    }

    setSaving(true);
    setError(null);
    setNotice(null);
    setShowReplaceConfirm(false);

    try {
      const saved =
        targetStatus === 'approved' && existingApproved?.id
          ? await replaceApprovedCor(user.id, existingApproved.id, draft, 'approved')
          : await saveCorDocument(user.id, draft, targetStatus);

      setDraft(saved);
      await loadHistory();
      setNotice(
        targetStatus === 'approved'
          ? 'COR approved and saved! Note: Schedule activation and academic period dates will be configured in Phase 4.'
          : `COR saved with status "${targetStatus}".`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save COR.');
    } finally {
      setSaving(false);
    }
  }

  async function handleArchive(corId: string) {
    if (!user) return;
    try {
      await archiveCorDocument(user.id, corId);
      if (draft?.id === corId) {
        setDraft((prev) => (prev ? { ...prev, status: 'archived' } : prev));
      }
      await loadHistory();
      setNotice('COR archived. Historical records are preserved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to archive COR.');
    }
  }

  if (profile.academic_level !== 'college') {
    return (
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex items-start gap-3">
          <FileText className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-bold text-slate-900">
              COR Upload Not Required for High School
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Your profile is set to{' '}
              <span className="font-semibold">
                {profile.academic_level === 'shs' ? 'Senior High School' : 'Junior High School'}
              </span>
              . High school users configure subjects and class schedules manually without uploading
              a College COR.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Upload & Local OCR Panel */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Certificate of Registration (COR) Processing
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Local OCR via Tesseract.js. Your COR image/PDF is processed in your browser and never
              stored permanently on a server.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setNotice(null);
              setDraft(createEmptyDraft(profile.school, profile.department));
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer self-start"
          >
            <Plus className="w-4 h-4" />
            Manual COR Entry
          </button>
        </div>

        <label className="mt-5 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-8 text-center hover:border-blue-400 hover:bg-blue-50/30 transition cursor-pointer">
          <Upload className="w-7 h-7 text-blue-600 mb-2" />
          <span className="text-sm font-semibold text-slate-800">
            Upload COR Image or PDF
          </span>
          <span className="text-xs text-slate-500 mt-1">
            Supports PNG, JPG, WEBP, or PDF (max 15 MB)
          </span>
          <input
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
            onChange={(e) => void handleFileSelect(e)}
            className="sr-only"
          />
        </label>

        {ocrProgress !== null && (
          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between text-xs font-medium text-slate-700">
              <span>{ocrLabel}</span>
              <span>{ocrProgress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-200"
                style={{ width: `${ocrProgress}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 flex items-start gap-2"
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-800 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}
      </section>

      {/* Editable Verification Screen */}
      {draft && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  COR Verification &amp; Manual Correction
                </h3>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border capitalize ${
                    STATUS_BADGE[draft.status]
                  }`}
                >
                  {draft.status.replace('_', ' ')}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                File: {draft.file_name}
                {draft.overall_confidence !== null &&
                  ` • Overall OCR Confidence: ${draft.overall_confidence}%`}
              </p>
            </div>
          </div>

          {/* Student & Academic Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { key: 'student_name', label: 'Student Name' },
              { key: 'student_number', label: 'Student Number' },
              { key: 'school', label: 'School' },
              { key: 'course', label: 'Course / Program' },
              { key: 'year_level', label: 'Year Level' },
              { key: 'academic_term', label: 'Academic Term' },
            ].map((field) => (
              <div key={field.key}>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {field.label}
                </label>
                <input
                  type="text"
                  value={draft[field.key as keyof CorDocumentDraft] as string}
                  onChange={(e) =>
                    setDraft((prev) =>
                      prev ? { ...prev, [field.key]: e.target.value } : prev
                    )
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            ))}
          </div>

          {/* Subjects Table */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Extracted Subjects ({draft.subjects.length})
                </h4>
                <p className="text-xs text-slate-500">
                  MTH = Monday &amp; Thursday only • TF = Tuesday &amp; Friday only • Keep TBA or
                  blank rooms as-is.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                  Codes: {draft.subjects.filter((s) => s.subject_code.trim().length > 0).length}
                </span>
                <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                  Ready:{' '}
                  {
                    draft.subjects.filter(
                      (s) => !s.needs_verification && s.class_days.length > 0 && s.subject_code.trim()
                    ).length
                  }
                </span>
                <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                  Needs Review:{' '}
                  {
                    draft.subjects.filter(
                      (s) => s.needs_verification || s.class_days.length === 0 || !s.subject_code.trim()
                    ).length
                  }
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) =>
                      prev
                        ? { ...prev, subjects: [...prev.subjects, createEmptySubject()] }
                        : prev
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Subject
                </button>
              </div>
            </div>

            {draft.subjects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                No subjects listed yet. Click &ldquo;Add Subject&rdquo; to enter rows manually.
              </div>
            ) : (
              <div className="space-y-3">
                {draft.subjects.map((subj) => {
                  const dayPreview = subj.class_days.join(', ');
                  const dayInvalid = subj.raw_days.trim().length > 0 && subj.class_days.length === 0;
                  return (
                    <div
                      key={subj.localId}
                      className={`rounded-xl border p-4 space-y-3 ${
                        subj.needs_verification || dayInvalid
                          ? 'border-amber-300 bg-amber-50/40'
                          : 'border-slate-200 bg-slate-50/40'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs">
                          {(subj.needs_verification || dayInvalid) && (
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Needs Verification
                            </span>
                          )}
                          {subj.confidence !== null && (
                            <span className="text-slate-500">
                              Confidence: {subj.confidence}%
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={subj.needs_verification}
                              onChange={(e) =>
                                updateSubject(subj.localId, {
                                  needs_verification: e.target.checked,
                                })
                              }
                            />
                            Flag for review
                          </label>
                          <button
                            type="button"
                            onClick={() => removeSubject(subj.localId)}
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                            title="Remove subject"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Subject Code
                          </label>
                          <input
                            type="text"
                            value={subj.subject_code}
                            onChange={(e) =>
                              updateSubject(subj.localId, { subject_code: e.target.value })
                            }
                            placeholder="e.g., CS 101"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Subject Description
                          </label>
                          <input
                            type="text"
                            value={subj.subject_description}
                            onChange={(e) =>
                              updateSubject(subj.localId, {
                                subject_description: e.target.value,
                              })
                            }
                            placeholder="e.g., Data Structures"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Days (e.g. MTH, TF)
                          </label>
                          <input
                            type="text"
                            value={subj.raw_days}
                            onChange={(e) =>
                              updateSubject(subj.localId, { raw_days: e.target.value })
                            }
                            placeholder="MTH or TF"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <span className="text-[10px] text-slate-500">
                            {dayPreview ? `Interpreted: ${dayPreview}` : 'Unrecognized / empty'}
                          </span>
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Start Time
                          </label>
                          <input
                            type="text"
                            value={subj.start_time}
                            onChange={(e) =>
                              updateSubject(subj.localId, { start_time: e.target.value })
                            }
                            placeholder="8:00 AM"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            End Time
                          </label>
                          <input
                            type="text"
                            value={subj.end_time}
                            onChange={(e) =>
                              updateSubject(subj.localId, { end_time: e.target.value })
                            }
                            placeholder="9:30 AM"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Room (TBA or blank)
                          </label>
                          <input
                            type="text"
                            value={subj.room}
                            onChange={(e) => updateSubject(subj.localId, { room: e.target.value })}
                            placeholder="TBA or leave blank"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Instructor (optional)
                          </label>
                          <input
                            type="text"
                            value={subj.instructor}
                            onChange={(e) =>
                              updateSubject(subj.localId, { instructor: e.target.value })
                            }
                            placeholder="Optional manual entry"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Raw OCR text collapsible reference */}
          {draft.raw_ocr_text && (
            <details className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
              <summary className="font-semibold text-slate-700 cursor-pointer">
                View Raw OCR Text (Reference)
              </summary>
              <pre className="mt-2 whitespace-pre-wrap text-[11px] text-slate-600 max-h-48 overflow-y-auto">
                {draft.raw_ocr_text}
              </pre>
            </details>
          )}

          {/* COR Replacement Safeguard Prompt */}
          {showReplaceConfirm && existingApproved && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3 text-xs">
              <div className="font-bold text-amber-900">
                Confirm COR Replacement
              </div>
              <p className="text-amber-800">
                You already have an approved COR ({existingApproved.file_name}
                {existingApproved.academic_term ? ` — ${existingApproved.academic_term}` : ''}).
                Approving this new COR will mark the previous COR as <strong>replaced</strong>{' '}
                while preserving all historical COR records, tasks, and attendance history.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void persistDraft('approved', true)}
                  className="rounded-lg bg-amber-700 px-3.5 py-2 font-semibold text-white hover:bg-amber-800 cursor-pointer"
                >
                  Confirm &amp; Replace COR
                </button>
                <button
                  type="button"
                  onClick={() => setShowReplaceConfirm(false)}
                  className="rounded-lg border border-amber-300 bg-white px-3.5 py-2 font-semibold text-amber-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              disabled={saving}
              onClick={() => void persistDraft('needs_correction')}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Save as Needs Correction
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void persistDraft('pending')}
              className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
            >
              Save Pending Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void persistDraft('approved')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              <FileCheck2 className="w-4 h-4" />
              {saving ? 'Saving...' : 'Approve Verified COR'}
            </button>
          </div>
        </section>
      )}

      {/* Historical COR Records */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-600" />
            <h3 className="text-sm font-bold text-slate-900">COR History &amp; Archive</h3>
            {fromCache && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                Offline Cache
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => void loadHistory()}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {loadingHistory ? (
          <p className="text-xs text-slate-500">Loading COR history...</p>
        ) : history.length === 0 ? (
          <p className="text-xs text-slate-500">
            No COR records yet. Upload a COR or create a manual entry above.
          </p>
        ) : (
          <div className="space-y-2.5">
            {history.map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{item.file_name}</span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border capitalize ${
                        STATUS_BADGE[item.status]
                      }`}
                    >
                      {item.status.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    {item.subjects.length} subjects
                    {item.academic_term ? ` • ${item.academic_term}` : ''}
                    {item.created_at
                      ? ` • ${new Date(item.created_at).toLocaleDateString()}`
                      : ''}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDraft(item)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Open
                  </button>
                  {item.status !== 'archived' && item.id && (
                    <button
                      type="button"
                      onClick={() => void handleArchive(item.id!)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      Archive
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
