import type { UserProfile } from '../../types/profile';
import type { AcademicTask } from '../../types/task';

export interface SchedMateBackupPayload {
  schemaVersion: 1;
  exportedAt: string;
  userId: string;
  profile: UserProfile | null;
  corDocuments: Record<string, unknown>[];
  corSubjects: Record<string, unknown>[];
  academicTerms: Record<string, unknown>[];
  scheduleRules: Record<string, unknown>[];
  scheduleExceptions: Record<string, unknown>[];
  classOccurrences: Record<string, unknown>[];
  tasks: AcademicTask[];
  subjectResources: Record<string, unknown>[];
}

export function validateBackupPayload(raw: unknown): SchedMateBackupPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid backup file: expected JSON object.');
  }
  const obj = raw as Partial<SchedMateBackupPayload>;
  if (obj.schemaVersion !== 1 || !Array.isArray(obj.tasks) || !Array.isArray(obj.academicTerms)) {
    throw new Error('Unsupported or corrupted SchedMate backup format.');
  }
  return obj as SchedMateBackupPayload;
}

export function exportTasksToCsv(tasks: AcademicTask[]): string {
  const header = ['Title', 'Subject', 'Deadline Date', 'Deadline Time', 'Status', 'Topic'];
  const escape = (val: string | null | undefined) =>
    `"${String(val ?? '').replace(/"/g, '""')}"`;

  const lines = [
    header.join(','),
    ...tasks.map((t) =>
      [
        escape(t.title),
        escape(t.subject_code),
        escape(t.deadline_date),
        escape(t.deadline_time),
        escape(t.status),
        escape(t.topic),
      ].join(',')
    ),
  ];
  return lines.join('\n');
}
