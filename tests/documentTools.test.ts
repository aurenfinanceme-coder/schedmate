import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateAcademicAnswer,
  transformWritingLocally,
} from '../src/lib/documents/answerAndWritingEngine.ts';
import {
  buildReviewerDocument,
  checkReviewerCoverage,
} from '../src/lib/documents/reviewerEngine.ts';
import type { SubjectResource } from '../src/types/study.ts';

test('buildReviewerDocument preserves headings and definitions and checkReviewerCoverage verifies 100% coverage', () => {
  const raw = [
    'Chapter 1: Process Management',
    'Process: A program in execution with its own address space.',
    'Chapter 2: Memory Management',
    'Paging: A memory scheme that avoids contiguous physical allocation.',
  ].join('\n');

  const doc = buildReviewerDocument(raw, {
    title: 'OS Midterm Reviewer',
    subjectCode: 'CS-111',
  });

  assert.equal(doc.sections.length, 2);
  assert.equal(doc.allKeyTerms.length, 2);

  const cov = checkReviewerCoverage(raw, doc);
  assert.equal(cov.coveragePct, 100);
  assert.equal(cov.missingTopics.length, 0);
});

test('generateAcademicAnswer never fabricates sources and labels modes accurately', () => {
  const resources: SubjectResource[] = [
    {
      id: 'r1',
      user_id: 'u1',
      rule_id: null,
      subject_code: 'CS-111',
      title: 'OS Notes',
      resource_type: 'note',
      url: null,
      content: 'Deadlock occurs when processes wait indefinitely for each other.',
    },
  ];

  const sourceOnly = generateAcademicAnswer('deadlock wait', 'source_based', resources);
  assert.equal(sourceOnly.explanation, null);
  assert.equal(sourceOnly.citations.length, 1);

  const missing = generateAcademicAnswer('quantum physics', 'source_based', resources);
  assert.equal(missing.citations.length, 0);
});

test('transformWritingLocally preserves citations and improves academic tone', () => {
  const res = transformWritingLocally(
    "i can't ignore a lot of evidence (Smith, 2024) [1].",
    'tone_academic'
  );
  assert.equal(res.text.includes('cannot'), true);
  assert.equal(res.text.includes('numerous'), true);
  assert.equal(res.text.includes('(Smith, 2024)'), true);
  assert.equal(res.text.includes('[1]'), true);
  assert.equal(res.preservedCitations.length, 2);
});
