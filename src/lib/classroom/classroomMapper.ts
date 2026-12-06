import type { AcademicTask } from '../../types/task';

export const CLASSROOM_MINIMAL_SCOPES = [
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.me.readonly',
] as const;

export interface ClassroomCourse {
  id: string;
  name: string;
  section?: string;
}

export interface ClassroomCourseWork {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  alternateLink?: string;
  dueDate?: { year: number; month: number; day: number };
  dueTime?: { hours?: number; minutes?: number };
  updateTime?: string;
}

export interface ClassroomImportCandidate {
  courseworkId: string;
  courseId: string;
  courseName: string;
  title: string;
  description: string | null;
  deadlineDate: string;
  deadlineTime: string | null;
  classroomUrl: string | null;
}

export interface ClassroomConflict {
  candidate: ClassroomImportCandidate;
  existingTask: AcademicTask;
}

export function formatClassroomDueDate(due?: { year: number; month: number; day: number }): string {
  if (!due || !due.year || !due.month || !due.day) {
    return new Date().toISOString().slice(0, 10);
  }
  return `${due.year}-${String(due.month).padStart(2, '0')}-${String(due.day).padStart(2, '0')}`;
}

export function formatClassroomDueTime(dueTime?: { hours?: number; minutes?: number }): string | null {
  if (!dueTime || dueTime.hours === undefined) return null;
  const hh = String(dueTime.hours).padStart(2, '0');
  const mm = String(dueTime.minutes ?? 0).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function mapCourseworkToCandidate(
  cw: ClassroomCourseWork,
  courseName: string
): ClassroomImportCandidate {
  return {
    courseworkId: cw.id,
    courseId: cw.courseId,
    courseName,
    title: cw.title,
    description: cw.description?.trim() || null,
    deadlineDate: formatClassroomDueDate(cw.dueDate),
    deadlineTime: formatClassroomDueTime(cw.dueTime),
    classroomUrl: cw.alternateLink ?? null,
  };
}

export function candidateToAcademicTask(
  candidate: ClassroomImportCandidate,
  userId: string,
  existingTask?: AcademicTask
): AcademicTask {
  return {
    id: existingTask?.id ?? crypto.randomUUID(),
    user_id: userId,
    term_id: existingTask?.term_id ?? null,
    rule_id: existingTask?.rule_id ?? null,
    subject_code: existingTask?.subject_code ?? candidate.courseName.slice(0, 20),
    title: candidate.title,
    topic: existingTask?.topic ?? candidate.courseName,
    instructions: candidate.description,
    deadline_date: candidate.deadlineDate,
    deadline_time: candidate.deadlineTime,
    reminder_enabled: existingTask?.reminder_enabled ?? false,
    reminder_minutes_before: existingTask?.reminder_minutes_before ?? 60,
    recurrence: existingTask?.recurrence ?? 'none',
    status: existingTask?.status ?? 'todo',
    completed_at: existingTask?.completed_at ?? null,
    source: 'classroom',
    classroom_url: candidate.classroomUrl,
    classroom_coursework_id: candidate.courseworkId,
    sync_version: existingTask?.sync_version ?? 1,
  };
}

/**
 * Separates net-new Classroom items from items that already exist locally (preserving local edits).
 */
export function partitionClassroomImports(
  candidates: ClassroomImportCandidate[],
  existingTasks: AcademicTask[]
): {
  fresh: ClassroomImportCandidate[];
  conflicts: ClassroomConflict[];
} {
  const byCourseworkId = new Map<string, AcademicTask>();
  for (const t of existingTasks) {
    if (t.classroom_coursework_id) {
      byCourseworkId.set(t.classroom_coursework_id, t);
    }
  }

  const fresh: ClassroomImportCandidate[] = [];
  const conflicts: ClassroomConflict[] = [];

  for (const c of candidates) {
    const existing = byCourseworkId.get(c.courseworkId);
    if (existing) {
      conflicts.push({ candidate: c, existingTask: existing });
    } else {
      fresh.push(c);
    }
  }

  return { fresh, conflicts };
}
