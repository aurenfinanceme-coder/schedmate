export interface ReviewerSection {
  heading: string;
  paragraphs: string[];
  keyTerms: { term: string; definition: string }[];
}

export interface ReviewerDocument {
  title: string;
  subjectCode: string;
  studentName: string;
  termName: string;
  generatedAt: string;
  sections: ReviewerSection[];
  allKeyTerms: { term: string; definition: string }[];
}

export interface CoverageReport {
  totalSourceHeadings: number;
  coveredHeadings: number;
  coveragePct: number;
  missingTopics: string[];
}

function isLikelyHeading(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 90) return false;
  if (/^(?:#{1,3}\s+|chapter\s+\d+|unit\s+\d+|module\s+\d+|lesson\s+\d+|section\s+\d+|slide\s+\d+)/i.test(trimmed)) {
    return true;
  }
  if (/^[A-Z0-9\s:&/-]{4,60}$/.test(trimmed) && /[A-Z]{2,}/.test(trimmed)) {
    return true;
  }
  return false;
}

function extractDefinition(line: string): { term: string; definition: string } | null {
  const match = line.match(/^([A-Za-z0-9\s/()-]{2,45}?)\s*(?::|—|–|-)\s+(.{12,})$/);
  if (!match) return null;
  const term = match[1].trim();
  const definition = match[2].trim();
  if (term.split(/\s+/).length > 6) return null;
  return { term, definition };
}

/**
 * Structures extracted text into an organized academic reviewer while preserving
 * original headings, key terminology, definitions, and logical details.
 */
export function buildReviewerDocument(
  rawText: string,
  meta: {
    title?: string;
    subjectCode?: string;
    studentName?: string;
    termName?: string;
  }
): ReviewerDocument {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const sections: ReviewerSection[] = [];
  let current: ReviewerSection = {
    heading: 'Overview & Core Concepts',
    paragraphs: [],
    keyTerms: [],
  };

  for (const line of lines) {
    if (isLikelyHeading(line)) {
      if (current.paragraphs.length > 0 || current.keyTerms.length > 0) {
        sections.push(current);
      }
      current = {
        heading: line.replace(/^#{1,3}\s+/, '').trim(),
        paragraphs: [],
        keyTerms: [],
      };
      continue;
    }

    const def = extractDefinition(line);
    if (def) {
      current.keyTerms.push(def);
    }
    current.paragraphs.push(line);
  }

  if (current.paragraphs.length > 0 || current.keyTerms.length > 0) {
    sections.push(current);
  }

  const allKeyTerms: { term: string; definition: string }[] = [];
  const seenTerms = new Set<string>();
  for (const sec of sections) {
    for (const kt of sec.keyTerms) {
      const key = kt.term.toLowerCase();
      if (!seenTerms.has(key)) {
        seenTerms.add(key);
        allKeyTerms.push(kt);
      }
    }
  }

  return {
    title: meta.title?.trim() || '[Course / Reviewer Title]',
    subjectCode: meta.subjectCode?.trim() || '[Subject Code]',
    studentName: meta.studentName?.trim() || '[Student Name]',
    termName: meta.termName?.trim() || '[Academic Term]',
    generatedAt: new Date().toISOString().slice(0, 10),
    sections,
    allKeyTerms,
  };
}

/**
 * Verifies that all headings detected in the source text are preserved in the reviewer.
 */
export function checkReviewerCoverage(
  rawText: string,
  reviewer: ReviewerDocument
): CoverageReport {
  const sourceHeadings = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(isLikelyHeading)
    .map((h) => h.replace(/^#{1,3}\s+/, '').trim());

  if (sourceHeadings.length === 0) {
    return {
      totalSourceHeadings: 0,
      coveredHeadings: reviewer.sections.length,
      coveragePct: reviewer.sections.length > 0 ? 100 : 0,
      missingTopics: [],
    };
  }

  const reviewerText = reviewer.sections
    .map((s) => `${s.heading} ${s.paragraphs.join(' ')}`)
    .join(' ')
    .toLowerCase();

  const missingTopics: string[] = [];
  for (const sh of sourceHeadings) {
    if (!reviewerText.includes(sh.toLowerCase())) {
      missingTopics.push(sh);
    }
  }

  const coveredHeadings = sourceHeadings.length - missingTopics.length;
  const coveragePct = Math.round((coveredHeadings / sourceHeadings.length) * 100);

  return {
    totalSourceHeadings: sourceHeadings.length,
    coveredHeadings,
    coveragePct,
    missingTopics,
  };
}
