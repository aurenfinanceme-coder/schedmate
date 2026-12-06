import test from 'node:test';
import assert from 'node:assert/strict';
import {
  candidateToAcademicTask,
  CLASSROOM_MINIMAL_SCOPES,
  mapCourseworkToCandidate,
  partitionClassroomImports,
} from '../src/lib/classroom/classroomMapper.ts';

test('CLASSROOM_MINIMAL_SCOPES only requests read-only scopes', () => {
  assert.equal(CLASSROOM_MINIMAL_SCOPES.every((s) => s.endsWith('.readonly')), true);
});

test('mapCourseworkToCandidate preserves null dueTime and Classroom alternateLink', () => {
  const candidate = mapCourseworkToCandidate(
    {
      id: 'cw-1',
      courseId: 'c-1',
      title: 'Lab 1',
      alternateLink: 'https://classroom.google.com/c/1/a/1',
      dueDate: { year: 2026, month: 12, day: 15 },
    },
    'CS-112'
  );

  assert.equal(candidate.deadlineDate, '2026-12-15');
  assert.equal(candidate.deadlineTime, null);
  assert.equal(candidate.classroomUrl, 'https://classroom.google.com/c/1/a/1');
});

test('partitionClassroomImports detects existing coursework conflicts without overwriting local status', () => {
  const candidate = mapCourseworkToCandidate(
    {
      id: 'cw-1',
      courseId: 'c-1',
      title: 'Lab 1 Updated',
      dueDate: { year: 2026, month: 12, day: 15 },
    },
    'CS-112'
  );

  const existing = {
    ...candidateToAcademicTask(candidate, 'u1'),
    status: 'done' as const,
  };

  const { fresh, conflicts } = partitionClassroomImports([candidate], [existing]);
  assert.equal(fresh.length, 0);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].existingTask.status, 'done');

  const merged = candidateToAcademicTask(candidate, 'u1', existing);
  assert.equal(merged.status, 'done');
});
