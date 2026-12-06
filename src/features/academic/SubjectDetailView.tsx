import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { createSubjectResource, deleteSubjectResource } from '../study/resourceService';
import { saveTaskOfflineFirst } from '../tasks/taskService';
import type { GeneratedOccurrence, ScheduleRule } from '../../types/schedule';
import type { ResourceType, SubjectResource } from '../../types/study';
import type { AcademicTask, SyncStatus } from '../../types/task';
import { useAuth } from '../auth/AuthContext';

interface SubjectDetailViewProps {
  rule: ScheduleRule;
  occurrences: GeneratedOccurrence[];
  tasks: AcademicTask[];
  resources: SubjectResource[];
  onBack: () => void;
  onResourcesChange: () => Promise<void>;
  onTasksChange: (tasks: AcademicTask[], syncStatus: SyncStatus) => void;
  onOpenStudyAssistant: (subjectCode: string) => void;
}

export function SubjectDetailView({
  rule,
  occurrences,
  tasks,
  resources,
  onBack,
  onResourcesChange,
  onTasksChange,
  onOpenStudyAssistant,
}: SubjectDetailViewProps) {
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [resourceType, setResourceType] = useState<ResourceType>('note');
  const [url, setUrl] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const subjectOccurrences = occurrences
    .filter((o) => o.rule_id === rule.id)
    .slice(0, 6);
  const subjectTasks = tasks.filter(
    (t) => t.rule_id === rule.id || t.subject_code === rule.subject_code
  );
  const subjectResources = resources.filter(
    (r) => r.rule_id === rule.id || r.subject_code === rule.subject_code
  );

  async function handleAddResource(e: FormEvent) {
    e.preventDefault();
    if (!user || !title.trim()) return;
    setSaving(true);
    try {
      await createSubjectResource(user.id, {
        rule_id: rule.id,
        subject_code: rule.subject_code,
        title: title.trim(),
        resource_type: resourceType,
        url: url.trim() || null,
        content: content.trim(),
      });
      setTitle('');
      setUrl('');
      setContent('');
      await onResourcesChange();
    } finally {
      setSaving(false);
    }
  }

  async function handleTextFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    setTitle(file.name.replace(/\.[^.]+$/, ''));
    setResourceType('study_material');
    setContent(text.slice(0, 20000));
  }

  async function handleToggleTask(task: AcademicTask) {
    if (!user) return;
    const nextStatus = task.status === 'done' ? 'todo' : 'done';
    const res = await saveTaskOfflineFirst(user.id, {
      ...task,
      status: nextStatus,
      completed_at: nextStatus === 'done' ? new Date().toISOString() : null,
    });
    onTasksChange(res.tasks, res.syncStatus);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to My Subjects
          </button>

          <button
            type="button"
            onClick={() => onOpenStudyAssistant(rule.subject_code)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            Search Notes in Study Assistant
          </button>
        </div>

        <div className="flex items-start gap-3">
          <span
            className="w-3 h-12 rounded-full shrink-0"
            style={{ backgroundColor: rule.color_hex }}
          />
          <div>
            <h1 className="text-xl font-bold text-slate-900">{rule.subject_code}</h1>
            <p className="text-sm text-slate-600">{rule.subject_description}</p>
            <p className="text-xs text-slate-500 mt-1">
              {rule.class_days.join(', ')} • {rule.start_time} – {rule.end_time}
              {rule.room ? ` • Room: ${rule.room}` : ''}
              {rule.instructor ? ` • Instructor: ${rule.instructor}` : ''}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Associated Schedules */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-600" />
            Upcoming Class Sessions
          </h2>
          {subjectOccurrences.length === 0 ? (
            <p className="text-xs text-slate-500">No upcoming sessions in active term.</p>
          ) : (
            <div className="space-y-2">
              {subjectOccurrences.map((occ) => (
                <div
                  key={`${occ.occurrence_date}-${occ.start_time}`}
                  className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs flex justify-between"
                >
                  <span>
                    <strong>{occ.occurrence_date}</strong> • {occ.start_time} – {occ.end_time}
                  </span>
                  <span className="font-semibold text-blue-700">
                    {occ.is_cancelled ? 'Cancelled' : occ.modality}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Subject Tasks */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-slate-900">
            Subject Tasks ({subjectTasks.length})
          </h2>
          {subjectTasks.length === 0 ? (
            <p className="text-xs text-slate-500">No tasks linked to {rule.subject_code} yet.</p>
          ) : (
            <div className="space-y-2">
              {subjectTasks.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => void handleToggleTask(t)}
                    className="flex items-center gap-2 text-left cursor-pointer"
                  >
                    {t.status === 'done' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span className={t.status === 'done' ? 'line-through text-slate-500' : 'font-semibold text-slate-900'}>
                      {t.title}
                    </span>
                  </button>
                  <span className="text-[11px] text-slate-500">{t.deadline_date}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Subject Resources & Study Notes */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Subject Resources &amp; Study Notes ({subjectResources.length})
            </h2>
            <p className="text-xs text-slate-500">
              Notes and materials saved here are indexed automatically for Study Assistant search.
            </p>
          </div>
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Import .txt / .md Note
            <input
              type="file"
              accept=".txt,.md,text/plain,text/markdown"
              onChange={(e) => void handleTextFileUpload(e)}
              className="sr-only"
            />
          </label>
        </div>

        <form onSubmit={(e) => void handleAddResource(e)} className="space-y-3 rounded-xl bg-slate-50 p-4 border border-slate-200">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Resource or note title *"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <select
              value={resourceType}
              onChange={(e) => setResourceType(e.target.value as ResourceType)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="note">Study Note</option>
              <option value="study_material">Study Material</option>
              <option value="link">Reference Link</option>
            </select>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Optional URL (https://...)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>
          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Paste lecture notes, definitions, or key concepts..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Resource'}
          </button>
        </form>

        {subjectResources.length > 0 && (
          <div className="space-y-2.5">
            {subjectResources.map((res) => (
              <div
                key={res.id}
                className="rounded-xl border border-slate-200 p-4 text-xs flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5 text-blue-600" />
                    <span className="font-bold text-slate-900">{res.title}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      {res.resource_type.replace('_', ' ')}
                    </span>
                  </div>
                  {res.content && (
                    <p className="text-slate-600 line-clamp-3 whitespace-pre-line">{res.content}</p>
                  )}
                  {res.url && (
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                    >
                      Open Link
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void deleteSubjectResource(user.id, res.id).then(onResourcesChange)}
                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                  title="Delete resource"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
