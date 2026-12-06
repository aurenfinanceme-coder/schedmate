import test from 'node:test';
import assert from 'node:assert/strict';
import {
  expandTaskDatesInRange,
  isReminderDue,
  isTaskOverdue,
} from '../src/lib/tasks/taskHelpers.ts';
import type { AcademicTask } from '../src/types/task.ts';

const baseTask: AcademicTask = {
  id: 't1',
  user_id: 'u1',
  term_id: 'term-1',
  rule_id: 'r1',
  subject_code: 'CS-112',
  title: 'ER Diagram Lab',
  topic: null,
  instructions: null,
  deadline_date: '2026-12-07',
  deadline_time: null,
  reminder_enabled: true,
  reminder_minutes_before: 60,
  recurrence: 'none',
  status: 'todo',
  completed_at: null,
  source: 'manual',
  classroom_url: null,
  classroom_coursework_id: null,
  sync_version: 1,
};

test('isTaskOverdue does not invent a deadline time when deadline_time is null', () => {
  const sameDayLate = new Date(2026, 11, 7, 23, 30, 0); // Dec 7, 2026 11:30 PM
  assert.equal(isTaskOverdue(baseTask, sameDayLate), false);

  const nextDay = new Date(2026, 11, 8, 8, 0, 0); // Dec 8, 2026
  assert.equal(isTaskOverdue(baseTask, nextDay), true);

  const doneTask = { ...baseTask, status: 'done' as const };
  assert.equal(isTaskOverdue(doneTask, nextDay), false);
});

test('isReminderDue triggers within configured reminder window', () => {
  const timedTask: AcademicTask = { ...baseTask, deadline_time: '14:00' };
  const insideWindow = new Date(2026, 11, 7, 13, 15, 0);
  const outsideWindow = new Date(2026, 11, 7, 10, 0, 0);

  assert.equal(isReminderDue(timedTask, insideWindow), true);
  assert.equal(isReminderDue(timedTask, outsideWindow), false);
});

test('expandTaskDatesInRange expands weekly recurring tasks accurately', () => {
  const recurring: AcademicTask = { ...baseTask, recurrence: 'weekly' };
  const dates = expandTaskDatesInRange(recurring, '2026-12-01', '2026-12-31');
  assert.deepEqual(dates, ['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);
});
