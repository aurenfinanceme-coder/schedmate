import { useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  CloudUpload,
  Download,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AcademicTerm } from '../../types/schedule';
import type { AcademicTask } from '../../types/task';
import { useAuth } from '../auth/AuthContext';
import { getConfiguredGoogleClientId } from '../classroom/googleAuthHelper';
import { updateTermLifecycle } from '../schedule/periodService';
import { backupToGoogleDrive } from './driveBackupService';
import {
  cleanupTemporaryProcessingData,
  cleanWorkingScheduleForNewCor,
  deleteAllUserData,
  exportFullUserBackup,
  exportTasksToCsv,
  hasProcessingConsent,
  recordProcessingConsent,
  resetActiveAcademicTerm,
  restoreFromBackup,
  validateBackupPayload,
  type SchedMateBackupPayload,
} from './dataManagementService';

interface PrivacyDataViewProps {
  activeTerm: AcademicTerm | null;
  tasks: AcademicTask[];
  onRefreshAll: () => Promise<void>;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function PrivacyDataView({
  activeTerm,
  tasks,
  onRefreshAll,
}: PrivacyDataViewProps) {
  const { user } = useAuth();
  const [consented, setConsented] = useState(() =>
    user ? hasProcessingConsent(user.id) : false
  );
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [pendingRestore, setPendingRestore] = useState<SchedMateBackupPayload | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmCleanStartOpen, setConfirmCleanStartOpen] = useState(false);
  const [confirmDeleteText, setConfirmDeleteText] = useState('');

  if (!user) return null;

  function handleConsent() {
    if (!user) return;
    recordProcessingConsent(user.id);
    setConsented(true);
    setNotice('Document processing and privacy policy acknowledged.');
  }

