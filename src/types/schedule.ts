import type { DayCode } from './cor';
import type { AcademicLevel } from './profile';

export type TermStatus = 'draft' | 'active' | 'completed' | 'archived';

export type ModalityOption = 'Online' | 'F2F';

export type RecurrencePattern = 'weekly' | 'alternating' | 'flexible';

export type ExceptionType =
  | 'cancelled'
  | 'modality_override'
  | 'room_override'
  | 'time_override';

export interface AcademicTerm {
  id: string;
  user_id: string;
  cor_document_id: string | null;
  name: string;
  academic_level: AcademicLevel;
  first_class_date: string; // YYYY-MM-DD
  expected_end_date: string; // YYYY-MM-DD
  actual_completion_date: string | null;
  status: TermStatus;
  rotation_enabled: boolean;
  rotation_start_modality: ModalityOption | null;
  online_duration_days: number;
  f2f_duration_days: number;
  default_modality: ModalityOption | 'Hybrid' | null;
  activated_at: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ScheduleRule {
  id: string;
  user_id?: string;
  term_id?: string;
  cor_subject_id: string | null;
  subject_code: string;
  subject_description: string;
  class_days: DayCode[];
  start_time: string;
  end_time: string;
  room: string;
  instructor: string;
  explicit_modality: string;
  recurrence_pattern: RecurrencePattern;
  interval_weeks: number;
  color_hex: string;
}

export interface ScheduleException {
  id: string;
  term_id?: string;
  rule_id: string | null; // null = applies to all classes on that date
  exception_date: string; // YYYY-MM-DD
  exception_type: ExceptionType;
  override_modality: string;
  override_room: string;
  override_start_time: string;
  override_end_time: string;
  reason: string;
}

export interface GeneratedOccurrence {
  term_id: string;
  rule_id: string;
  occurrence_date: string;
  subject_code: string;
  subject_description: string;
  start_time: string;
  end_time: string;
  room: string;
  modality: string;
  is_cancelled: boolean;
  is_override: boolean;
  note: string;
}
