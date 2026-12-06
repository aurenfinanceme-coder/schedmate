import type { AcademicTask } from '../../types/task';

export function localIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Determines whether a task is overdue without inventing a deadline time.
 * If deadline_time is null, a task is overdue only once deadline_date < today.
 */
export function isTaskOverdue(task: AcademicTask, now: Date = new Date()): boolean {
  if (task.status === 'done') return false;
  const today = localIsoDate(now);
  if (task.deadline_date < today) return true;
  if (task.deadline_date > today) return false;
  if (!task.deadline_time) return false;

  const [hh, mm] = task.deadline_time.split(':').map(Number);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return false;

  const deadlineDt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0);
  return now.getTime() > deadlineDt.getTime();
}

/**
 * Checks whether an in-app reminder should be surfaced for this task.
 */
export function isReminderDue(task: AcademicTask, now: Date = new Date()): boolean {
  if (!task.reminder_enabled || task.status === 'done') return false;
  const [y, m, d] = task.deadline_date.split('-').map(Number);
  if (!y || !m || !d) return false;

  let hh = 9;
  let mm = 0;
  if (task.deadline_time) {
    const parts = task.deadline_time.split(':').map(Number);
    if (Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      hh = parts[0];
      mm = parts[1];
    }
  }

  const targetMs = new Date(y, m - 1, d, hh, mm, 0).getTime();
  const reminderWindowMs = Math.max(5, task.reminder_minutes_before) * 60 * 1000;
  const diff = targetMs - now.getTime();
  return diff <= reminderWindowMs && diff >= -24 * 60 * 60 * 1000;
}

/**
 * Expands a task's deadline date across [rangeStartIso, rangeEndIso] for recurring tasks.
 */
export function expandTaskDatesInRange(
  task: AcademicTask,
  rangeStartIso: string,
  rangeEndIso: string
): string[] {
  if (task.recurrence === 'none') {
    return task.deadline_date >= rangeStartIso && task.deadline_date <= rangeEndIso
      ? [task.deadline_date]
      : [];
  }

  const dates: string[] = [];
  const [y, m, d] = task.deadline_date.split('-').map(Number);
  const cursor = new Date(Date.UTC(y, m - 1, d));
  const [ey, em, ed] = rangeEndIso.split('-').map(Number);
  const endMs = Date.UTC(ey, em - 1, ed);

  let guard = 0;
  while (cursor.getTime() <= endMs && guard < 120) {
    guard++;
    const iso = cursor.toISOString().slice(0, 10);
    if (iso >= rangeStartIso && iso <= rangeEndIso) {
      dates.push(iso);
    }

    if (task.recurrence === 'weekly') {
      cursor.setUTCDate(cursor.getUTCDate() + 7);
    } else if (task.recurrence === 'biweekly') {
      cursor.setUTCDate(cursor.getUTCDate() + 14);
    } else if (task.recurrence === 'monthly') {
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    } else {
      break;
    }
  }

  return dates;
}
