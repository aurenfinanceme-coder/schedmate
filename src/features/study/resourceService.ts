import { supabase } from '../../lib/supabase/client';
import type { CorDocumentDraft } from '../../types/cor';
import type { AcademicTerm, ScheduleRule } from '../../types/schedule';
import type { SubjectResource } from '../../types/study';
import type { AcademicTask } from '../../types/task';
import { listCorDocuments } from '../cor/corService';
import { listAcademicTerms } from '../schedule/periodService';

const RESOURCE_CACHE_PREFIX = 'schedmate_resources_v1_';

function saveResourcesLocally(userId: string, list: SubjectResource[]) {
  try {
    localStorage.setItem(`${RESOURCE_CACHE_PREFIX}${userId}`, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

function loadResourcesLocally(userId: string): SubjectResource[] {
  try {
    const raw = localStorage.getItem(`${RESOURCE_CACHE_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as SubjectResource[]) : [];
  } catch {
    return [];
  }
}

export async function listSubjectResources(userId: string): Promise<{
  resources: SubjectResource[];
  fromCache: boolean;
}> {
  try {
    const { data, error } = await supabase
      .from('subject_resources')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (error) throw error;
    const resources = (data ?? []) as SubjectResource[];
    saveResourcesLocally(userId, resources);
    return { resources, fromCache: false };
  } catch {
    return { resources: loadResourcesLocally(userId), fromCache: true };
  }
}

export async function createSubjectResource(
  userId: string,
  input: Omit<SubjectResource, 'id' | 'user_id' | 'created_at' | 'updated_at'>
): Promise<SubjectResource> {
  const { data, error } = await supabase
    .from('subject_resources')
    .insert({
      user_id: userId,
      rule_id: input.rule_id,
      subject_code: input.subject_code.trim(),
      title: input.title.trim(),
      resource_type: input.resource_type,
      url: input.url?.trim() || null,
      content: input.content,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as SubjectResource;
}

export async function deleteSubjectResource(userId: string, resourceId: string): Promise<void> {
  const { error } = await supabase
    .from('subject_resources')
    .delete()
    .eq('id', resourceId)
    .eq('user_id', userId);
  if (error) throw error;
}

export interface ArchiveBundle {
  pastTerms: { term: AcademicTerm; rules: ScheduleRule[] }[];
  archivedCors: CorDocumentDraft[];
  completedTasks: AcademicTask[];
}

export async function fetchAcademicArchive(
  userId: string,
  allTasks: AcademicTask[]
): Promise<ArchiveBundle> {
  const [termBundles, corRes] = await Promise.all([
    listAcademicTerms(userId),
    listCorDocuments(userId),
  ]);

  const pastTerms = termBundles
    .filter((b) => b.term.status === 'archived' || b.term.status === 'completed')
    .map((b) => ({ term: b.term, rules: b.rules }));

  const archivedCors = corRes.documents.filter(
    (c) => c.status === 'archived' || c.status === 'replaced'
  );

  const completedTasks = allTasks.filter((t) => t.status === 'done');

  return { pastTerms, archivedCors, completedTasks };
}
