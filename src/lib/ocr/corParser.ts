import type { CorSubjectDraft, DayCode, OcrWordBox } from '../../types/cor';

const CONFIDENCE_VERIFICATION_THRESHOLD = 75;

/**
 * Parses a COR class-day token into explicit DayCode values.
 * Enforces blueprint rules:
 * - MTH / Mon-Thu -> Monday and Thursday only (never Wednesday, never MTB)
 * - TF / Tue-Fri -> Tuesday and Friday only
 * - Never invents unlisted days
 */
export function parseCorDays(raw: string): { days: DayCode[]; recognized: boolean } {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z/,\s-]/g, '');
  if (!cleaned) return { days: [], recognized: false };

  const compact = cleaned.replace(/[\s/,-]+/g, '');

  const exactMap: Record<string, DayCode[]> = {
    MTH: ['Mon', 'Thu'],
    TF: ['Tue', 'Fri'],
    MWF: ['Mon', 'Wed', 'Fri'],
    MW: ['Mon', 'Wed'],
    TTH: ['Tue', 'Thu'],
    WF: ['Wed', 'Fri'],
    MON: ['Mon'],
    MONDAY: ['Mon'],
    TUE: ['Tue'],
    TUES: ['Tue'],
    TUESDAY: ['Tue'],
    WED: ['Wed'],
    WEDNESDAY: ['Wed'],
    THU: ['Thu'],
    THUR: ['Thu'],
    THURS: ['Thu'],
    THURSDAY: ['Thu'],
    FRI: ['Fri'],
    FRIDAY: ['Fri'],
    SAT: ['Sat'],
    SATURDAY: ['Sat'],
    SUN: ['Sun'],
    SUNDAY: ['Sun'],
    M: ['Mon'],
    T: ['Tue'],
    W: ['Wed'],
    TH: ['Thu'],
    F: ['Fri'],
    S: ['Sat'],
    SU: ['Sun'],
  };

  if (exactMap[compact]) {
    return { days: exactMap[compact], recognized: true };
  }

  const parts = cleaned.split(/[\s/,-]+/).filter(Boolean);
  if (parts.length > 1) {
    const combined: DayCode[] = [];
    for (const part of parts) {
      const res = exactMap[part];
      if (!res) {
        return { days: [], recognized: false };
      }
      for (const d of res) {
        if (!combined.includes(d)) combined.push(d);
      }
    }
    return { days: combined, recognized: combined.length > 0 };
  }

  return { days: [], recognized: false };
}

/**
 * Groups OCR word bounding boxes into visual rows by vertical midpoint overlap
 * and sorts words left-to-right within each row.
 */
export function groupWordsIntoRows(words: OcrWordBox[]): {
  text: string;
  confidence: number;
  words: OcrWordBox[];
}[] {
  const validWords = words.filter((w) => w.text.trim().length > 0);
  if (validWords.length === 0) return [];

  const sorted = [...validWords].sort((a, b) => {
    const midA = (a.bbox.y0 + a.bbox.y1) / 2;
    const midB = (b.bbox.y0 + b.bbox.y1) / 2;
    return midA - midB;
  });

  const rows: { midY: number; height: number; words: OcrWordBox[] }[] = [];

  for (const word of sorted) {
    const midY = (word.bbox.y0 + word.bbox.y1) / 2;
    const height = Math.max(8, word.bbox.y1 - word.bbox.y0);

    let matchedRow = rows.find(
      (r) => Math.abs(r.midY - midY) <= Math.max(r.height, height) * 0.65
    );

    if (!matchedRow) {
      matchedRow = { midY, height, words: [word] };
      rows.push(matchedRow);
    } else {
      matchedRow.words.push(word);
      const count = matchedRow.words.length;
      matchedRow.midY = (matchedRow.midY * (count - 1) + midY) / count;
    }
  }

  // Detect X-coordinate column boundaries from table header (SUBJECT DESCRIPTION & MISCELLANEOUS)
  let miscColumnX: number | null = null;
  let subjectDescColumnX: number | null = null;
  for (const row of rows) {
    const miscWord = row.words.find((w) => /^MISCELLANEOUS$/i.test(w.text.trim()));
    if (miscWord && miscColumnX === null) {
      miscColumnX = miscWord.bbox.x0 - 20;
    }
    const subjWord = row.words.find((w) => /^SUBJECT$/i.test(w.text.trim()));
    const descWord = row.words.find((w) => /^DESCRIPTION$/i.test(w.text.trim()));
    if (subjWord && descWord && subjectDescColumnX === null) {
      subjectDescColumnX = Math.min(subjWord.bbox.x0, descWord.bbox.x0) - 8;
    }
  }

  return rows.map((row) => {
    const filteredWords =
      miscColumnX !== null
        ? row.words.filter((w) => w.bbox.x0 < miscColumnX!)
        : row.words;
    const ordered = [...filteredWords].sort((a, b) => a.bbox.x0 - b.bbox.x0);

    // Insert an explicit column delimiter between CODE and SUBJECT DESCRIPTION based on X-coordinate
    let text = '';
    if (subjectDescColumnX !== null && ordered.length > 0) {
      const codeCol = ordered
        .filter((w) => w.bbox.x0 < subjectDescColumnX!)
        .map((w) => w.text.trim())
        .join(' ');
      const restCol = ordered
        .filter((w) => w.bbox.x0 >= subjectDescColumnX!)
        .map((w) => w.text.trim())
        .join(' ');
      text = codeCol && restCol ? `${codeCol} | ${restCol}` : codeCol || restCol;
    } else {
      text = ordered.map((w) => w.text.trim()).join(' ');
    }

    const avgConf =
      ordered.length > 0
        ? ordered.reduce((sum, w) => sum + (Number.isFinite(w.confidence) ? w.confidence : 0), 0) /
          ordered.length
        : 0;

    return {
      text,
      confidence: Math.round(avgConf * 100) / 100,
      words: ordered,
    };
  });
}

