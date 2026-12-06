import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractCorMetadata,
  groupWordsIntoRows,
  parseCorDays,
  parseCorRowsToSubjects,
} from '../src/lib/ocr/corParser.ts';

test('parseCorDays strictly maps MTH to Mon & Thu only (no Wednesday) and TF to Tue & Fri only', () => {
  const mth = parseCorDays('MTH');
  assert.equal(mth.recognized, true);
  assert.deepEqual(mth.days, ['Mon', 'Thu']);
  assert.equal(mth.days.includes('Wed'), false);

  const tf = parseCorDays('TF');
  assert.equal(tf.recognized, true);
  assert.deepEqual(tf.days, ['Tue', 'Fri']);

  const mtb = parseCorDays('MTB');
  assert.equal(mtb.recognized, false);
  assert.deepEqual(mtb.days, []);
});

test('groupWordsIntoRows orders words left-to-right per visual row', () => {
  const rows = groupWordsIntoRows([
    { text: 'CS-201', confidence: 92, bbox: { x0: 400, y0: 100, x1: 450, y1: 118 } },
    { text: 'CS101', confidence: 95, bbox: { x0: 20, y0: 101, x1: 80, y1: 119 } },
    { text: 'MTH', confidence: 90, bbox: { x0: 250, y0: 100, x1: 290, y1: 118 } },
    { text: '8:00 AM - 9:30 AM', confidence: 88, bbox: { x0: 300, y0: 100, x1: 390, y1: 118 } },
  ]);

  assert.equal(rows.length, 1);
  assert.equal(rows[0].text, 'CS101 MTH 8:00 AM - 9:30 AM CS-201');
});

test('parseCorRowsToSubjects preserves TBA/blank rooms, skips assumed instructors, and flags low confidence', () => {
  const subjects = parseCorRowsToSubjects([
    { text: 'SE 101 Software Engineering 1 MTH 5:00 PM - 6:30 PM TBA', confidence: 91 },
    { text: 'GE 102 Purposive Communication TF 8:00 AM - 9:30 AM Online', confidence: 89 },
    { text: 'CS 301 Operating Systems XYZ 1:00 PM - 2:30 PM', confidence: 62 },
  ]);

  assert.equal(subjects.length, 3);

  assert.equal(subjects[0].subject_code, 'SE 101');
  assert.deepEqual(subjects[0].class_days, ['Mon', 'Thu']);
  assert.equal(subjects[0].room, 'TBA');
  assert.equal(subjects[0].instructor, '');
  assert.equal(subjects[0].modality, '');
  assert.equal(subjects[0].needs_verification, false);

  assert.equal(subjects[1].subject_code, 'GE 102');
  assert.deepEqual(subjects[1].class_days, ['Tue', 'Fri']);
  assert.equal(subjects[1].room, '');
  assert.equal(subjects[1].modality, 'Online');
  assert.equal(subjects[1].needs_verification, false);

  assert.equal(subjects[2].subject_code, 'CS 301');
  assert.deepEqual(subjects[2].class_days, []);
  assert.equal(subjects[2].needs_verification, true);
});

test('extractCorMetadata extracts student and term fields when present', () => {
  const meta = extractCorMetadata([
    'School: Kolehiyo ng Subic',
    'Student Name: Vincent Paul Ecaldre',
    'Student No.: 2022602477',
    'Course: BS Computer Science',
    'Year Level: 3rd Year',
    'Academic Term: 1st Semester 2026-2027',
  ]);

  assert.equal(meta.school, 'Kolehiyo ng Subic');
  assert.equal(meta.student_name, 'Vincent Paul Ecaldre');
  assert.equal(meta.student_number, '2022602477');
  assert.equal(meta.course, 'BS Computer Science');
  assert.equal(meta.year_level, '3rd Year');
  assert.equal(meta.academic_term, '1st Semester 2026-2027');
});

