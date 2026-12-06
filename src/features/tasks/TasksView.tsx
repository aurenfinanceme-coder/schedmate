import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Circle,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { isReminderDue, isTaskOverdue, localIsoDate } from '../../lib/tasks/taskHelpers';
import type { ScheduleRule } from '../../types/schedule';
import type { AcademicTask, SyncStatus, TaskRecurrence, TaskStatus } from '../../types/task';
import { useAuth } from '../auth/AuthContext';
import { deleteTaskOfflineFirst, saveTaskOfflineFirst } from './taskService';

interface TasksViewProps {
  tasks: AcademicTask[];
  syncStatus: SyncStatus;
  rules: ScheduleRule[];
  activeTermId: string | null;
  onTasksChange: (tasks: AcademicTask[], syncStatus: SyncStatus) => void;
  onRetrySync: () => Promise<void>;
}

const SYNC_BADGE: Record<SyncStatus, string> = {
  Synced: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Syncing: 'bg-blue-50 text-blue-700 border-blue-200',
  Failed: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function TasksView({
  tasks,
  syncStatus,
  rules,
  activeTermId,
  onTasksChange,
  onRetrySync,
}: TasksViewProps) {
  const { user } = useAuth();
  const [filter, setFilter] = useState<'upcoming' | 'completed' | 'all'>('upcoming');

  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [instructions, setInstructions] = useState('');
  const [selectedRuleId, setSelectedRuleId] = useState<string>('');
  const [deadlineDate, setDeadlineDate] = useState(localIsoDate());
  const [deadlineTime, setDeadlineTime] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderMinutes, setReminderMinutes] = useState(60);
  const [recurrence, setRecurrence] = useState<TaskRecurrence>('none');
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  async function handleCreateTask(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(null);

    if (!title.trim()) {
      setError('Please enter a task title.');
      return;
    }
    if (!deadlineDate) {
      setError('Please select a deadline date.');
      return;
    }

    const matchedRule = rules.find((r) => r.id === selectedRuleId);

    const newTask: AcademicTask = {
      id: crypto.randomUUID(),
      user_id: user.id,
      term_id: activeTermId,
      rule_id: matchedRule ? matchedRule.id : null,
      subject_code: matchedRule ? matchedRule.subject_code : null,
      title: title.trim(),
      topic: topic.trim() || null,
      instructions: instructions.trim() || null,
      deadline_date: deadlineDate,
      // Do not invent a deadline time if user left it blank
      deadline_time: deadlineTime.trim() || null,
      reminder_enabled: reminderEnabled,
      reminder_minutes_before: reminderMinutes,
      recurrence,
      status: 'todo',
      completed_at: null,
      source: 'manual',
      classroom_url: null,
      classroom_coursework_id: null,
      sync_version: 1,
    };

    const res = await saveTaskOfflineFirst(user.id, newTask);
    onTasksChange(res.tasks, res.syncStatus);

    setTitle('');
    setTopic('');
    setInstructions('');
    setDeadlineTime('');
    setReminderEnabled(false);
    setRecurrence('none');
  }

  async function handleToggleDone(task: AcademicTask) {
    if (!user) return;
    const nextStatus: TaskStatus = task.status === 'done' ? 'todo' : 'done';
    const updated: AcademicTask = {
      ...task,
      status: nextStatus,
      completed_at: nextStatus === 'done' ? new Date().toISOString() : null,
    };
    const res = await saveTaskOfflineFirst(user.id, updated);
    onTasksChange(res.tasks, res.syncStatus);
  }

  async function handleDelete(taskId: string) {
    if (!user) return;
    const res = await deleteTaskOfflineFirst(user.id, taskId);
    onTasksChange(res.tasks, res.syncStatus);
  }

  const dueReminders = tasks.filter((t) => isReminderDue(t));

  const visibleTasks = tasks.filter((t) => {
    if (filter === 'upcoming') return t.status !== 'done';
    if (filter === 'completed') return t.status === 'done';
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Due Reminders Banner */}
      {dueReminders.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-900">
          <Bell className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <div>
            <div className="font-bold">Active Reminders ({dueReminders.length})</div>
            <ul className="mt-1 space-y-0.5">
              {dueReminders.map((t) => (
                <li key={t.id}>
                  <strong>{t.title}</strong> ({t.deadline_date}
                  {t.deadline_time ? ` at ${t.deadline_time}` : ''})
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Create Manual Activity */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-slate-900">Tasks &amp; Assignments</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Create activities offline or online. Marking Done is a local SchedMate action.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${SYNC_BADGE[syncStatus]}`}
            >
              {syncStatus}
            </span>
            {(syncStatus === 'Pending' || syncStatus === 'Failed') && (
              <button
                type="button"
                onClick={() => void onRetrySync()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Retry Sync
              </button>
            )}
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleCreateTask(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Software Engineering Lab 3"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Subject (optional)
              </label>
              <select
                value={selectedRuleId}
                onChange={(e) => setSelectedRuleId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="">General / No subject</option>
                {rules.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.subject_code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Deadline Date *
              </label>
              <input
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Deadline Time (optional)
              </label>
              <input
                type="time"
                value={deadlineTime}
                onChange={(e) => setDeadlineTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Topic</label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., ER Diagrams"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Recurrence</label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="none">One-time</option>
                <option value="weekly">Weekly</option>
                <option value="biweekly">Every 2 weeks</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Instructions / Notes (optional)
            </label>
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Add instructions or checklist notes (no file upload required)..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3 text-xs">
              <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => setReminderEnabled(e.target.checked)}
                />
                Enable reminder
              </label>
              {reminderEnabled && (
                <select
                  value={reminderMinutes}
                  onChange={(e) => setReminderMinutes(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                >
                  <option value={30}>30 min before</option>
                  <option value={60}>1 hour before</option>
                  <option value={1440}>1 day before</option>
                </select>
              )}
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Task
            </button>
          </div>
        </form>
      </section>

      {/* Task List */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
            {(['upcoming', 'completed', 'all'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 rounded-lg capitalize cursor-pointer ${
                  filter === tab ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500">{visibleTasks.length} items</span>
        </div>

        {visibleTasks.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            No tasks in this view.
          </p>
        ) : (
          <div className="space-y-2.5">
            {visibleTasks.map((task) => {
              const overdue = isTaskOverdue(task);
              const done = task.status === 'done';
              return (
                <div
                  key={task.id}
                  className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 text-xs ${
                    overdue
                      ? 'border-rose-200 bg-rose-50/40'
                      : done
                      ? 'border-slate-200 bg-slate-50/70 opacity-75'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => void handleToggleDone(task)}
                      className="mt-0.5 text-slate-400 hover:text-blue-600 cursor-pointer"
                      aria-label={done ? 'Mark as incomplete' : 'Mark as done'}
                    >
                      {done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Circle className="w-5 h-5" />
                      )}
                    </button>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-bold text-slate-900 ${done ? 'line-through' : ''}`}
                        >
                          {task.title}
                        </span>
                        {task.subject_code && (
                          <span className="rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                            {task.subject_code}
                          </span>
                        )}
                        {overdue && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                            <AlertTriangle className="w-3 h-3" />
                            Overdue
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500 mt-1">
                        Due: {task.deadline_date}
                        {task.deadline_time ? ` • ${task.deadline_time}` : ''}
                        {task.topic ? ` • ${task.topic}` : ''}
                        {task.recurrence !== 'none' ? ` • Repeats ${task.recurrence}` : ''}
                      </div>
                      {task.instructions && (
                        <p className="text-slate-600 mt-1 whitespace-pre-line">
                          {task.instructions}
                        </p>
                      )}
                      {task.classroom_url && (
                        <a
                          href={task.classroom_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 hover:underline mt-1"
                        >
                          Open in Google Classroom
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleDelete(task.id)}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                    title="Delete task"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
