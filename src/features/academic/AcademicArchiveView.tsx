import { useCallback, useEffect, useState } from 'react';
import { Archive, CheckCircle2, FileText, Layers, RefreshCw } from 'lucide-react';
import type { AcademicTask } from '../../types/task';
import { useAuth } from '../auth/AuthContext';
import { fetchAcademicArchive, type ArchiveBundle } from '../study/resourceService';

export function AcademicArchiveView({ tasks }: { tasks: AcademicTask[] }) {
  const { user } = useAuth();
  const [archive, setArchive] = useState<ArchiveBundle>({
    pastTerms: [],
    archivedCors: [],
    completedTasks: [],
  });
  const [loading, setLoading] = useState(true);

  const loadArchive = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await fetchAcademicArchive(user.id, tasks);
      setArchive(data);
    } finally {
      setLoading(false);
    }
  }, [tasks, user]);

  useEffect(() => {
    void loadArchive();
  }, [loadArchive]);

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Academic Archive</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Review previous terms, past schedules, archived CORs, and completed tasks. Archiving
            preserves your records and never deletes them.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadArchive()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </section>

      {/* Past & Archived Terms */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Layers className="w-4 h-4 text-blue-600" />
          Past &amp; Archived Academic Terms ({archive.pastTerms.length})
        </h2>
        {archive.pastTerms.length === 0 ? (
          <p className="text-xs text-slate-500">No completed or archived academic terms yet.</p>
        ) : (
          <div className="space-y-3">
            {archive.pastTerms.map(({ term, rules }) => (
              <div key={term.id} className="rounded-xl border border-slate-200 p-4 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{term.name}</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-slate-700">
                    {term.status}
                  </span>
                </div>
                <div className="text-slate-500">
                  {term.first_class_date} → {term.actual_completion_date || term.expected_end_date} •{' '}
                  {rules.length} subjects
                </div>
                {rules.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {rules.map((r) => (
                      <span
                        key={r.id}
                        className="rounded-md bg-slate-50 border border-slate-200 px-2 py-0.5 text-[11px] text-slate-700"
                      >
                        {r.subject_code}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Archived & Replaced CORs */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Archive className="w-4 h-4 text-indigo-600" />
          Archived &amp; Replaced CORs ({archive.archivedCors.length})
        </h2>
        {archive.archivedCors.length === 0 ? (
          <p className="text-xs text-slate-500">No archived or replaced COR documents yet.</p>
        ) : (
          <div className="space-y-2">
            {archive.archivedCors.map((cor) => (
              <div
                key={cor.id}
                className="rounded-xl border border-slate-200 px-4 py-3 text-xs flex items-center justify-between"
              >
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-slate-500" />
                  <span className="font-semibold text-slate-900">{cor.file_name}</span>
                  <span className="text-slate-500">({cor.subjects.length} subjects)</span>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-slate-700">
                  {cor.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Completed Tasks */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          Completed Academic Activities ({archive.completedTasks.length})
        </h2>
        {archive.completedTasks.length === 0 ? (
          <p className="text-xs text-slate-500">No completed tasks recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {archive.completedTasks.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs flex items-center justify-between"
              >
                <div>
                  <span className="font-semibold text-slate-900">{t.title}</span>
                  {t.subject_code && (
                    <span className="ml-2 text-slate-500">({t.subject_code})</span>
                  )}
                </div>
                <span className="text-slate-500">{t.deadline_date}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
