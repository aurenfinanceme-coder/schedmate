import { searchStudyMaterials } from '../study/retrievalEngine.ts';
import type { SubjectResource } from '../../types/study';

export type AnswerMode = 'source_based' | 'source_plus_explanation' | 'research_assisted';

export interface ExternalStudyReference {
  title: string;
  authors: string;
  publicationDate: string;
  abstract: string;
  sourceUrl: string;
}

export interface GeneratedAnswer {
  mode: AnswerMode;
  directAnswer: string;
  explanation: string | null;
  steps: string[];
  keyConcepts: string[];
  supportedByMaterial: string[];
  externalSupplemental: string[];
  requiresVerification: string[];
  citations: { label: string; url: string | null }[];
}

export function generateAcademicAnswer(
  question: string,
  mode: AnswerMode,
  resources: SubjectResource[],
  externalRefs: ExternalStudyReference[] = []
): GeneratedAnswer {
  const matches = searchStudyMaterials(question, resources);

  if (matches.length === 0 && (mode !== 'research_assisted' || externalRefs.length === 0)) {
    return {
      mode,
      directAnswer:
        'No matching information was found in your uploaded or saved study materials for this question.',
      explanation: null,
      steps: [],
      keyConcepts: [],
      supportedByMaterial: [],
      externalSupplemental: [],
      requiresVerification: [
        'Add relevant lecture notes or upload your study file first so SchedMate can cite real sources.',
      ],
      citations: [],
    };
  }

  const topMatch = matches[0];
  const supportedByMaterial = matches.slice(0, 3).map((m) => `${m.title}: ${m.excerpt}`);
  const citations: { label: string; url: string | null }[] = matches.slice(0, 3).map((m) => ({
    label: `[Local] ${m.subjectCode} — ${m.title} (${m.similarityScore}% match)`,
    url: m.url,
  }));

  const keyConcepts = Array.from(
    new Set(matches.flatMap((m) => m.matchedTerms))
  ).slice(0, 8);

  const externalSupplemental: string[] = [];
  if (mode === 'research_assisted') {
    for (const ref of externalRefs.slice(0, 3)) {
      externalSupplemental.push(
        `${ref.title} (${ref.authors}, ${ref.publicationDate}): ${ref.abstract}`
      );
      citations.push({
        label: `[External] ${ref.title} — ${ref.authors} (${ref.publicationDate})`,
        url: ref.sourceUrl,
      });
    }
  }

  const directAnswer = topMatch
    ? topMatch.excerpt
    : externalRefs[0]?.abstract || 'See supplemental research references below.';

  const explanation =
    mode === 'source_based'
      ? null
      : topMatch
      ? `Based on "${topMatch.title}", this section directly addresses key terms (${keyConcepts.join(', ')}). Review the full passage and compare against your class examples.`
      : 'No local note matched directly; review the external open-access summaries below and verify against your syllabus.';

  const steps =
    mode === 'source_based'
      ? []
      : [
          '1. Identify the core term(s) from the question.',
          '2. Verify the exact definition or rule in the cited source excerpt.',
          '3. Cross-check with your instructor’s rubric or class examples before submitting.',
        ];

  return {
    mode,
    directAnswer,
    explanation,
    steps,
    keyConcepts,
    supportedByMaterial,
    externalSupplemental,
    requiresVerification: [
      'Similarity ranking does not guarantee correctness; verify dates, formulas, and citations against primary sources.',
    ],
    citations,
  };
}

export type WritingAction = 'clarity' | 'grammar' | 'rephrase' | 'tone_academic' | 'tone_concise';

export interface WritingTransformResult {
  text: string;
  wordCount: number;
  preservedCitations: string[];
}

export function extractCitations(text: string): string[] {
  const matches = text.match(/(\[[0-9,\s-]+\]|\([A-Z][A-Za-z\s.&-]+,\s*\d{4}[a-z]?\))/g);
  return matches ? Array.from(new Set(matches)) : [];
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/**
 * Performs deterministic local writing cleanup/rephrasing while strictly preserving
 * all citations, references, technical terms, and numbers.
 */
export function transformWritingLocally(
  input: string,
  action: WritingAction
): WritingTransformResult {
  const citations = extractCitations(input);
  let out = input.replace(/[ \t]{2,}/g, ' ').trim();

  if (action === 'grammar' || action === 'clarity') {
    out = out
      .replace(/\bi\b/g, 'I')
      .replace(/\s+([.,;:!?])/g, '$1')
      .replace(/([.!?])\s+([a-z])/g, (_, p, c: string) => `${p} ${c.toUpperCase()}`);
    if (out.length > 0) {
      out = out[0].toUpperCase() + out.slice(1);
    }
  } else if (action === 'tone_academic') {
    out = out
      .replace(/\bcan't\b/gi, 'cannot')
      .replace(/\bwon't\b/gi, 'will not')
      .replace(/\bdon't\b/gi, 'do not')
      .replace(/\bdoesn't\b/gi, 'does not')
      .replace(/\bisn't\b/gi, 'is not')
      .replace(/\baren't\b/gi, 'are not')
      .replace(/\ba lot of\b/gi, 'numerous')
      .replace(/\bvery good\b/gi, 'effective');
  } else if (action === 'tone_concise') {
    out = out
      .replace(/\bin order to\b/gi, 'to')
      .replace(/\bdue to the fact that\b/gi, 'because')
      .replace(/\bat this point in time\b/gi, 'now')
      .replace(/\s{2,}/g, ' ');
  } else if (action === 'rephrase') {
    out = out
      .replace(/\bshows that\b/gi, 'demonstrates that')
      .replace(/\buse\b/gi, 'utilize')
      .replace(/\bhelp\b/gi, 'assist');
  }

  // Ensure no citation was ever silently removed
  for (const cite of citations) {
    if (!out.includes(cite)) {
      out = `${out} ${cite}`.trim();
    }
  }

  return {
    text: out,
    wordCount: countWords(out),
    preservedCitations: citations,
  };
}
