import test from 'node:test';
import assert from 'node:assert/strict';
import {
  exportTasksToCsv,
  validateBackupPayload,
} from '../src/lib/privacy/backupHelpers.ts';
import type { AcademicTask } from '../src/types/task.ts';

test('validateBackupPayload accepts valid SchedMate v1 backup and rejects invalid payloads', () => {
  const valid = validateBackupPayload({
    schemaVersion: 1,
    exportedAt: '2026-12-07T00:00:00Z',
    userId: 'u1',
    profile: null,
    corDocuments: [],
    corSubjects: [],
    academicTerms: [],
    scheduleRules: [],
    scheduleExceptions: [],
    classOccurrences: [],
    tasks: [],
    subjectResources: [],
  });
  assert.equal(valid.schemaVersion, 1);

  assert.throws(() => validateBackupPayload({ schemaVersion: 99 }), /Unsupported/);
  assert.throws(() => validateBackupPayload(null), /Invalid backup/);
});

test('exportTasksToCsv formats CSV with escaped quotes', () => {
  const tasks: AcademicTask[] = [
    {
      id: 't1',
      user_id: 'u1',
      term_id: null,
      rule_id: null,
      subject_code: 'CS-112',
      title: 'Read "Clean Code"',
      topic: 'Chapter 1',
      instructions: null,
      deadline_date: '2026-12-10',
      deadline_time: null,
      reminder_enabled: false,
      reminder_minutes_before: 60,
      recurrence: 'none',
      status: 'todo',
      completed_at: null,
      source: 'manual',
      classroom_url: null,
      classroom_coursework_id: null,
      sync_version: 1,
    },
  ];

  const csv = exportTasksToCsv(tasks);
  assert.equal(csv.includes('"Read ""Clean Code"""'), true);
  assert.equal(csv.includes('CS-112'), true);
});
