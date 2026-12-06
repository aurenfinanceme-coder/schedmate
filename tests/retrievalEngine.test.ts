import test from 'node:test';
import assert from 'node:assert/strict';
import { searchStudyMaterials } from '../src/lib/study/retrievalEngine.ts';
import type { SubjectResource } from '../src/types/study.ts';

const sampleResources: SubjectResource[] = [
  {
    id: 'res-1',
    user_id: 'u1',
    rule_id: 'r1',
    subject_code: 'CS-111',
    title: 'Process Scheduling Notes',
    resource_type: 'note',
    url: null,
    content: 'Round-robin scheduling assigns a fixed time quantum to each process in the ready queue.',
  },
  {
    id: 'res-2',
    user_id: 'u1',
    rule_id: 'r2',
    subject_code: 'CS-112',
    title: 'Software Testing Basics',
    resource_type: 'note',
    url: null,
    content: 'Unit testing verifies individual functions before integration testing.',
  },
];

test('searchStudyMaterials ranks matching notes accurately and respects subject filter', () => {
  const matches = searchStudyMaterials('time quantum round-robin', sampleResources);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].resourceId, 'res-1');
  assert.ok(matches[0].similarityScore > 50);

  const filteredEmpty = searchStudyMaterials('time quantum', sampleResources, 'CS-112');
  assert.equal(filteredEmpty.length, 0);
});

test('searchStudyMaterials returns empty array when no material matches (never fabricates sources)', () => {
  const none = searchStudyMaterials('photosynthesis cellular respiration', sampleResources);
  assert.equal(none.length, 0);
});
