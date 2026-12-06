export type TaskStatus = 'todo' | 'in_progress' | 'done';

export type TaskRecurrence = 'none' | 'weekly' | 'biweekly' | 'monthly';

export type SyncStatus = 'Synced' | 'Pending' | 'Syncing' | 'Failed';

export interface AcademicTask {
  id: string;
  user_id: string;
  term_id: string | null;
  rule_id: string | null;
  subject_code: string | null;
  title: string;
  topic: string | null;
  instructions: string | null;
  deadline_date: string; // YYYY-MM-DD
  deadline_time: string | null; // Optional HH:mm or null
  reminder_enabled: boolean;
  reminder_minutes_before: number;
  recurrence: TaskRecurrence;
  status: TaskStatus;
  completed_at: string | null;
  source: 'manual' | 'classroom';
  classroom_url: string | null;
  classroom_coursework_id: string | null;
  sync_version: number;
  created_at?: string;
  updated_at?: string;
}

export interface PendingTaskMutation {
  idempotencyKey: string;
  operation: 'upsert' | 'delete';
  taskId: string;
  payload?: AcademicTask;
  createdAt: string;
}
