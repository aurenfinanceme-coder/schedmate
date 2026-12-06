export type CorStatus =
  | 'uploaded'
  | 'pending'
  | 'needs_correction'
  | 'approved'
  | 'replaced'
  | 'archived';

export type DayCode = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export interface CorSubjectDraft {
  localId: string;
  id?: string;
  subject_code: string;
  subject_description: string;
  class_days: DayCode[];
  raw_days: string;
  start_time: string;
  end_time: string;
  room: string;
  modality: string;
  instructor: string;
  confidence: number | null;
  needs_verification: boolean;
}

export interface CorDocumentDraft {
  id?: string;
  file_name: string;
  file_type: string;
  status: CorStatus;
  student_name: string;
  student_number: string;
  school: string;
  course: string;
  year_level: string;
  academic_term: string;
  raw_ocr_text: string;
  overall_confidence: number | null;
  replaced_by_id?: string | null;
  verified_at?: string | null;
  created_at?: string;
  updated_at?: string;
  subjects: CorSubjectDraft[];
}

export interface OcrWordBox {
  text: string;
  confidence: number;
  bbox: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  };
}
