import { supabase } from '../../lib/supabase/client';
import type { DayCode } from '../../types/cor';
import type {
  AcademicTerm,
  GeneratedOccurrence,
  RecurrencePattern,
  ScheduleRule,
} from '../../types/schedule';

export interface ActiveAcademicState {
  activeTerm: AcademicTerm | null;
  rules: ScheduleRule[];
  occurrences: GeneratedOccurrence[];
  fromCache: boolean;
}

const CACHE_KEY_PREFIX = 'schedmate_active_academic_';

function saveAcademicCache(userId: string, state: Omit<ActiveAcademicState, 'fromCache'>) {
  try {
    localStorage.setItem(`${CACHE_KEY_PREFIX}${userId}`, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function loadAcademicCache(userId: string): ActiveAcademicState {
  try {
    const raw = localStorage.getItem(`${CACHE_KEY_PREFIX}${userId}`);
    if (!raw) {
      return { activeTerm: null, rules: [], occurrences: [], fromCache: true };
    }
    const parsed = JSON.parse(raw) as Omit<ActiveAcademicState, 'fromCache'>;
    return { ...parsed, fromCache: true };
  } catch {
    return { activeTerm: null, rules: [], occurrences: [], fromCache: true };
  }
}

export async function fetchActiveAcademicState(userId: string): Promise<ActiveAcademicState> {
  try {
    const { data: terms, error: termErr } = await supabase
      .from('academic_terms')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('activated_at', { ascending: false })
      .limit(1);

    if (termErr) throw termErr;

    const activeTerm = (terms?.[0] as AcademicTerm | undefined) ?? null;
    if (!activeTerm) {
      const empty = { activeTerm: null, rules: [], occurrences: [] };
      saveAcademicCache(userId, empty);
      return { ...empty, fromCache: false };
    }

    const [{ data: rawRules, error: rErr }, { data: rawOccs, error: oErr }] = await Promise.all([
      supabase
        .from('schedule_rules')
        .select('*')
        .eq('user_id', userId)
        .eq('term_id', activeTerm.id)
        .order('created_at', { ascending: true }),
      supabase
        .from('class_occurrences')
        .select('*')
        .eq('user_id', userId)
        .eq('term_id', activeTerm.id)
        .order('occurrence_date', { ascending: true }),
    ]);

    if (rErr) throw rErr;
    if (oErr) throw oErr;

    const rules: ScheduleRule[] = (rawRules ?? []).map((r) => ({
      id: r.id as string,
      user_id: r.user_id as string,
      term_id: r.term_id as string,
      cor_subject_id: (r.cor_subject_id as string | null) ?? null,
      subject_code: r.subject_code as string,
      subject_description: (r.subject_description as string) ?? '',
      class_days: ((r.class_days as string[]) ?? []) as DayCode[],
      start_time: r.start_time as string,
      end_time: r.end_time as string,
      room: (r.room as string) ?? '',
      instructor: (r.instructor as string) ?? '',
      explicit_modality: (r.explicit_modality as string) ?? '',
      recurrence_pattern: r.recurrence_pattern as RecurrencePattern,
      interval_weeks: Number(r.interval_weeks ?? 1),
      color_hex: (r.color_hex as string) ?? '#2563EB',
    }));

    const occurrences: GeneratedOccurrence[] = (rawOccs ?? []).map((o) => ({
      term_id: o.term_id as string,
      rule_id: o.rule_id as string,
      occurrence_date: o.occurrence_date as string,
      subject_code: o.subject_code as string,
      subject_description: (o.subject_description as string) ?? '',
      start_time: o.start_time as string,
      end_time: o.end_time as string,
      room: (o.room as string) ?? '',
      modality: o.modality as string,
      is_cancelled: Boolean(o.is_cancelled),
      is_override: Boolean(o.is_override),
      note: (o.note as string) ?? '',
    }));

    const state = { activeTerm, rules, occurrences };
    saveAcademicCache(userId, state);
    return { ...state, fromCache: false };
  } catch {
    return loadAcademicCache(userId);
  }
}

export async function updateScheduleRuleDetails(
  userId: string,
  ruleId: string,
  patch: { room?: string; instructor?: string }
): Promise<void> {
  const { error } = await supabase
    .from('schedule_rules')
    .update({
      room: patch.room !== undefined ? patch.room.trim() : undefined,
      instructor: patch.instructor !== undefined ? patch.instructor.trim() || null : undefined,
    })
    .eq('id', ruleId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function deleteClassOccurrence(
  userId: string,
  termId: string,
  ruleId: string,
  occurrenceDate: string,
  startTime: string
): Promise<void> {
  const { error } = await supabase
    .from('class_occurrences')
    .delete()
    .eq('user_id', userId)
    .eq('term_id', termId)
    .eq('rule_id', ruleId)
    .eq('occurrence_date', occurrenceDate)
    .eq('start_time', startTime);
  if (error) throw error;
}