function normalizeTimeToken(token: string): string {
  return token.replace(/\s+/g, ' ').trim().toUpperCase();
}

function extractModalityIfExplicit(line: string): string {
  const match = line.match(/\b(ONLINE|F2F|FACE-TO-FACE|FACE TO FACE|HYBRID|ASYNCHRONOUS|SYNCHRONOUS)\b/i);
  if (!match) return '';
  const raw = match[1].toUpperCase();
  if (raw === 'FACE-TO-FACE' || raw === 'FACE TO FACE') return 'F2F';
  if (raw === 'ONLINE') return 'Online';
  if (raw === 'HYBRID') return 'Hybrid';
  if (raw === 'ASYNCHRONOUS') return 'Asynchronous';
  if (raw === 'SYNCHRONOUS') return 'Synchronous';
  return match[1];
}

function extractRoomIfPresent(line: string): string {
  if (/\bTBA\b/i.test(line)) return 'TBA';
  const roomMatch = line.match(/\b(?:RM\.?|ROOM)\s*[:#-]?\s*([A-Z0-9-]{2,12})\b/i);
  if (roomMatch) return roomMatch[1].toUpperCase();
  const codeRoom = line.match(/\b([A-Z]{1,4}-\d{2,4}[A-Z]?)\b/);
  if (codeRoom) return codeRoom[1].toUpperCase();
  return '';
}

export interface ParsedCorMetadata {
  student_name: string;
  student_number: string;
  school: string;
  course: string;
  year_level: string;
  academic_term: string;
}

export function extractCorMetadata(lines: string[]): ParsedCorMetadata {
  const fullText = lines.join('\n');

  const nameMatch = fullText.match(
    /(?:Student\s*Name|Name)\s*[:\-]\s*([^\n\r]+?)(?=\s+(?:Year\s*Level|Gender|Course|Semester)|$)/im
  );
  const numMatch = fullText.match(
    /(?:Student\s*(?:No\.?|Number|ID)|ID\s*No\.?)\s*[:\-]?\s*([0-9A-Z-]{4,20})/i
  );
  const schoolExplicit = fullText.match(
    /(?:School|University|College|Institute)\s*[:\-]\s*([^\n\r]+)/i
  );
  const schoolHeading = lines.find((l) =>
    /\b(?:KOLEHIYO|UNIVERSITY|COLLEGE|INSTITUTE|ACADEMY)\b/i.test(l)
  );
  const courseMatch = fullText.match(
    /(?:Course|Program|Degree)\s*[:\-]\s*([^\n\r]+?)(?=\s+(?:Major|Year|Gender)|$)/im
  );
  const yearMatch = fullText.match(
    /(?:Year\s*Level|Year)\s*[:\-]\s*([^\n\r,]+?)(?=\s+(?:Gender|Major)|$)/im
  );

  const syMatch = fullText.match(/(?:School\s*Year|S\.?Y\.?)\s*[:\-]?\s*([0-9]{4}\s*-\s*[0-9]{4})/i);
  const semMatch = fullText.match(/(?:Semester|Academic\s*Term|Term)\s*[:\-]?\s*([^\n\r]+?)(?=\s+(?:Year\s*Level|Name|Gender)|$)/im);

  const termParts: string[] = [];
  if (semMatch?.[1]?.trim()) termParts.push(semMatch[1].trim());
  if (syMatch?.[1]?.trim()) termParts.push(`SY ${syMatch[1].replace(/\s+/g, '')}`);

  return {
    student_name: nameMatch ? nameMatch[1].trim() : '',
    student_number: numMatch ? numMatch[1].trim() : '',
    school: schoolExplicit ? schoolExplicit[1].trim() : schoolHeading ? schoolHeading.trim() : '',
    course: courseMatch ? courseMatch[1].trim() : '',
    year_level: yearMatch ? yearMatch[1].trim() : '',
    academic_term: termParts.join(' '),
  };
}

/**
 * Parses coordinate-grouped COR rows into subject schedule drafts.
 * Handles both numeric codes (CS-111, RES-111) and word codes (FILDIS, QUANTI),
 * multi-token days (Mon-Thu, Tue-Fri, MTH, TF), and strips right-hand fee columns.
 */
export function parseCorRowsToSubjects(
  rows: { text: string; confidence: number }[]
): CorSubjectDraft[] {
  const subjects: CorSubjectDraft[] = [];

  const timeRangeRegex =
    /(\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?)\s*[-–to]+\s*(\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?)/i;
  const numericCodeRegex = /^([A-Z]{2,6}\s*-?\s*\d{1,4}[A-Z]?)\b/;
  const alphaCodeRegex = /^([A-Z]{2,10})\b/;
  const dayTokenRegex =
    /\b((?:MON|TUE|TUES|WED|THU|THUR|THURS|FRI|SAT|SUN|MTH|TF|MWF|TTH|MW|WF|TH|SU|[MTWFS])(?:\s*[-/,]\s*(?:MON|TUE|TUES|WED|THU|THUR|THURS|FRI|SAT|SUN|TH|SU|[MTWFS]))+)\b|\b(MTH|TF|MWF|TTH|MW|WF|MON|TUE|WED|THU|FRI|SAT|SUN|TH|SU|[MTWFS])\b/i;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const line = row.text.trim();
    if (!line) continue;

    // Strip any right-side Miscellaneous/Fee column text if it leaked into the row
    const miscCleanedLine = line
      .replace(
        /\b(?:MISCELLANEOUS|ADMISSION\s+FEE|MEDICAL\s+SCREENING|DOCUMENTARY\s+FEE|PERSONAL\/PSYCH|ATHLETIC\s+FEE|COMPUTER\s+FEE|USE\s+OF\s+ICT|LABORATORY\s+FEE|LAB\s+FEE|DEVELOPMENT\s+FEE|LEADERSHIP\s+TRAINING|STUDENT\s+PARTNERSHIP|STUDENT\s+PUBLICATION|OFF-CAMPUS|ENTRANCE\s+FEE|GUIDANCE\s+FEES?|STUDENT\s+TRAINING|CAREER\s+GUIDANCE|GEN\.\s*STUDENT|PSYCHOLOGICAL\s+TESTING|LIBRARY\s+FEE|MEDICAL\s+AND\s+DENTAL|STUDENT\s+INSURANCE|REGISTRATION\s+FEE|SCHOOL\s+ID\s+FEE)\b.*/i,
        ''
      )
      .trim();

    if (!miscCleanedLine) continue;

    const timeMatch = miscCleanedLine.match(timeRangeRegex);
    const numCodeMatch = miscCleanedLine.match(numericCodeRegex);

    // Handle wrapped subject code suffix like "ELECT2" or "ELECT 2" on the line right below "CS"
    if (!timeMatch && numCodeMatch && miscCleanedLine.replace(numCodeMatch[0], '').trim() === '') {
      const prev = subjects[subjects.length - 1];
      if (prev && prev.subject_code && prev.subject_code.length <= 4) {
        prev.subject_code = `${prev.subject_code} ${numCodeMatch[1].replace(/\s+/g, '')}`.trim();
      }
      continue;
    }

    // Require a class time range so stray fee/code lines never become fake subjects
    if (!timeMatch) continue;
    if (
      /^(subject\s*code|course\s*code|code\s+subject|time|days|room|schedule|total\s+units)/i.test(
        miscCleanedLine
      )
    ) {
      continue;
    }

    // If a right-side Miscellaneous/Fee column shares the same Y-row, truncate after TBA or time+room
    let leftSegment = miscCleanedLine;
    const tbaIdx = miscCleanedLine.search(/\bTBA\b/i);
    if (tbaIdx !== -1) {
      leftSegment = miscCleanedLine.slice(0, tbaIdx + 3);
    } else if (timeMatch.index !== undefined) {
      const afterTime = miscCleanedLine.slice(timeMatch.index + timeMatch[0].length);
      const roomInAfter = extractRoomIfPresent(afterTime);
      if (roomInAfter) {
        const roomPos = afterTime.toUpperCase().indexOf(roomInAfter);
        leftSegment = miscCleanedLine.slice(
          0,
          timeMatch.index + timeMatch[0].length + roomPos + roomInAfter.length
        );
      } else {
        leftSegment = miscCleanedLine.slice(0, timeMatch.index + timeMatch[0].length);
      }
    }

    const startTime = timeMatch ? normalizeTimeToken(timeMatch[1]) : '';
    const endTime = timeMatch ? normalizeTimeToken(timeMatch[2]) : '';

    // Extract subject code from the left CODE column (either explicit "|" boundary or start-of-row token)
    let subjectCode = '';
    let remainder = leftSegment;
    const pipeIdx = remainder.indexOf('|');
    if (pipeIdx > 0 && pipeIdx <= 20) {
      subjectCode = remainder.slice(0, pipeIdx).replace(/[|¦]+/g, '').trim();
      remainder = remainder.slice(pipeIdx + 1).trim();
    } else {
      const startNumMatch = remainder.match(numericCodeRegex);
      if (startNumMatch) {
        subjectCode = startNumMatch[1].replace(/\s+/g, ' ').trim();
        remainder = remainder.slice(startNumMatch[0].length).trim();
      } else {
        const startAlphaMatch = remainder.match(alphaCodeRegex);
        if (startAlphaMatch) {
          subjectCode = startAlphaMatch[1].trim();
          remainder = remainder.slice(startAlphaMatch[0].length).trim();
        }
      }
    }

    if (timeMatch) {
      remainder = remainder.replace(timeMatch[0], ' ');
    }

    const dayMatch = remainder.match(dayTokenRegex);
    const rawDays = (dayMatch?.[1] || dayMatch?.[2] || '').toUpperCase().replace(/\s+/g, '');
    const parsedDays = rawDays ? parseCorDays(rawDays) : { days: [], recognized: false };
    if (dayMatch) {
      remainder = remainder.replace(dayMatch[0], ' ');
    }

    const room = extractRoomIfPresent(leftSegment);
    if (room) {
      remainder = remainder.replace(new RegExp(`\\b(?:RM\\.?|ROOM)?\\s*${room}\\b`, 'i'), ' ');
    }

    const modality = extractModalityIfExplicit(line);
    // Strip OCR table-border pipes (| / ¦) and trailing unit count (e.g. 3 or 6)
    const description = remainder
      .replace(/[|¦]+/g, ' ')
      .replace(/\b(ONLINE|F2F|FACE-TO-FACE|HYBRID|ASYNCHRONOUS|SYNCHRONOUS)\b/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
      .replace(/\s+\b\d{1,2}\b$/, '')
      .trim();

    const needsVerification =
      row.confidence < CONFIDENCE_VERIFICATION_THRESHOLD ||
      !subjectCode ||
      !startTime ||
      !endTime ||
      !parsedDays.recognized;

    subjects.push({
      localId: `cor-subj-${i}-${Date.now()}`,
      subject_code: subjectCode,
      subject_description: description,
      class_days: parsedDays.days,
      raw_days: rawDays,
      start_time: startTime,
      end_time: endTime,
      room,
      modality,
      instructor: '',
      confidence: row.confidence,
      needs_verification: needsVerification,
    });
  }

  return subjects;
}
