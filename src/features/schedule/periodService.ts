import { supabase } from '../../lib/supabase/client';
import { generateClassOccurrences } from '../../lib/schedule/scheduleEngine';
import type { DayCode } from '../../types/cor';
import type {
  AcademicTerm,
  RecurrencePattern,
  ScheduleException,
  ScheduleRule,
} from '../../types/schedule';

export interface TermBundle {
  term: AcademicTerm;
  rules: ScheduleRule[];
  exceptions: ScheduleException[];
  occurrenceCount: number;
}

export async function listAcademicTerms(userId: string): Promise<TermBundle[]> {
  const { data: terms, error: termErr } = await supabase
    .from('academic_terms')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (termErr) throw termErr;
  if (!terms || terms.length === 0) return [];

  const termIds = terms.map((t) => t.id as string);

  const [{ data: rules, error: rulesErr }, { data: exceptions, error: exErr }, { data: occs }] =
    await Promise.all([
      supabase
        .from('schedule_rules')
        .select('*')
        .eq('user_id', userId)
        .in('term_id', termIds)
        .order('created_at', { ascending: true }),
      supabase
        .from('schedule_exceptions')
        .select('*')
        .eq('user_id', userId)
        .in('term_id', termIds)
        .order('exception_date', { ascending: true }),
      supabase
        .from('class_occurrences')
        .select('term_id')
        .eq('user_id', userId)
        .in('term_id', termIds),
    ]);

  if (rulesErr) throw rulesErr;
  if (exErr) throw exErr;

  const occCountByTerm = new Map<string, number>();
  for (const row of occs ?? []) {
    const tid = row.term_id as string;
    occCountByTerm.set(tid, (occCountByTerm.get(tid) ?? 0) + 1);
  }

  return terms.map((t) => {
    const tid = t.id as string;
    const termRules: ScheduleRule[] = (rules ?? [])
      .filter((r) => r.term_id === tid)
      .map((r) => ({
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

    const termExceptions: ScheduleException[] = (exceptions ?? [])
      .filter((e) => e.term_id === tid)
      .map((e) => ({
        id: e.id as string,
        term_id: e.term_id as string,
        rule_id: (e.rule_id as string | null) ?? null,
        exception_date: e.exception_date as string,
        exception_type: e.exception_type as ScheduleException['exception_type'],
        override_modality: (e.override_modality as string) ?? '',
        override_room: (e.override_room as string) ?? '',
        override_start_time: (e.override_start_time as string) ?? '',
        override_end_time: (e.override_end_time as string) ?? '',
        reason: (e.reason as string) ?? '',
      }));

    return {
      term: t as AcademicTerm,
      rules: termRules,
      exceptions: termExceptions,
      occurrenceCount: occCountByTerm.get(tid) ?? 0,
    };
  });
}

export async function saveTermAndRules(
  userId: string,
  termInput: Omit<AcademicTerm, 'id' | 'user_id'> & { id?: string },
  rules: ScheduleRule[],
  exceptions: ScheduleException[]
): Promise<{ term: AcademicTerm; rules: ScheduleRule[]; exceptions: ScheduleException[] }> {
  const termPayload = {
    user_id: userId,
    cor_document_id: termInput.cor_document_id,
    name: termInput.name.trim(),
    academic_level: termInput.academic_level,
    first_class_date: termInput.first_class_date,
    expected_end_date: termInput.expected_end_date,
    actual_completion_date: termInput.actual_completion_date,
    status: termInput.status,
    rotation_enabled: termInput.rotation_enabled,
    rotation_start_modality: termInput.rotation_start_modality,
    online_duration_days: termInput.online_duration_days,
    f2f_duration_days: termInput.f2f_duration_days,
    default_modality: termInput.default_modality,
    activated_at: termInput.activated_at,
  };

  let savedTerm: AcademicTerm;
  if (termInput.id) {
    const { data, error } = await supabase
      .from('academic_terms')
      .update(termPayload)
      .eq('id', termInput.id)
      .eq('user_id', userId)
      .select('*')
      .single();
    if (error) throw error;
    savedTerm = data as AcademicTerm;
  } else {
    const { data, error } = await supabase
      .from('academic_terms')
      .insert(termPayload)
      .select('*')
      .single();
    if (error) throw error;
    savedTerm = data as AcademicTerm;
  }

  // Replace rules cleanly for this term
  await supabase
    .from('schedule_rules')
    .delete()
    .eq('term_id', savedTerm.id)
    .eq('user_id', userId);

  const ruleIdMap = new Map<string, string>();
  let savedRules: ScheduleRule[] = [];

  if (rules.length > 0) {
    const ruleRows = rules.map((r) => ({
      user_id: userId,
      term_id: savedTerm.id,
      cor_subject_id: r.cor_subject_id,
      subject_code: r.subject_code.trim(),
      subject_description: r.subject_description.trim(),
      class_days: r.class_days,
      start_time: r.start_time.trim(),
      end_time: r.end_time.trim(),
      room: r.room.trim(),
      instructor: r.instructor.trim() || null,
      explicit_modality: r.explicit_modality.trim() || null,
      recurrence_pattern: r.recurrence_pattern,
      interval_weeks: r.interval_weeks,
      color_hex: r.color_hex,
    }));

    const { data: insertedRules, error: rErr } = await supabase
      .from('schedule_rules')
      .insert(ruleRows)
      .select('*');
    if (rErr) throw rErr;

    savedRules = (insertedRules ?? []).map((ir, idx) => {
      const oldId = rules[idx]?.id;
      if (oldId) ruleIdMap.set(oldId, ir.id as string);
      return {
        id: ir.id as string,
        user_id: ir.user_id as string,
        term_id: ir.term_id as string,
        cor_subject_id: (ir.cor_subject_id as string | null) ?? null,
        subject_code: ir.subject_code as string,
        subject_description: (ir.subject_description as string) ?? '',
        class_days: (ir.class_days as DayCode[]) ?? [],
        start_time: ir.start_time as string,
        end_time: ir.end_time as string,
        room: (ir.room as string) ?? '',
        instructor: (ir.instructor as string) ?? '',
        explicit_modality: (ir.explicit_modality as string) ?? '',
        recurrence_pattern: ir.recurrence_pattern as RecurrencePattern,
        interval_weeks: Number(ir.interval_weeks ?? 1),
        color_hex: (ir.color_hex as string) ?? '#2563EB',
      };
    });
  }

  // Replace exceptions cleanly
  await supabase
    .from('schedule_exceptions')
    .delete()
    .eq('term_id', savedTerm.id)
    .eq('user_id', userId);

  let savedExceptions: ScheduleException[] = [];
  if (exceptions.length > 0) {
    const exRows = exceptions.map((ex) => ({
      user_id: userId,
      term_id: savedTerm.id,
      rule_id: ex.rule_id ? ruleIdMap.get(ex.rule_id) ?? null : null,
      exception_date: ex.exception_date,
      exception_type: ex.exception_type,
      override_modality: ex.override_modality || null,
      override_room: ex.override_room || null,
      override_start_time: ex.override_start_time || null,
      override_end_time: ex.override_end_time || null,
      reason: ex.reason || null,
    }));

    const { data: insertedEx, error: eErr } = await supabase
      .from('schedule_exceptions')
      .insert(exRows)
      .select('*');
    if (eErr) throw eErr;

    savedExceptions = (insertedEx ?? []).map((ie) => ({
      id: ie.id as string,
      term_id: ie.term_id as string,
      rule_id: (ie.rule_id as string | null) ?? null,
      exception_date: ie.exception_date as string,
      exception_type: ie.exception_type as ScheduleException['exception_type'],
      override_modality: (ie.override_modality as string) ?? '',
      override_room: (ie.override_room as string) ?? '',
      override_start_time: (ie.override_start_time as string) ?? '',
      override_end_time: (ie.override_end_time as string) ?? '',
      reason: (ie.reason as string) ?? '',
    }));
  }

  return { term: savedTerm, rules: savedRules, exceptions: savedExceptions };
}

export async function activateAcademicTerm(
  userId: string,
  termInput: Omit<AcademicTerm, 'id' | 'user_id'> & { id?: string },
  rules: ScheduleRule[],
  exceptions: ScheduleException[]
): Promise<{ term: AcademicTerm; rules: ScheduleRule[]; exceptions: ScheduleException[]; generatedCount: number }> {
  const { term, rules: savedRules, exceptions: savedExceptions } = await saveTermAndRules(
    userId,
    {
      ...termInput,
      status: 'active',
      activated_at: new Date().toISOString(),
    },
    rules,
    exceptions
  );

  // Clear previous generated occurrences for this term before regenerating
  await supabase
    .from('class_occurrences')
    .delete()
    .eq('term_id', term.id)
    .eq('user_id', userId);

  const occurrences = generateClassOccurrences(term, savedRules, savedExceptions);

  if (occurrences.length > 0) {
    const rows = occurrences.map((o) => ({
      user_id: userId,
      ...o,
    }));

    // Upsert with unique constraint to guarantee zero duplicate occurrences
    const { error: occErr } = await supabase
      .from('class_occurrences')
      .upsert(rows, { onConflict: 'term_id,rule_id,occurrence_date,start_time' });

    if (occErr) throw occErr;
  }

  return {
    term,
    rules: savedRules,
    exceptions: savedExceptions,
    generatedCount: occurrences.length,
  };
}

export async function updateTermLifecycle(
  userId: string,
  termId: string,
  status: 'completed' | 'archived',
  actualCompletionDate?: string
): Promise<void> {
  const patch: Record<string, unknown> = { status };
  if (actualCompletionDate) {
    patch.actual_completion_date = actualCompletionDate;
  }
  const { error } = await supabase
    .from('academic_terms')
    .update(patch)
    .eq('id', termId)
    .eq('user_id', userId);
  if (error) throw error;
}
