import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Link2,
  Link2Off,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  candidateToAcademicTask,
  CLASSROOM_MINIMAL_SCOPES,
  partitionClassroomImports,
  type ClassroomImportCandidate,
} from '../../lib/classroom/classroomMapper';
import type { AcademicTask, SyncStatus } from '../../types/task';
import { useAuth } from '../auth/AuthContext';
import { saveTaskOfflineFirst } from '../tasks/taskService';
import {
  fetchClassroomPreview,
  getConfiguredGoogleClientId,
  loadClassroomCache,
  requestClassroomAccessToken,
  type ClassroomCacheState,
} from './classroomService';

interface ClassroomViewProps {
  existingTasks: AcademicTask[];
  onTasksChange: (tasks: AcademicTask[], syncStatus: SyncStatus) => void;
}

export function ClassroomView({ existingTasks, onTasksChange }: ClassroomViewProps) {
  const { user } = useAuth();
  const [clientIdInput, setClientIdInput] = useState(
    () => getConfiguredGoogleClientId() ?? ''
  );
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [cache, setCache] = useState<ClassroomCacheState>(() =>
    user ? loadClassroomCache(user.id) : { lastSyncedAt: null, courses: [], candidates: [] }
  );
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { fresh, conflicts } = useMemo(
    () => partitionClassroomImports(cache.candidates, existingTasks),
    [cache.candidates, existingTasks]
  );

  if (!user) return null;

  async function handleConnectAndSync() {
    if (!user) return;
    setError(null);
    setNotice(null);

    const cid = clientIdInput.trim();
    if (!cid) {
      setError(
        'Enter your Google OAuth Web Client ID (or set VITE_GOOGLE_CLIENT_ID in .env.local) to authorize Google Classroom.'
      );
      return;
    }

    setLoading(true);
    try {
      const token = accessToken ?? (await requestClassroomAccessToken(cid));
      setAccessToken(token);
      const nextCache = await fetchClassroomPreview(user.id, token);
      setCache(nextCache);
      setSelectedIds(new Set());
      setNotice(
        `Retrieved ${nextCache.candidates.length} coursework item(s) across ${nextCache.courses.length} active course(s). Review and select items below to import.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Classroom sync failed.');
    } finally {
      setLoading(false);
    }
  }

  function handleDisconnect() {
    setAccessToken(null);
    setNotice('Disconnected from Google Classroom session. Cached preview remains available offline.');
  }

  function toggleSelection(courseworkId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(courseworkId)) next.delete(courseworkId);
      else next.add(courseworkId);
      return next;
    });
  }

  async function handleImportSelected(items: ClassroomImportCandidate[], overwriteExisting = false) {
    if (!user || items.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      let latestTasks = existingTasks;
      let latestStatus: SyncStatus = 'Synced';
      for (const item of items) {
        const existing = overwriteExisting
          ? existingTasks.find((t) => t.classroom_coursework_id === item.courseworkId)
          : undefined;
        const task = candidateToAcademicTask(item, user.id, existing);
        const res = await saveTaskOfflineFirst(user.id, task);
        latestTasks = res.tasks;
        latestStatus = res.syncStatus;
      }
      onTasksChange(latestTasks, latestStatus);
      setSelectedIds(new Set());
      setNotice(`Imported ${items.length} item(s) into Tasks & Assignments and Academic Calendar.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Consent & Connection Card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Google Classroom Integration (Optional)
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Separate read-only OAuth authorization. SchedMate never submits assignments, runs
              background tracking, or overwrites your local tasks silently.
            </p>
          </div>
          <span
            className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
              accessToken
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            {accessToken ? 'Connected' : 'Disconnected'}
          </span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-1.5">
          <div className="font-bold text-slate-900 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Minimal Read-Only Scopes Requested
          </div>
          <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-slate-600">
            {CLASSROOM_MINIMAL_SCOPES.map((s) => (
              <li key={s} className="font-mono">
                {s}
              </li>
            ))}
          </ul>
          {cache.lastSyncedAt && (
            <div className="text-[11px] text-slate-500 pt-1">
              Last successful sync: {new Date(cache.lastSyncedAt).toLocaleString()}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {!getConfiguredGoogleClientId() && (
            <div className="flex-1 min-w-[240px]">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Google OAuth Web Client ID
              </label>
              <input
                type="text"
                value={clientIdInput}
                onChange={(e) => setClientIdInput(e.target.value)}
                placeholder="xxxx.apps.googleusercontent.com"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleConnectAndSync()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
          >
            {accessToken ? <RefreshCw className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
            {loading
              ? 'Syncing...'
              : accessToken
              ? 'Refresh Classroom Preview'
              : 'Authorize & Fetch Classroom'}
          </button>

          {accessToken && (
            <button
              type="button"
              onClick={handleDisconnect}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Link2Off className="w-4 h-4" />
              Disconnect
            </button>
          )}
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
      </section>

      {/* Import Preview (New Items) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Selective Import Preview ({fresh.length} new)
            </h2>
            <p className="text-xs text-slate-500">
              Choose which coursework items to import into Tasks &amp; Assignments and Academic
              Calendar.
            </p>
          </div>

          {fresh.length > 0 && (
            <button
              type="button"
              disabled={loading || selectedIds.size === 0}
              onClick={() =>
                void handleImportSelected(
                  fresh.filter((f) => selectedIds.has(f.courseworkId)),
                  false
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Import Selected ({selectedIds.size})
            </button>
          )}
        </div>

        {fresh.length === 0 ? (
          <p className="text-xs text-slate-500">
            No new Classroom items in preview. Authorize &amp; fetch above to check for updates.
          </p>
        ) : (
          <div className="space-y-2">
            {fresh.map((item) => (
              <label
                key={item.courseworkId}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-xs hover:bg-slate-50 cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(item.courseworkId)}
                    onChange={() => toggleSelection(item.courseworkId)}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-bold text-slate-900">{item.title}</div>
                    <div className="text-slate-500 mt-0.5">
                      {item.courseName} • Due: {item.deadlineDate}
                      {item.deadlineTime ? ` ${item.deadlineTime}` : ''}
                    </div>
                  </div>
                </div>
                {item.classroomUrl && (
                  <a
                    href={item.classroomUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-blue-600 hover:underline shrink-0"
                  >
                    Open
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </label>
            ))}
          </div>
        )}
      </section>

      {/* Conflict Resolution */}
      {conflicts.length > 0 && (
        <section className="bg-white border border-amber-200 rounded-2xl p-6 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-amber-900 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-700" />
            Already Imported / Conflict Review ({conflicts.length})
          </h2>
          <p className="text-xs text-amber-800">
            These items already exist in your local Tasks. SchedMate preserves your local status and
            edits unless you explicitly choose to update from Classroom.
          </p>
          <div className="space-y-2">
            {conflicts.map(({ candidate, existingTask }) => (
              <div
                key={candidate.courseworkId}
                className="rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-bold text-slate-900">{candidate.title}</div>
                  <div className="text-slate-600 mt-0.5">
                    Local status: <strong>{existingTask.status}</strong> • Classroom due:{' '}
                    {candidate.deadlineDate}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleImportSelected([candidate], true)}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                >
                  Update Details (Keep Status)
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
