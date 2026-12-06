import type { ExternalStudyReference } from './answerAndWritingEngine';

function reconstructAbstract(invertedIndex?: Record<string, number[]> | null): string {
  if (!invertedIndex) return 'Abstract not provided by source; open the link to view details.';
  const words: string[] = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    for (const pos of positions) {
      words[pos] = word;
    }
  }
  const full = words.filter(Boolean).join(' ').trim();
  return full.length > 420 ? `${full.slice(0, 417)}...` : full;
}

/**
 * Searches OpenAlex (free, non-commercial scholarly metadata API) for related studies.
 * Never reproduces full copyrighted papers; returns metadata, abstract summary, and link only.
 */
export async function searchRelatedStudies(query: string): Promise<ExternalStudyReference[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const url = `https://api.openalex.org/works?search=${encodeURIComponent(
    trimmed
  )}&per-page=6&select=id,title,publication_date,authorships,abstract_inverted_index,doi,primary_location`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`OpenAlex returned ${res.status}`);
  }

  const json = (await res.json()) as {
    results?: {
      id: string;
      title?: string;
      publication_date?: string;
      doi?: string;
      authorships?: { author?: { display_name?: string } }[];
      abstract_inverted_index?: Record<string, number[]> | null;
      primary_location?: { landing_page_url?: string };
    }[];
  };

  return (json.results ?? []).map((w) => {
    const authors =
      w.authorships
        ?.slice(0, 3)
        .map((a) => a.author?.display_name)
        .filter(Boolean)
        .join(', ') || 'Unknown Author';

    return {
      title: w.title || 'Untitled Study',
      authors,
      publicationDate: w.publication_date || 'Date unknown',
      abstract: reconstructAbstract(w.abstract_inverted_index),
      sourceUrl: w.primary_location?.landing_page_url || w.doi || w.id,
    };
  });
}