test('handles real Kolehiyo ng Subic COR format (FILDIS, QUANTI, Mon-Thu, Tue-Fri, TBA + right-side fees)', () => {
  const subjects = parseCorRowsToSubjects([
    { text: 'FILDIS | FILIPINO SA IBAT-IBANG DISIPLINA | 3 | Tue-Fri | 3:30:00 PM-5:00:00 PM | TBA | Admission Fee', confidence: 88 },
    { text: 'CS-111 | OPERATING SYSTEM | 6 | Tue-Fri | 6:30:00 PM-8:00:00 PM | TBA | Documentary Fee', confidence: 90 },
    { text: 'RES-111 METHODS OF RESEARCH IN COMPUTING 3 Mon-Thu 6:30:00 PM-8:00:00 PM TBA Athletic Fee 60.5', confidence: 91 },
  ]);

  assert.equal(subjects.length, 3);
  assert.equal(subjects[0].subject_code, 'FILDIS');
  assert.equal(subjects[0].subject_description, 'FILIPINO SA IBAT-IBANG DISIPLINA');
  assert.deepEqual(subjects[0].class_days, ['Tue', 'Fri']);
  assert.equal(subjects[0].room, 'TBA');
  assert.equal(subjects[0].needs_verification, false);

  assert.equal(subjects[1].subject_code, 'CS-111');
  assert.equal(subjects[1].subject_description, 'OPERATING SYSTEM');
  assert.deepEqual(subjects[1].class_days, ['Tue', 'Fri']);

  assert.equal(subjects[2].subject_code, 'RES-111');
  assert.equal(subjects[2].subject_description, 'METHODS OF RESEARCH IN COMPUTING');
  assert.deepEqual(subjects[2].class_days, ['Mon', 'Thu']);
  assert.equal(subjects[2].subject_description.includes('Athletic'), false);
});

test('merges wrapped ELECT2 onto CS and ignores stray fee rows', () => {
  const subjects = parseCorRowsToSubjects([
    { text: 'CS GRAPHICS AND VISUAL COMPUTING 3 Tue-Fri 5:00:00 PM-6:30:00 PM TBA Laboratory Fee 1650', confidence: 89 },
    { text: 'ELECT2', confidence: 85 },
  ]);

  assert.equal(subjects.length, 1);
  assert.equal(subjects[0].subject_code, 'CS ELECT2');
  assert.equal(subjects[0].subject_description, 'GRAPHICS AND VISUAL COMPUTING');
  assert.equal(subjects[0].subject_description.includes('Laboratory'), false);
});

test('separates CODE column from SUBJECT DESCRIPTION by X-coordinate even when OCR has noisy code text', () => {
  const rows = groupWordsIntoRows([
    { text: 'CODE', confidence: 95, bbox: { x0: 20, y0: 50, x1: 60, y1: 66 } },
    { text: 'SUBJECT', confidence: 95, bbox: { x0: 100, y0: 50, x1: 160, y1: 66 } },
    { text: 'DESCRIPTION', confidence: 95, bbox: { x0: 165, y0: 50, x1: 250, y1: 66 } },
    { text: '(s-101', confidence: 78, bbox: { x0: 20, y0: 80, x1: 70, y1: 96 } },
    { text: 'OPERATING', confidence: 92, bbox: { x0: 100, y0: 80, x1: 180, y1: 96 } },
    { text: 'SYSTEM', confidence: 92, bbox: { x0: 185, y0: 80, x1: 240, y1: 96 } },
    { text: 'Tue-Fri', confidence: 90, bbox: { x0: 320, y0: 80, x1: 370, y1: 96 } },
    { text: '6:30 PM-8:00 PM', confidence: 90, bbox: { x0: 390, y0: 80, x1: 490, y1: 96 } },
    { text: 'TBA', confidence: 94, bbox: { x0: 510, y0: 80, x1: 540, y1: 96 } },
  ]);

  const subjects = parseCorRowsToSubjects(rows);
  assert.equal(subjects.length, 1);
  assert.equal(subjects[0].subject_code, '(s-101');
  assert.equal(subjects[0].subject_description, 'OPERATING SYSTEM');
});
