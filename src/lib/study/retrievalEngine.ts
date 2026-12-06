import type { RetrievalMatch, SubjectResource } from '../../types/study';

const STOPWORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'for',
  'with', 'by', 'as', 'that', 'this', 'it', 'from', 'be', 'are', 'was', 'were',
  'ang', 'ng', 'sa', 'na', 'at', 'ay', 'mga', 'ko', 'mo', 'siya', 'ito', 'yan',
]);

export function tokenizeText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

function splitIntoChunks(content: string, maxChars = 420): string[] {
  const paragraphs = content
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const para of paragraphs) {
    if (para.length <= maxChars) {
      chunks.push(para);
    } else {
      for (let i = 0; i < para.length; i += maxChars) {
        chunks.push(para.slice(i, i + maxChars).trim());
      }
    }
  }
  return chunks.length > 0 ? chunks : [content.trim()].filter(Boolean);
}

/**
 * Local retrieval-based search over user-saved study notes and resources.
 * Computes term-overlap + IDF-weighted similarity without fabricating sources.
 */
export function searchStudyMaterials(
  query: string,
  resources: SubjectResource[],
  subjectFilter?: string
): RetrievalMatch[] {
  const queryTerms = Array.from(new Set(tokenizeText(query)));
  if (queryTerms.length === 0) return [];

  const scoped = subjectFilter
    ? resources.filter((r) => r.subject_code === subjectFilter)
    : resources;

  if (scoped.length === 0) return [];

  // Build chunk index
  const indexedChunks: {
    resource: SubjectResource;
    excerpt: string;
    tokens: string[];
    tokenSet: Set<string>;
  }[] = [];

  for (const res of scoped) {
    const combinedText = `${res.title}\n\n${res.content}`;
    const chunks = splitIntoChunks(combinedText);
    for (const chunk of chunks) {
      const tokens = tokenizeText(chunk);
      if (tokens.length > 0) {
        indexedChunks.push({
          resource: res,
          excerpt: chunk,
          tokens,
          tokenSet: new Set(tokens),
        });
      }
    }
  }

  if (indexedChunks.length === 0) return [];

  // Document frequency per query term
  const df = new Map<string, number>();
  for (const qt of queryTerms) {
    let count = 0;
    for (const ch of indexedChunks) {
      if (ch.tokenSet.has(qt)) count++;
    }
    df.set(qt, count);
  }

  const totalDocs = indexedChunks.length;
  const maxPossibleWeight = queryTerms.reduce((sum, qt) => {
    const docFreq = df.get(qt) ?? 0;
    const idf = Math.log(1 + (totalDocs + 1) / (docFreq + 1));
    return sum + idf;
  }, 0);

  if (maxPossibleWeight === 0) return [];

  const bestByResource = new Map<string, RetrievalMatch>();

  for (const ch of indexedChunks) {
    const matchedTerms: string[] = [];
    let weightedHits = 0;

    for (const qt of queryTerms) {
      if (ch.tokenSet.has(qt)) {
        matchedTerms.push(qt);
        const docFreq = df.get(qt) ?? 0;
        const idf = Math.log(1 + (totalDocs + 1) / (docFreq + 1));
        const tf = ch.tokens.filter((t) => t === qt).length;
        const tfBoost = 1 + Math.min(0.5, (tf - 1) * 0.15);
        weightedHits += idf * tfBoost;
      }
    }

    if (matchedTerms.length === 0) continue;

    const rawScore = Math.min(100, Math.round((weightedHits / maxPossibleWeight) * 100));
    const existing = bestByResource.get(ch.resource.id);
    if (!existing || rawScore > existing.similarityScore) {
      bestByResource.set(ch.resource.id, {
        resourceId: ch.resource.id,
        subjectCode: ch.resource.subject_code,
        title: ch.resource.title,
        resourceType: ch.resource.resource_type,
        url: ch.resource.url,
        excerpt: ch.excerpt,
        similarityScore: rawScore,
        matchedTerms,
      });
    }
  }

  return Array.from(bestByResource.values()).sort(
    (a, b) => b.similarityScore - a.similarityScore
  );
}
