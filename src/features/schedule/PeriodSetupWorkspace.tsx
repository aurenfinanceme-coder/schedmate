import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Archive,
  CalendarClock,
  CheckCircle2,
  Eye,
  Layers,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { parseCorDays } from '../../lib/ocr/corParser';
import {
  generateClassOccurrences,
  getRotationSummary,
} from '../../lib/schedule/scheduleEngine';
import type { CorDocumentDraft, DayCode } from '../../types/cor';
import type {
  AcademicTerm,
  ExceptionType,
  ModalityOption,
  RecurrencePattern,
  ScheduleException,
  ScheduleRule,
} from '../../types/schedule';
import { useAuth } from '../auth/AuthContext';
import { listCorDocuments } from '../cor/corService';
import {
  activateAcademicTerm,
  listAcademicTerms,
  saveTermAndRules,
  updateTermLifecycle,
  type TermBundle,
} from './periodService';

const COURSE_COLORS = [
  '#2563EB',
  '#7C3AED',
  '#059669',
  '#D97706',
  '#E11D48',
  '#0891B2',
  '#4F46E5',
];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addMonthsIso(baseIso: string, months: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + months, d));
  return dt.toISOString().slice(0, 10);
}

export function PeriodSetupWorkspace() {
  const { user, profile } = useAuth();

  const [terms, setTerms] = useState<TermBundle[]>([]);
  const [approvedCors, setApprovedCors] = useState<CorDocumentDraft[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingTermId, setEditingTermId] = useState<string | undefined>(undefined);
  const [selectedCorId, setSelectedCorId] = useState<string | null>(null);
  const [termName, setTermName] = useState('');
  const [firstClassDate, setFirstClassDate] = useState(todayIso());
  const [expectedEndDate, setExpectedEndDate] = useState(addMonthsIso(todayIso(), 4));

  const [rotationEnabled, setRotationEnabled] = useState(true);
  const [rotationStartModality, setRotationStartModality] = useState<ModalityOption>('Online');
  const [onlineDurationDays, setOnlineDurationDays] = useState(7);
  const [f2fDurationDays, setF2fDurationDays] = useState(7);
  const [defaultModality, setDefaultModality] = useState<ModalityOption>('F2F');

  const [rules, setRules] = useState<ScheduleRule[]>([]);
  const [exceptions, setExceptions] = useState<ScheduleException[]>([]);

  // New exception form
  const [exDate, setExDate] = useState(todayIso());
  const [exType, setExType] = useState<ExceptionType>('cancelled');
  const [exRuleId, setExRuleId] = useState<string>('ALL');
  const [exValue, setExValue] = useState('');
  const [exReason, setExReason] = useState('');

  // Manual rule form (for High School or manual College adjustment)
  const [manualCode, setManualCode] = useState('');
  const [manualDesc, setManualDesc] = useState('');
  const [manualDays, setManualDays] = useState('');
  const [manualStart, setManualStart] = useState('8:00 AM');
  const [manualEnd, setManualEnd] = useState('9:30 AM');
  const [manualRoom, setManualRoom] = useState('');

  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [termList, corRes] = await Promise.all([
        listAcademicTerms(user.id),
        listCorDocuments(user.id),
      ]);
      setTerms(termList);
      setApprovedCors(corRes.documents.filter((c) => c.status === 'approved'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load academic periods.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const draftTermForPreview: AcademicTerm = useMemo(
    () => ({
      id: editingTermId ?? 'preview-term',
      user_id: user?.id ?? '',
      cor_document_id: selectedCorId,
      name: termName || 'Academic Term',
      academic_level: profile?.academic_level ?? 'college',
      first_class_date: firstClassDate,
      expected_end_date: expectedEndDate,
      actual_completion_date: null,
      status: 'draft',
      rotation_enabled: rotationEnabled,
      rotation_start_modality: rotationStartModality,
      online_duration_days: onlineDurationDays,
      f2f_duration_days: f2fDurationDays,
      default_modality: rotationEnabled ? 'Hybrid' : defaultModality,
      activated_at: null,
    }),
    [
      defaultModality,
      editingTermId,
      expectedEndDate,
      f2fDurationDays,
      firstClassDate,
      onlineDurationDays,
      profile?.academic_level,
      rotationEnabled,
      rotationStartModality,
      selectedCorId,
      termName,
      user?.id,
    ]
  );

  const rotationSummary = useMemo(
    () => getRotationSummary(todayIso(), draftTermForPreview),
    [draftTermForPreview]
  );

  const previewOccurrences = useMemo(() => {
    if (!showPreview) return [];
    return generateClassOccurrences(draftTermForPreview, rules, exceptions);
  }, [draftTermForPreview, exceptions, rules, showPreview]);

  if (!user || !profile) return null;

  function importFromCor(cor: CorDocumentDraft) {
    setSelectedCorId(cor.id ?? null);
    if (!termName && cor.academic_term) {
      setTermName(cor.academic_term);
    }
    const importedRules: ScheduleRule[] = cor.subjects.map((s, idx) => ({
      id: `cor-rule-${idx}-${Date.now()}`,
      cor_subject_id: s.id ?? null,
      subject_code: s.subject_code,
      subject_description: s.subject_description,
      class_days: s.class_days,
      start_time: s.start_time || '8:00 AM',
      end_time: s.end_time || '9:30 AM',
      room: s.room,
      instructor: s.instructor,
      explicit_modality: s.modality,
      recurrence_pattern: 'weekly',
      interval_weeks: 1,
      color_hex: COURSE_COLORS[idx % COURSE_COLORS.length],
    }));
    setRules(importedRules);
    setNotice(`Imported ${importedRules.length} verified subjects from "${cor.file_name}".`);
  }

  function addManualRule() {
    setError(null);
    const parsed = parseCorDays(manualDays);
    if (!manualCode.trim() || !parsed.recognized) {
      setError('Enter a subject code and valid class days (e.g. MTH, TF, MWF).');
      return;
    }
    const nextRule: ScheduleRule = {
      id: `manual-rule-${Date.now()}`,
      cor_subject_id: null,
      subject_code: manualCode.trim(),
      subject_description: manualDesc.trim(),
      class_days: parsed.days as DayCode[],
      start_time: manualStart.trim(),
      end_time: manualEnd.trim(),
      room: manualRoom.trim(),
      instructor: '',
      explicit_modality: '',
      recurrence_pattern: 'weekly',
      interval_weeks: 1,
      color_hex: COURSE_COLORS[rules.length % COURSE_COLORS.length],
    };
    setRules((prev) => [...prev, nextRule]);
    setManualCode('');
    setManualDesc('');
    setManualDays('');
    setManualRoom('');
  }

  function addException() {
    if (!exDate) return;
    const nextEx: ScheduleException = {
      id: `ex-${Date.now()}`,
      rule_id: exRuleId === 'ALL' ? null : exRuleId,
      exception_date: exDate,
      exception_type: exType,
      override_modality: exType === 'modality_override' ? exValue || 'Online' : '',
      override_room: exType === 'room_override' ? exValue : '',
      override_start_time: '',
      override_end_time: '',
      reason: exReason.trim(),
    };
    setExceptions((prev) => [...prev, nextEx]);
    setExValue('');
    setExReason('');
  }

  function loadBundleIntoEditor(bundle: TermBundle) {
    setEditingTermId(bundle.term.id);
    setSelectedCorId(bundle.term.cor_document_id);
    setTermName(bundle.term.name);
    setFirstClassDate(bundle.term.first_class_date);
    setExpectedEndDate(bundle.term.expected_end_date);
    setRotationEnabled(bundle.term.rotation_enabled);
    setRotationStartModality(bundle.term.rotation_start_modality ?? 'Online');
    setOnlineDurationDays(bundle.term.online_duration_days);
    setF2fDurationDays(bundle.term.f2f_duration_days);
    if (bundle.term.default_modality === 'Online' || bundle.term.default_modality === 'F2F') {
      setDefaultModality(bundle.term.default_modality);
    }
    setRules(bundle.rules);
    setExceptions(bundle.exceptions);
    setShowPreview(true);
  }

  async function handleSaveOrActivate(activate: boolean) {
    if (!user || !profile) return;
    setError(null);
    setNotice(null);

    if (!termName.trim()) {
      setError('Enter an Academic Term name (e.g. 2nd Semester SY 2026-2027).');
      return;
    }
    if (!firstClassDate || !expectedEndDate || expectedEndDate < firstClassDate) {
      setError('Expected end date must be on or after the first class date.');
      return;
    }
    if (rules.length === 0) {
      setError('Add or import at least one subject schedule rule.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        id: editingTermId,
        cor_document_id: selectedCorId,
        name: termName.trim(),
        academic_level: profile.academic_level ?? 'college',
        first_class_date: firstClassDate,
        expected_end_date: expectedEndDate,
        actual_completion_date: null,
        status: 'draft' as const,
        rotation_enabled: rotationEnabled,
        rotation_start_modality: rotationEnabled ? rotationStartModality : null,
        online_duration_days: onlineDurationDays,
        f2f_duration_days: f2fDurationDays,
        default_modality: rotationEnabled ? ('Hybrid' as const) : defaultModality,
        activated_at: null,
      };

      if (activate) {
        const res = await activateAcademicTerm(user.id, payload, rules, exceptions);
        setEditingTermId(res.term.id);
        setNotice(
          `Academic term "${res.term.name}" activated! Generated ${res.generatedCount} deduplicated class occurrences from ${res.term.first_class_date} to ${res.term.expected_end_date}.`
        );
      } else {
        const res = await saveTermAndRules(user.id, payload, rules, exceptions);
        setEditingTermId(res.term.id);
        setNotice(`Saved draft period "${res.term.name}". Activation is still required.`);
      }
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save academic period.');
    } finally {
      setSaving(false);
    }
  }

  async function handleLifecycle(termId: string, nextStatus: 'completed' | 'archived') {
    if (!user) return;
    try {
      await updateTermLifecycle(
        user.id,
        termId,
        nextStatus,
        nextStatus === 'completed' ? todayIso() : undefined
      );
      await loadData();
      setNotice(`Term marked as ${nextStatus}. Historical schedules preserved.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update term status.');
    }
  }

  const endOfTermPromptCandidates = terms.filter(
    (b) => b.term.status === 'active' && b.term.expected_end_date <= todayIso()
  );

  return (
    <div className="space-y-6">
      {/* End-of-term manual confirmation prompt (never auto-closes) */}
      {endOfTermPromptCandidates.map((b) => (
        <div
          key={b.term.id}
          className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-start gap-2.5 text-amber-900">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">{b.term.name}</span> has reached its expected end date (
              {b.term.expected_end_date}). SchedMate never closes terms automatically—confirm
              whether it is completed or archive it manually.
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleLifecycle(b.term.id, 'completed')}
              className="rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800 cursor-pointer"
            >
              Confirm Completed
            </button>
            <button
              type="button"
              onClick={() => void handleLifecycle(b.term.id, 'archived')}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900 cursor-pointer"
            >
              Archive
            </button>
          </div>
        </div>
      ))}

      {/* Period & Rotation Builder */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Academic Period &amp; Schedule Generation
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure your term dates, recurrence, hybrid online/F2F rotation, and exceptions
              before activating your schedule.
            </p>
          </div>
          {editingTermId && (
            <button
              type="button"
              onClick={() => {
                setEditingTermId(undefined);
                setSelectedCorId(null);
                setTermName('');
                setRules([]);
                setExceptions([]);
              }}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              + New Term
            </button>
          )}
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* Import from Approved COR (College) */}
        {profile.academic_level === 'college' && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="text-xs font-bold text-slate-800">
              Import Verified Subjects from Approved COR
            </div>
            {approvedCors.length === 0 ? (
              <p className="text-xs text-slate-500">
                No approved COR found yet. Approve a COR in &ldquo;COR Processing&rdquo; first, or
                add subjects manually below.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {approvedCors.map((cor) => (
                  <button
                    key={cor.id}
                    type="button"
                    onClick={() => importFromCor(cor)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                      selectedCorId === cor.id
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {cor.file_name} ({cor.subjects.length} subjects)
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Term Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Academic Term Name *
            </label>
            <input
              type="text"
              value={termName}
              onChange={(e) => setTermName(e.target.value)}
              placeholder="e.g., 2nd Semester SY 2026-2027"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              First Class Date *
            </label>
            <input
              type="date"
              value={firstClassDate}
              onChange={(e) => setFirstClassDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Expected End Date *
            </label>
            <input
              type="date"
              value={expectedEndDate}
              onChange={(e) => setExpectedEndDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
        </div>

        {/* Hybrid Modality & Rotation Configuration */}
        <div className="rounded-xl border border-slate-200 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Class Modality &amp; Rotation</h3>
              <p className="text-xs text-slate-500">
                Explicit COR modalities are preserved; all other classes follow your configuration
                here.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={rotationEnabled}
                onChange={(e) => setRotationEnabled(e.target.checked)}
              />
              Enable Hybrid Rotation
            </label>
          </div>

          {rotationEnabled ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Starting Modality (Week 1)
                </label>
                <select
                  value={rotationStartModality}
                  onChange={(e) => setRotationStartModality(e.target.value as ModalityOption)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="Online">Online First</option>
                  <option value="F2F">F2F First</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Online Duration (days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={onlineDurationDays}
                  onChange={(e) => setOnlineDurationDays(Math.max(1, Number(e.target.value)))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <span className="text-[10px] text-slate-500">7 = 1 week, 28 = 1 month</span>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  F2F Duration (days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={f2fDurationDays}
                  onChange={(e) => setF2fDurationDays(Math.max(1, Number(e.target.value)))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <span className="text-[10px] text-slate-500">7 = 1 week, 14 = 2 weeks</span>
              </div>
            </div>
          ) : (
            <div className="max-w-xs">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Class Modality
              </label>
              <select
                value={defaultModality}
                onChange={(e) => setDefaultModality(e.target.value as ModalityOption)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="F2F">Face-to-Face (F2F)</option>
                <option value="Online">Online</option>
              </select>
            </div>
          )}

          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700 flex flex-wrap gap-4">
            <span>
              <strong>Rotation:</strong> {rotationSummary.rotationLabel}
            </span>
            <span>
              <strong>Current:</strong> {rotationSummary.currentModality}
            </span>
            <span>
              <strong>Next Week:</strong> {rotationSummary.nextWeekModality}
            </span>
            {rotationSummary.nextTransitionDate && (
              <span>
                <strong>Next Switch:</strong> {rotationSummary.nextTransitionDate}
              </span>
            )}
          </div>
        </div>

        {/* Subject Schedule Rules */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            Schedule Rules ({rules.length} subjects)
          </h3>

          {rules.length > 0 && (
            <div className="space-y-2">
              {rules.map((rule) => (
                <div
                  key={rule.id}
                  className="rounded-xl border border-slate-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {rule.subject_code}
                      {rule.subject_description ? ` — ${rule.subject_description}` : ''}
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {rule.class_days.join(', ')} • {rule.start_time} - {rule.end_time}
                      {rule.room ? ` • Room: ${rule.room}` : ''}
                      {rule.explicit_modality ? ` • COR Modality: ${rule.explicit_modality}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={rule.recurrence_pattern}
                      onChange={(e) => {
                        const pattern = e.target.value as RecurrencePattern;
                        setRules((prev) =>
                          prev.map((r) =>
                            r.id === rule.id
                              ? {
                                  ...r,
                                  recurrence_pattern: pattern,
                                  interval_weeks: pattern === 'alternating' ? 2 : 1,
                                }
                              : r
                          )
                        );
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="weekly">Weekly</option>
                      <option value="alternating">Alternating (Every 2w)</option>
                      <option value="flexible">Flexible</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setRules((prev) => prev.filter((r) => r.id !== rule.id))}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                      title="Remove rule"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Add manual subject rule */}
          <div className="rounded-xl border border-dashed border-slate-300 p-3 bg-slate-50/60 space-y-2.5">
            <div className="text-xs font-semibold text-slate-700">
              Add Subject Schedule Manually
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Code (e.g. MATH 1)"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={manualDesc}
                onChange={(e) => setManualDesc(e.target.value)}
                placeholder="Description"
                className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={manualDays}
                onChange={(e) => setManualDays(e.target.value)}
                placeholder="Days (MTH, TF)"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={manualStart}
                onChange={(e) => setManualStart(e.target.value)}
                placeholder="Start"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={manualEnd}
                  onChange={(e) => setManualEnd(e.target.value)}
                  placeholder="End"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={addManualRule}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Exceptions & Rotation Overrides */}
        <div className="rounded-xl border border-slate-200 p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            Schedule Exceptions &amp; Rotation Overrides ({exceptions.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input
              type="date"
              value={exDate}
              onChange={(e) => setExDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <select
              value={exRuleId}
              onChange={(e) => setExRuleId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Subjects</option>
              {rules.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.subject_code}
                </option>
              ))}
            </select>
            <select
              value={exType}
              onChange={(e) => setExType(e.target.value as ExceptionType)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="cancelled">Cancelled / Holiday</option>
              <option value="modality_override">Modality Override</option>
              <option value="room_override">Room Override</option>
            </select>
            <input
              type="text"
              value={exType === 'cancelled' ? exReason : exValue}
              onChange={(e) =>
                exType === 'cancelled' ? setExReason(e.target.value) : setExValue(e.target.value)
              }
              placeholder={
                exType === 'cancelled'
                  ? 'Reason (e.g. Holiday)'
                  : exType === 'modality_override'
                  ? 'Online or F2F'
                  : 'New Room'
              }
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={addException}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Add Exception
            </button>
          </div>

          {exceptions.length > 0 && (
            <div className="space-y-1.5">
              {exceptions.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
                >
                  <span>
                    <strong>{ex.exception_date}</strong> • {ex.exception_type.replace('_', ' ')}
                    {ex.override_modality ? ` → ${ex.override_modality}` : ''}
                    {ex.override_room ? ` → Room ${ex.override_room}` : ''}
                    {ex.reason ? ` (${ex.reason})` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => setExceptions((prev) => prev.filter((e) => e.id !== ex.id))}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Preview & Activation Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setShowPreview((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            {showPreview ? 'Hide Schedule Preview' : 'Preview Generated Schedule'}
          </button>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveOrActivate(false)}
              className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
            >
              Save Draft Period
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveOrActivate(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              <CalendarClock className="w-4 h-4" />
              {saving ? 'Generating...' : 'Confirm & Activate Schedule'}
            </button>
          </div>
        </div>

        {showPreview && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="text-xs font-bold text-slate-800">
              Schedule Preview ({previewOccurrences.length} total class occurrences from{' '}
              {firstClassDate} to {expectedEndDate})
            </div>
            <div className="max-h-56 overflow-y-auto space-y-1.5">
              {previewOccurrences.slice(0, 20).map((occ) => (
                <div
                  key={`${occ.rule_id}-${occ.occurrence_date}-${occ.start_time}`}
                  className={`flex flex-wrap items-center justify-between rounded-lg bg-white border px-3 py-2 text-xs ${
                    occ.is_cancelled ? 'border-rose-200 opacity-60 line-through' : 'border-slate-200'
                  }`}
                >
                  <span>
                    <strong>{occ.occurrence_date}</strong> • {occ.subject_code} ({occ.start_time} -{' '}
                    {occ.end_time})
                  </span>
                  <span className="font-semibold text-blue-700">
                    {occ.is_cancelled ? 'Cancelled' : occ.modality}
                    {occ.room ? ` • ${occ.room}` : ''}
                  </span>
                </div>
              ))}
              {previewOccurrences.length > 20 && (
                <p className="text-[11px] text-slate-500 text-center pt-1">
                  Showing first 20 of {previewOccurrences.length} occurrences.
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Saved & Historical Academic Terms */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-4 h-4 text-slate-600" />
            Configured Academic Terms ({terms.length})
          </h3>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="text-xs text-slate-500">Loading academic terms...</p>
        ) : terms.length === 0 ? (
          <p className="text-xs text-slate-500">No academic periods configured yet.</p>
        ) : (
          <div className="space-y-2.5">
            {terms.map((bundle) => (
              <div
                key={bundle.term.id}
                className="rounded-xl border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{bundle.term.name}</span>
                    <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-slate-700">
                      {bundle.term.status}
                    </span>
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    {bundle.term.first_class_date} → {bundle.term.expected_end_date} •{' '}
                    {bundle.rules.length} rules • {bundle.occurrenceCount} occurrences
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => loadBundleIntoEditor(bundle)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Open
                  </button>
                  {bundle.term.status !== 'archived' && (
                    <button
                      type="button"
                      onClick={() => void handleLifecycle(bundle.term.id, 'archived')}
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
