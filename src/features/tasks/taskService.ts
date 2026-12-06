import { supabase } from '../../lib/supabase/client';
import type { AcademicTask, PendingTaskMutation, SyncStatus } from '../../types/task';

const TASKS_KEY_PREFIX = 'schedmate_tasks_v1_';
const QUEUE_KEY_PREFIX = 'schedmate_task_queue_v1_';

function readLocalTasks(userId: string): AcademicTask[] {
  try {
    const raw = localStorage.getItem(`${TASKS_KEY_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as AcademicTask[]) : [];
  } catch {
    return [];
  }
}

function writeLocalTasks(userId: string, tasks: AcademicTask[]) {
  try {
    localStorage.setItem(`${TASKS_KEY_PREFIX}${userId}`, JSON.stringify(tasks));
  } catch {
    // Ignore storage quota errors
  }
}

export function readPendingQueue(userId: string): PendingTaskMutation[] {
  try {
    const raw = localStorage.getItem(`${QUEUE_KEY_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as PendingTaskMutation[]) : [];
  } catch {
    return [];
  }
}

function writePendingQueue(userId: string, queue: PendingTaskMutation[]) {
  try {
    localStorage.setItem(`${QUEUE_KEY_PREFIX}${userId}`, JSON.stringify(queue));
  } catch {
    // Ignore storage quota errors
  }
}

export async function flushPendingTaskQueue(userId: string): Promise<{
  syncStatus: SyncStatus;
  remaining: number;
}> {
  const queue = readPendingQueue(userId);
  if (queue.length === 0) {
    return { syncStatus: 'Synced', remaining: 0 };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { syncStatus: 'Pending', remaining: queue.length };
  }

  const remaining: PendingTaskMutation[] = [];
  for (const item of queue) {
    try {
      if (item.operation === 'upsert' && item.payload) {
        const t = item.payload;
        const { error } = await supabase.from('tasks').upsert(
          {
            id: t.id,
            user_id: userId,
            term_id: t.term_id,
            rule_id: t.rule_id,
            subject_code: t.subject_code,
            title: t.title,
            topic: t.topic,
            instructions: t.instructions,
            deadline_date: t.deadline_date,
            deadline_time: t.deadline_time,
            reminder_enabled: t.reminder_enabled,
            reminder_minutes_before: t.reminder_minutes_before,
            recurrence: t.recurrence,
            status: t.status,
            completed_at: t.completed_at,
            source: t.source,
            classroom_url: t.classroom_url,
            classroom_coursework_id: t.classroom_coursework_id,
            sync_version: t.sync_version,
          },
          { onConflict: 'id' }
        );
        if (error) throw error;
      } else if (item.operation === 'delete') {
        const { error } = await supabase
          .from('tasks')
          .delete()
          .eq('id', item.taskId)
          .eq('user_id', userId);
        if (error) throw error;
      }
    } catch {
      // Preserve failed mutation for retry; never silently discard
      remaining.push(item);
    }
  }

  writePendingQueue(userId, remaining);
  return {
    syncStatus: remaining.length === 0 ? 'Synced' : 'Failed',
    remaining: remaining.length,
  };
}

export async function syncAndLoadTasks(userId: string): Promise<{
  tasks: AcademicTask[];
  syncStatus: SyncStatus;
}> {
  const flushRes = await flushPendingTaskQueue(userId);
  const localTasks = readLocalTasks(userId);

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { tasks: localTasks, syncStatus: flushRes.remaining > 0 ? 'Pending' : 'Synced' };
  }

  try {
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', userId)
      .order('deadline_date', { ascending: true });

    if (error) throw error;

    const remoteTasks = (data ?? []) as AcademicTask[];
    const pendingIds = new Set(readPendingQueue(userId).map((q) => q.taskId));

    // Preserve any local tasks that still have unsynchronized mutations
    const mergedMap = new Map<string, AcademicTask>();
    for (const rt of remoteTasks) {
      mergedMap.set(rt.id, rt);
    }
    for (const lt of localTasks) {
      if (pendingIds.has(lt.id)) {
        mergedMap.set(lt.id, lt);
      }
    }

    const merged = Array.from(mergedMap.values()).sort((a, b) =>
      a.deadline_date.localeCompare(b.deadline_date)
    );
    writeLocalTasks(userId, merged);

    return {
      tasks: merged,
      syncStatus: flushRes.syncStatus,
    };
  } catch {
    return {
      tasks: localTasks,
      syncStatus: flushRes.remaining > 0 ? 'Failed' : 'Pending',
    };
  }
}

export async function saveTaskOfflineFirst(
  userId: string,
  task: AcademicTask
): Promise<{ tasks: AcademicTask[]; syncStatus: SyncStatus }> {
  const local = readLocalTasks(userId);
  const existingIdx = local.findIndex((t) => t.id === task.id);
  const nextTask: AcademicTask = {
    ...task,
    sync_version: (existingIdx >= 0 ? local[existingIdx].sync_version : 0) + 1,
    updated_at: new Date().toISOString(),
  };

  const updatedLocal =
    existingIdx >= 0
      ? local.map((t, i) => (i === existingIdx ? nextTask : t))
      : [...local, nextTask];

  writeLocalTasks(userId, updatedLocal);

  const queue = readPendingQueue(userId).filter((q) => q.taskId !== nextTask.id);
  queue.push({
    idempotencyKey: `${nextTask.id}:${nextTask.sync_version}`,
    operation: 'upsert',
    taskId: nextTask.id,
    payload: nextTask,
    createdAt: new Date().toISOString(),
  });
  writePendingQueue(userId, queue);

  const flushRes = await flushPendingTaskQueue(userId);
  return { tasks: updatedLocal, syncStatus: flushRes.syncStatus };
}

export async function deleteTaskOfflineFirst(
  userId: string,
  taskId: string
): Promise<{ tasks: AcademicTask[]; syncStatus: SyncStatus }> {
  const updatedLocal = readLocalTasks(userId).filter((t) => t.id !== taskId);
  writeLocalTasks(userId, updatedLocal);

  const queue = readPendingQueue(userId).filter((q) => q.taskId !== taskId);
  queue.push({
    idempotencyKey: `del:${taskId}:${Date.now()}`,
    operation: 'delete',
    taskId,
    createdAt: new Date().toISOString(),
  });
  writePendingQueue(userId, queue);

  const flushRes = await flushPendingTaskQueue(userId);
  return { tasks: updatedLocal, syncStatus: flushRes.syncStatus };
}
