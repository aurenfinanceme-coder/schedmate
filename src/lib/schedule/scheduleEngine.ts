import type { DayCode } from '../../types/cor';
import type {
  AcademicTerm,
  GeneratedOccurrence,
  ModalityOption,
  ScheduleException,
  ScheduleRule,
} from '../../types/schedule';

const DAY_INDEX_TO_CODE: DayCode[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parseUtcDate(dateIso: string): Date {
  const [y, m, d] = dateIso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function diffDaysUtc(fromIso: string, toIso: string): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.floor((parseUtcDate(toIso).getTime() - parseUtcDate(fromIso).getTime()) / msPerDay);
}

/**
 * Resolves the modality for a given date based on:
 * 1. Explicit COR modality (preserved if present)
 * 2. Hybrid rotation config (first_class_date, online_duration_days, f2f_duration_days, sequence)
 * 3. Default term modality (Online / F2F)
 * Never infers modality from the calendar alone.
 */
export function resolveModalityForDate(
  dateIso: string,
  term: Pick<
    AcademicTerm,
    | 'first_class_date'
    | 'rotation_enabled'
    | 'rotation_start_modality'
    | 'online_duration_days'
    | 'f2f_duration_days'
    | 'default_modality'
  >,
  explicitModality?: string | null
): string {
  if (explicitModality && explicitModality.trim().length > 0) {
    return explicitModality.trim();
  }

  if (term.rotation_enabled) {
    const startModality: ModalityOption = term.rotation_start_modality ?? 'Online';
    const onlineDays = Math.max(1, term.online_duration_days);
    const f2fDays = Math.max(1, term.f2f_duration_days);
    const cycleDays = onlineDays + f2fDays;
    const elapsed = diffDaysUtc(term.first_class_date, dateIso);

    if (elapsed < 0) {
      return startModality;
    }

    const pos = elapsed % cycleDays;
    if (startModality === 'Online') {
      return pos < onlineDays ? 'Online' : 'F2F';
    }
    return pos < f2fDays ? 'F2F' : 'Online';
  }

  return term.default_modality ?? 'F2F';
}

export interface RotationSummary {
  currentModality: string;
  nextWeekModality: string;
  rotationLabel: string;
  nextTransitionDate: string | null;
}

export function getRotationSummary(
  referenceDateIso: string,
  term: Pick<
    AcademicTerm,
    | 'first_class_date'
    | 'expected_end_date'
    | 'rotation_enabled'
    | 'rotation_start_modality'
    | 'online_duration_days'
    | 'f2f_duration_days'
    | 'default_modality'
  >
): RotationSummary {
  const effectiveRef =
    diffDaysUtc(term.first_class_date, referenceDateIso) < 0
      ? term.first_class_date
      : referenceDateIso;

  const currentModality = resolveModalityForDate(effectiveRef, term);
  const nextWeekDate = parseUtcDate(effectiveRef);
  nextWeekDate.setUTCDate(nextWeekDate.getUTCDate() + 7);
  const nextWeekIso = formatUtcDate(nextWeekDate);
  const nextWeekModality = resolveModalityForDate(nextWeekIso, term);

  if (!term.rotation_enabled) {
    return {
      currentModality,
      nextWeekModality: currentModality,
      rotationLabel: `Fixed (${currentModality})`,
      nextTransitionDate: null,
    };
  }

  let nextTransitionDate: string | null = null;
  const cursor = parseUtcDate(effectiveRef);
  for (let i = 1; i <= 90; i++) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const iso = formatUtcDate(cursor);
    if (diffDaysUtc(iso, term.expected_end_date) < 0) break;
    if (resolveModalityForDate(iso, term) !== currentModality) {
      nextTransitionDate = iso;
      break;
    }
  }

  const onlineLabel =
    term.online_duration_days % 7 === 0
      ? `${term.online_duration_days / 7}w Online`
      : `${term.online_duration_days}d Online`;
  const f2fLabel =
    term.f2f_duration_days % 7 === 0
      ? `${term.f2f_duration_days / 7}w F2F`
      : `${term.f2f_duration_days}d F2F`;

  const rotationLabel =
    term.rotation_start_modality === 'F2F'
      ? `${f2fLabel} → ${onlineLabel}`
      : `${onlineLabel} → ${f2fLabel}`;

  return {
    currentModality,
    nextWeekModality,
    rotationLabel,
    nextTransitionDate,
  };
}

/**
 * Generates bounded, deduplicated class occurrences from first_class_date to expected_end_date.
 * - Never generates occurrences before first_class_date.
 * - Never generates indefinite recurrence.
 * - Prevents duplicate occurrences using deterministic (rule_id, date, start_time) keys.
 */
export function generateClassOccurrences(
  term: AcademicTerm,
  rules: ScheduleRule[],
  exceptions: ScheduleException[]
): GeneratedOccurrence[] {
  if (!term.first_class_date || !term.expected_end_date) return [];
  if (diffDaysUtc(term.first_class_date, term.expected_end_date) < 0) return [];

  const startDate = parseUtcDate(term.first_class_date);
  const endDate = parseUtcDate(term.expected_end_date);
  const seenKeys = new Set<string>();
  const occurrences: GeneratedOccurrence[] = [];

  const cursor = new Date(startDate.getTime());
  while (cursor.getTime() <= endDate.getTime()) {
    const dateIso = formatUtcDate(cursor);
    const dayCode = DAY_INDEX_TO_CODE[cursor.getUTCDay()];
    const daysSinceStart = diffDaysUtc(term.first_class_date, dateIso);
    const weekIndex = Math.floor(daysSinceStart / 7);

    for (const rule of rules) {
      if (!rule.class_days.includes(dayCode)) continue;

      const interval =
        rule.recurrence_pattern === 'alternating'
          ? Math.max(2, rule.interval_weeks)
          : rule.recurrence_pattern === 'flexible'
          ? Math.max(1, rule.interval_weeks)
          : 1;

      if (weekIndex % interval !== 0) continue;

      // Apply matching exceptions (rule-specific overrides term-wide)
      const matchingExceptions = exceptions.filter(
        (ex) => ex.exception_date === dateIso && (ex.rule_id === null || ex.rule_id === rule.id)
      );

      let startTime = rule.start_time;
      let endTime = rule.end_time;
      let room = rule.room;
      let modality = resolveModalityForDate(dateIso, term, rule.explicit_modality);
      let isCancelled = false;
      let isOverride = false;
      const notes: string[] = [];

      for (const ex of matchingExceptions) {
        isOverride = true;
        if (ex.reason) notes.push(ex.reason);
        if (ex.exception_type === 'cancelled') {
          isCancelled = true;
        } else if (ex.exception_type === 'modality_override' && ex.override_modality) {
          modality = ex.override_modality;
        } else if (ex.exception_type === 'room_override') {
          room = ex.override_room;
        } else if (ex.exception_type === 'time_override') {
          if (ex.override_start_time) startTime = ex.override_start_time;
          if (ex.override_end_time) endTime = ex.override_end_time;
        }
      }

      const dedupeKey = `${rule.id}::${dateIso}::${startTime}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      occurrences.push({
        term_id: term.id,
        rule_id: rule.id,
        occurrence_date: dateIso,
        subject_code: rule.subject_code,
        subject_description: rule.subject_description,
        start_time: startTime,
        end_time: endTime,
        room,
        modality,
        is_cancelled: isCancelled,
        is_override: isOverride,
        note: notes.join(' • '),
      });
    }

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return occurrences;
}
