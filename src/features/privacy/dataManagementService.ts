import { supabase } from '../../lib/supabase/client';
import {
  exportTasksToCsv,
  validateBackupPayload,
  type SchedMateBackupPayload,
} from '../../lib/privacy/backupHelpers';
import type { UserProfile } from '../../types/profile';
import type { AcademicTask } from '../../types/task';

export { exportTasksToCsv, validateBackupPayload, type SchedMateBackupPayload };

const CONSENT_KEY_PREFIX = 'schedmate_processing_consent_v1_';
const TEMP_PROCESSING_PREFIX = 'schedmate_temp_proc_';

export function hasProcessingConsent(userId: string): boolean {
  try {
    return Boolean(localStorage.getItem(`${CONSENT_KEY_PREFIX}${userId}`));
  } catch {
    return false;
  }
}

export function recordProcessingConsent(userId: string): string {
  const ts = new Date().toISOString();
  try {
    localStorage.setItem(`${CONSENT_KEY_PREFIX}${userId}`, ts);
  } catch {
    // Ignore storage errors
  }
  return ts;
}

/**
 * Cleans up expired temporary processing buffers from local storage.
 */
export function cleanupTemporaryProcessingData(maxAgeMs = 24 * 60 * 60 * 1000): number {
  let removed = 0;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(TEMP_PROCESSING_PREFIX)) continue;
      const raw = localStorage.getItem(key);
      if (!raw) {
        keysToRemove.push(key);
        continue;
      }
      try {
        const parsed = JSON.parse(raw) as { createdAt?: string };
        const age = parsed.createdAt ? Date.now() - new Date(parsed.createdAt).getTime() : maxAgeMs + 1;
        if (age > maxAgeMs) keysToRemove.push(key);
      } catch {
        keysToRemove.push(key);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
      removed++;
    }
  } catch {
    // Ignore storage errors
  }
  return removed;
}

export async function exportFullUserBackup(userId: string): Promise<SchedMateBackupPayload> {
  const [
    { data: profile },
    { data: corDocuments },
    { data: corSubjects },
    { data: academicTerms },
    { data: scheduleRules },
    { data: scheduleExceptions },
    { data: classOccurrences },
    { data: tasks },
    { data: subjectResources },
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('cor_documents').select('*').eq('user_id', userId),
    supabase.from('cor_subjects').select('*').eq('user_id', userId),
    supabase.from('academic_terms').select('*').eq('user_id', userId),
    supabase.from('schedule_rules').select('*').eq('user_id', userId),
    supabase.from('schedule_exceptions').select('*').eq('user_id', userId),
    supabase.from('class_occurrences').select('*').eq('user_id', userId),
    supabase.from('tasks').select('*').eq('user_id', userId),
    supabase.from('subject_resources').select('*').eq('user_id', userId),
  ]);

  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    userId,
    profile: (profile as UserProfile | null) ?? null,
    corDocuments: (corDocuments ?? []) as Record<string, unknown>[],
    corSubjects: (corSubjects ?? []) as Record<string, unknown>[],
    academicTerms: (academicTerms ?? []) as Record<string, unknown>[],
    scheduleRules: (scheduleRules ?? []) as Record<string, unknown>[],
    scheduleExceptions: (scheduleExceptions ?? []) as Record<string, unknown>[],
    classOccurrences: (classOccurrences ?? []) as Record<string, unknown>[],
    tasks: (tasks ?? []) as AcademicTask[],
    subjectResources: (subjectResources ?? []) as Record<string, unknown>[],
  };
}

export async function restoreFromBackup(
  userId: string,
  backup: SchedMateBackupPayload
): Promise<{ restoredTasks: number; restoredResources: number }> {
  let restoredTasks = 0;
  let restoredResources = 0;

  if (backup.tasks.length > 0) {
    const taskRows = backup.tasks.map((t) => ({
      ...t,
      user_id: userId, // Enforce authenticated ownership regardless of backup contents
      term_id: null,
      rule_id: null,
    }));
    const { error } = await supabase.from('tasks').upsert(taskRows, { onConflict: 'id' });
    if (error) throw error;
    restoredTasks = taskRows.length;
  }

  if (Array.isArray(backup.subjectResources) && backup.subjectResources.length > 0) {
    const resRows = backup.subjectResources.map((r) => ({
      ...r,
      user_id: userId,
      rule_id: null,
    }));
    const { error } = await supabase
      .from('subject_resources')
      .upsert(resRows, { onConflict: 'id' });
    if (error) throw error;
    restoredResources = resRows.length;
  }

  return { restoredTasks, restoredResources };
}

/**
 * Resets an active/draft academic term's generated schedule & rules while preserving CORs, tasks, and profile.
 */
export async function resetActiveAcademicTerm(userId: string, termId: string): Promise<void> {
  await supabase.from('class_occurrences').delete().eq('term_id', termId).eq('user_id', userId);
  await supabase.from('schedule_exceptions').delete().eq('term_id', termId).eq('user_id', userId);
  await supabase.from('schedule_rules').delete().eq('term_id', termId).eq('user_id', userId);
  const { error } = await supabase
    .from('academic_terms')
    .delete()
    .eq('id', termId)
    .eq('user_id', userId);
  if (error) throw error;
}

/**
 * Clears all active/draft terms, schedule rules, exceptions, and calendar class occurrences
 * (and archives current approved CORs) so the user can start fresh and upload a new COR.
 */
export async function cleanWorkingScheduleForNewCor(userId: string): Promise<void> {
  await supabase.from('class_occurrences').delete().eq('user_id', userId);
  await supabase.from('schedule_exceptions').delete().eq('user_id', userId);
  await supabase.from('schedule_rules').delete().eq('user_id', userId);
  await supabase.from('academic_terms').delete().eq('user_id', userId);
  await supabase
    .from('cor_documents')
    .update({ status: 'archived' })
    .eq('user_id', userId)
    .in('status', ['approved', 'pending', 'needs_correction', 'uploaded']);

  try {
    localStorage.removeItem(`schedmate_active_academic_${userId}`);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Permanently deletes all user-owned academic data (except auth account) after explicit confirmation.
 */
export async function deleteAllUserData(userId: string): Promise<void> {
  await supabase.from('tasks').delete().eq('user_id', userId);
  await supabase.from('subject_resources').delete().eq('user_id', userId);
  await supabase.from('class_occurrences').delete().eq('user_id', userId);
  await supabase.from('schedule_exceptions').delete().eq('user_id', userId);
  await supabase.from('schedule_rules').delete().eq('user_id', userId);
  await supabase.from('academic_terms').delete().eq('user_id', userId);
  await supabase.from('cor_subjects').delete().eq('user_id', userId);
  await supabase.from('cor_documents').delete().eq('user_id', userId);

  try {
    const prefixes = [
      `schedmate_tasks_v1_${userId}`,
      `schedmate_task_queue_v1_${userId}`,
      `schedmate_active_academic_${userId}`,
      `schedmate_cor_history_${userId}`,
      `schedmate_resources_v1_${userId}`,
    ];
    for (const k of prefixes) localStorage.removeItem(k);
  } catch {
    // Ignore storage errors
  }
}
