export type AcademicLevel = 'jhs' | 'shs' | 'college';

export type CollegeDepartment = 'BSCS' | 'BSEduc' | 'BSBA' | 'BSHM' | 'Other';

export type ThemeMode = 'minimalist' | 'dynamic';

export type AppLanguage = 'en' | 'tl-en';

export type AnimalAvatarId =
  | 'google'
  | 'polar_bear'
  | 'penguin'
  | 'elephant'
  | 'cat'
  | 'owl'
  | 'fox'
  | 'panda'
  | 'shiba'
  | 'none';

export interface UserProfile {
  id: string;
  email: string | null;
  full_name: string | null;
  student_number: string | null;
  school: string | null;
  academic_level: AcademicLevel | null;
  department: CollegeDepartment | null;
  high_school_track: string | null;
  year_level: string | null;
  animal_avatar: AnimalAvatarId;
  theme_mode: ThemeMode;
  accent_color: string;
  dynamic_character_id: string | null;
  language: AppLanguage;
  onboarding_completed: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ProfileUpdatePayload {
  full_name?: string | null;
  student_number?: string | null;
  school?: string | null;
  academic_level?: AcademicLevel | null;
  department?: CollegeDepartment | null;
  high_school_track?: string | null;
  year_level?: string | null;
  animal_avatar?: AnimalAvatarId;
  theme_mode?: ThemeMode;
  accent_color?: string;
  dynamic_character_id?: string | null;
  language?: AppLanguage;
  onboarding_completed?: boolean;
}
