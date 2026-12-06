import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateClassOccurrences,
  getRotationSummary,
  resolveModalityForDate,
} from '../src/lib/schedule/scheduleEngine.ts';
import {
  buildWeeklyScheduleCsv,
  parseTimeToMinutes,
} from '../src/lib/schedule/scheduleExporter.ts';
import type { AcademicTerm, ScheduleException, ScheduleRule } from '../src/types/schedule.ts';

const baseTerm: AcademicTerm = {
  id: 'term-1',
  user_id: 'user-1',
  cor_document_id: 'cor-1',
  name: '2nd Semester SY 2026-2027',
  academic_level: 'college',
  first_class_date: '2026-12-07', // Monday
  expected_end_date: '2026-12-20', // 2 weeks
  actual_completion_date: null,
  status: 'active',
  rotation_enabled: true,
  rotation_start_modality: 'Online',
  online_duration_days: 7,
  f2f_duration_days: 7,
  default_modality: 'Hybrid',
  activated_at: null,
};

test('resolveModalityForDate alternates 1w Online / 1w F2F and preserves explicit COR modality', () => {
  assert.equal(resolveModalityForDate('2026-12-07', baseTerm), 'Online');
  assert.equal(resolveModalityForDate('2026-12-13', baseTerm), 'Online');
  assert.equal(resolveModalityForDate('2026-12-14', baseTerm), 'F2F');
  assert.equal(resolveModalityForDate('2026-12-20', baseTerm), 'F2F');

  // Explicit COR modality overrides rotation
  assert.equal(resolveModalityForDate('2026-12-07', baseTerm, 'F2F'), 'F2F');
});

test('getRotationSummary reports current week, next week, and next transition date', () => {
  const summary = getRotationSummary('2026-12-07', baseTerm);
  assert.equal(summary.currentModality, 'Online');
  assert.equal(summary.nextWeekModality, 'F2F');
  assert.equal(summary.nextTransitionDate, '2026-12-14');
});

test('generateClassOccurrences bounds dates, applies exceptions, supports alternating, and prevents duplicates', () => {
  const rules: ScheduleRule[] = [
    {
      id: 'r1',
      cor_subject_id: null,
      subject_code: 'CS-112',
      subject_description: 'Software Engineering 1',
      class_days: ['Mon', 'Thu'], // MTH
      start_time: '5:00 PM',
      end_time: '6:30 PM',
      room: 'TBA',
      instructor: '',
      explicit_modality: '',
      recurrence_pattern: 'weekly',
      interval_weeks: 1,
      color_hex: '#2563EB',
    },
    {
      id: 'r1', // Intentional duplicate rule ID to verify deduplication
      cor_subject_id: null,
      subject_code: 'CS-112',
      subject_description: 'Software Engineering 1',
      class_days: ['Mon', 'Thu'],
      start_time: '5:00 PM',
      end_time: '6:30 PM',
      room: 'TBA',
      instructor: '',
      explicit_modality: '',
      recurrence_pattern: 'weekly',
      interval_weeks: 1,
      color_hex: '#2563EB',
    },
    {
      id: 'r2',
      cor_subject_id: null,
      subject_code: 'LAB-1',
      subject_description: 'Alternating Lab',
      class_days: ['Tue'],
      start_time: '8:00 AM',
      end_time: '10:00 AM',
      room: 'CL-1',
      instructor: '',
      explicit_modality: 'F2F',
      recurrence_pattern: 'alternating',
      interval_weeks: 2,
      color_hex: '#059669',
    },
  ];

  const exceptions: ScheduleException[] = [
    {
      id: 'ex1',
      rule_id: null,
      exception_date: '2026-12-10',
      exception_type: 'cancelled',
      override_modality: '',
      override_room: '',
      override_start_time: '',
      override_end_time: '',
      reason: 'School Event',
    },
  ];

  const occs = generateClassOccurrences(baseTerm, rules, exceptions);

  // CS-112: Dec 7 (Mon), Dec 10 (Thu - cancelled), Dec 14 (Mon), Dec 17 (Thu) = 4 (deduped!)
  // LAB-1 (alternating 2w): Dec 8 (Tue) only (Dec 15 skipped) = 1
  assert.equal(occs.length, 5);
  assert.equal(occs.every((o) => o.occurrence_date >= baseTerm.first_class_date), true);
  assert.equal(occs.every((o) => o.occurrence_date <= baseTerm.expected_end_date), true);

  const cancelled = occs.find((o) => o.occurrence_date === '2026-12-10');
  assert.equal(cancelled?.is_cancelled, true);
  assert.equal(cancelled?.note, 'School Event');

  const lab = occs.find((o) => o.subject_code === 'LAB-1');
  assert.equal(lab?.modality, 'F2F');
});

test('parseTimeToMinutes and buildWeeklyScheduleCsv format one-week schedule accurately', () => {
  assert.equal(parseTimeToMinutes('8:00 AM'), 480);
  assert.equal(parseTimeToMinutes('3:30:00 PM'), 930);

  const csv = buildWeeklyScheduleCsv(
    [
      {
        dayLabel: 'Monday',
        dateIso: '2026-12-07',
        occurrence: {
          term_id: 't1',
          rule_id: 'r1',
          occurrence_date: '2026-12-07',
          subject_code: 'CS-112',
          subject_description: 'Software Engineering 1',
          start_time: '5:00 PM',
          end_time: '6:30 PM',
          room: 'TBA',
          modality: 'Online',
          is_cancelled: false,
          is_override: false,
          note: '',
        },
      },
    ],
    '2026-12-07 to 2026-12-13'
  );
  assert.equal(csv.includes('SCHEDMATE | MY WEEKLY SCHEDULE'), true);
  assert.equal(csv.includes('CS-112'), true);
  assert.equal(csv.includes('Scheduled class entries,1'), true);
});