  async function handleDriveBackup() {
    if (!user) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await backupToGoogleDrive(user.id);
      setNotice(`Backup uploaded to your Google Drive: "${res.fileName}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Drive backup failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleExportJson() {
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      const payload = await exportFullUserBackup(user.id);
      triggerDownload(
        `schedmate-backup-${new Date().toISOString().slice(0, 10)}.json`,
        JSON.stringify(payload, null, 2),
        'application/json'
      );
      setNotice('Full JSON backup downloaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Backup export failed.');
    } finally {
      setBusy(false);
    }
  }

  function handleExportCsv() {
    const csv = exportTasksToCsv(tasks);
    triggerDownload(
      `schedmate-tasks-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
    setNotice('Tasks exported to CSV.');
  }

  async function handleBackupFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setNotice(null);
    try {
      const text = await file.text();
      const parsed = validateBackupPayload(JSON.parse(text));
      setPendingRestore(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid backup file.');
    }
  }

  async function handleConfirmRestore() {
    if (!user || !pendingRestore) return;
    setBusy(true);
    setError(null);
    try {
      const res = await restoreFromBackup(user.id, pendingRestore);
      setPendingRestore(null);
      await onRefreshAll();
      setNotice(
        `Restore complete: ${res.restoredTasks} tasks and ${res.restoredResources} study resources restored.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Restore failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleArchiveActiveTerm() {
    if (!user || !activeTerm) return;
    setBusy(true);
    setError(null);
    try {
      await updateTermLifecycle(user.id, activeTerm.id, 'archived');
      await onRefreshAll();
      setNotice(`Archived "${activeTerm.name}". All records remain preserved in Academic Archive.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Archive failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResetActiveTerm() {
    if (!user || !activeTerm) return;
    setBusy(true);
    setError(null);
    try {
      await resetActiveAcademicTerm(user.id, activeTerm.id);
      setConfirmResetOpen(false);
      await onRefreshAll();
      setNotice(
        `Reset "${activeTerm.name}". Your COR documents, tasks, and profile remain preserved.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Term reset failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCleanWorkingSchedule() {
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      await cleanWorkingScheduleForNewCor(user.id);
      setConfirmCleanStartOpen(false);
      await onRefreshAll();
      setNotice(
        'Working schedule and calendar cleared, and previous CORs archived. Ready for a fresh COR upload!'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Clean start failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteAll() {
    if (!user || confirmDeleteText.trim() !== 'DELETE MY DATA') return;
    setBusy(true);
    setError(null);
    try {
      await deleteAllUserData(user.id);
      setConfirmDeleteText('');
      await onRefreshAll();
      setNotice('All academic records, CORs, tasks, and local caches have been deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete all data failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Privacy & Storage Policy */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Privacy, Backup &amp; Data Control
            </h1>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              You own all your academic records and generated documents. Uploaded COR images/PDFs
              and study files are processed locally/temporarily by default and are never retained
              on a server or uploaded to Google Drive without your explicit action.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-bold text-slate-900">Document Processing Consent</div>
            <div className="text-slate-600 mt-0.5">
              {consented
                ? 'Acknowledged. Temporary processing buffers are cleaned automatically.'
                : 'Please acknowledge the temporary local processing policy before generating documents.'}
            </div>
          </div>
          {consented ? (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 shrink-0">
              <CheckCircle2 className="w-4 h-4" />
              Acknowledged
            </span>
          ) : (
            <button
              type="button"
              onClick={handleConsent}
              className="rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 cursor-pointer shrink-0"
            >
              Acknowledge Policy
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              const count = cleanupTemporaryProcessingData();
              setNotice(`Temporary processing cleanup complete (${count} expired item(s) removed).`);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Clean Up Temporary Files
          </button>
        </div>
      </section>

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

      {/* Backup & Restore */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900">Backup, Export &amp; Restore</h2>
        <div className="flex flex-wrap gap-3 text-xs">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleExportJson()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download Full JSON Backup
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDriveBackup()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            title={
              getConfiguredGoogleClientId()
                ? 'One-click optional Google Drive backup'
                : 'Requires VITE_GOOGLE_CLIENT_ID in .env.local'
            }
          >
            <CloudUpload className="w-4 h-4" />
            Backup to Google Drive (Optional)
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export Tasks (CSV)
          </button>
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer">
            <Upload className="w-4 h-4" />
            Restore from JSON Backup
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleBackupFileChange(e)}
              className="sr-only"
            />
          </label>
        </div>

        {pendingRestore && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs space-y-3">
            <div className="font-bold text-blue-900">
              Preview Backup (Exported {new Date(pendingRestore.exportedAt).toLocaleString()})
            </div>
            <p className="text-blue-800">
              Contains {pendingRestore.tasks.length} tasks and{' '}
              {pendingRestore.subjectResources?.length ?? 0} study resources. Restoring will upsert
              these records under your authenticated account.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmRestore()}
                className="rounded-lg bg-blue-600 px-3.5 py-2 font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                Confirm Restore
              </button>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="rounded-lg border border-blue-200 bg-white px-3.5 py-2 font-semibold text-blue-800 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Separate Term & Account Data Operations */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900">Academic Term &amp; Data Lifecycle</h2>

        {/* Archive vs Reset */}
        {activeTerm ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <Archive className="w-4 h-4 text-indigo-600" />
                Archive Active Term
              </div>
              <p className="text-slate-600">
                Moves <strong>{activeTerm.name}</strong> to Academic Archive. All schedules, CORs,
                and tasks are preserved.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleArchiveActiveTerm()}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Archive Term
              </button>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-2.5">
              <div className="font-bold text-amber-900 flex items-center gap-1.5">
                <RotateCcw className="w-4 h-4 text-amber-700" />
                Reset Active Term
              </div>
              <p className="text-amber-800">
                Removes generated schedule occurrences and rules for{' '}
                <strong>{activeTerm.name}</strong>. Your CORs, tasks, and profile are preserved.
              </p>
              {!confirmResetOpen ? (
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(true)}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                >
                  Reset Term Schedule
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleResetActiveTerm()}
                    className="rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetOpen(false)}
                    className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">No active academic term to archive or reset.</p>
        )}

        {/* Clean Start for New COR */}
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-2.5 text-xs">
          <div className="font-bold text-indigo-900">
            Clean Working Schedule &amp; Start Fresh (Wait for New COR)
          </div>
          <p className="text-indigo-800">
            Clears all active/draft terms, timetable rules, and calendar class sessions, and
            archives your previous CORs so you can start clean and upload a new COR. Your profile
            and tasks remain safe.
          </p>
          {!confirmCleanStartOpen ? (
            <button
              type="button"
              onClick={() => setConfirmCleanStartOpen(true)}
              className="rounded-lg border border-indigo-300 bg-white px-3 py-1.5 font-semibold text-indigo-900 hover:bg-indigo-100 cursor-pointer"
            >
              Clean Schedule &amp; Start Fresh
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCleanWorkingSchedule()}
                className="rounded-lg bg-indigo-700 px-3 py-1.5 font-semibold text-white cursor-pointer"
              >
                Confirm Clean Start
              </button>
              <button
                type="button"
                onClick={() => setConfirmCleanStartOpen(false)}
                className="rounded-lg border border-indigo-300 bg-white px-3 py-1.5 font-semibold text-indigo-900 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {/* Delete All User Data */}
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 space-y-3 text-xs">
          <div className="font-bold text-rose-900 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            Delete All User Data (Permanent)
          </div>
          <p className="text-rose-800">
            This permanently deletes all CORs, academic terms, schedules, tasks, and study notes.
            Download a JSON backup above first if you want a copy. Type{' '}
            <strong>DELETE MY DATA</strong> to confirm:
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={confirmDeleteText}
              onChange={(e) => setConfirmDeleteText(e.target.value)}
              placeholder="Type DELETE MY DATA"
              className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              disabled={busy || confirmDeleteText.trim() !== 'DELETE MY DATA'}
              onClick={() => void handleDeleteAll()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 font-semibold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete All Data
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
