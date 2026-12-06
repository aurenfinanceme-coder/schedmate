import { useMemo, useState } from 'react';
import { BookOpen, ExternalLink, Info, Search } from 'lucide-react';
import { searchStudyMaterials } from '../../lib/study/retrievalEngine';
import type { ScheduleRule } from '../../types/schedule';
import type { SubjectResource } from '../../types/study';

interface StudyAssistantViewProps {
  resources: SubjectResource[];
  rules: ScheduleRule[];
  initialSubjectCode?: string;
}

export function StudyAssistantView({
  resources,
  rules,
  initialSubjectCode = '',
}: StudyAssistantViewProps) {
  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState(initialSubjectCode);

  const subjectCodes = useMemo(() => {
    const set = new Set<string>();
    for (const r of rules) set.add(r.subject_code);
    for (const res of resources) set.add(res.subject_code);
    return Array.from(set);
  }, [resources, rules]);

  const matches = useMemo(
    () => searchStudyMaterials(query, resources, subjectFilter || undefined),
    [query, resources, subjectFilter]
  );

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Study Assistant (Retrieval-Based)</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Searches and ranks relevant excerpts from your indexed notes and saved subject
            resources.
          </p>
        </div>

        <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900 flex items-start gap-2.5">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-700" />
          <span>
            <strong>Important:</strong> This tool only retrieves from your saved materials and never
            invents answers or sources. Similarity ranking does not guarantee correctness—always
            verify against your official course materials.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-3 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your notes, definitions, or topics..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="">All Subjects</option>
            {subjectCodes.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Results */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        {resources.length === 0 ? (
          <div className="text-center py-6 space-y-2">
            <BookOpen className="w-7 h-7 text-slate-400 mx-auto" />
            <p className="text-xs font-semibold text-slate-700">No saved study materials yet</p>
            <p className="text-xs text-slate-500">
              Open any subject in <strong>My Subjects</strong> to add study notes or materials for
              indexing.
            </p>
          </div>
        ) : !query.trim() ? (
          <p className="text-xs text-slate-500 text-center py-4">
            Enter a keyword or topic above to search across {resources.length} saved resource(s).
          </p>
        ) : matches.length === 0 ? (
          <div className="text-center py-6 space-y-1">
            <p className="text-xs font-semibold text-slate-700">
              No relevant material found for &ldquo;{query}&rdquo;
            </p>
            <p className="text-xs text-slate-500">
              Try different keywords or add notes to your subject workspace. SchedMate will not
              fabricate an answer when no source matches.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-600">
              Found {matches.length} matching source(s)
            </div>
            {matches.map((m) => (
              <article
                key={m.resourceId}
                className="rounded-xl border border-slate-200 p-4 space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                      {m.subjectCode}
                    </span>
                    <h2 className="font-bold text-slate-900">{m.title}</h2>
                  </div>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    {m.similarityScore}% match
                  </span>
                </div>

                <p className="text-slate-700 whitespace-pre-line bg-slate-50 rounded-lg p-3 border border-slate-100">
                  {m.excerpt}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>Matched terms: {m.matchedTerms.join(', ')}</span>
                  {m.url && (
                    <a
                      href={m.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                    >
                      Open Source Link
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
