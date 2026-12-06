import { supabase } from '../../lib/supabase/client';
import type { CorDocumentDraft, CorStatus, CorSubjectDraft, DayCode } from '../../types/cor';

const LOCAL_COR_KEY_PREFIX = 'schedmate_cor_history_';

function saveCorHistoryLocally(userId: string, docs: CorDocumentDraft[]) {
  try {
    localStorage.setItem(`${LOCAL_COR_KEY_PREFIX}${userId}`, JSON.stringify(docs));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getLocalCorHistory(userId: string): CorDocumentDraft[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_COR_KEY_PREFIX}${userId}`);
    if (!raw) return [];
    return JSON.parse(raw) as CorDocumentDraft[];
  } catch {
    return [];
  }
}

export async function listCorDocuments(userId: string): Promise<{
  documents: CorDocumentDraft[];
  fromCache: boolean;
}> {
  try {
    const { data: docs, error: docsError } = await supabase
      .from('cor_documents')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (docsError) throw docsError;

    const { data: subjects, error: subjError } = await supabase
      .from('cor_subjects')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (subjError) throw subjError;

    const subjectsByDoc = new Map<string, CorSubjectDraft[]>();
    for (const row of subjects ?? []) {
      const list = subjectsByDoc.get(row.cor_document_id as string) ?? [];
      list.push({
        localId: row.id as string,
        id: row.id as string,
        subject_code: (row.subject_code as string) ?? '',
        subject_description: (row.subject_description as string) ?? '',
        class_days: ((row.class_days as string[]) ?? []) as DayCode[],
        raw_days: (row.raw_days as string) ?? '',
        start_time: (row.start_time as string) ?? '',
        end_time: (row.end_time as string) ?? '',
        room: (row.room as string) ?? '',
        modality: (row.modality as string) ?? '',
        instructor: (row.instructor as string) ?? '',
        confidence: row.confidence !== null ? Number(row.confidence) : null,
        needs_verification: Boolean(row.needs_verification),
      });
      subjectsByDoc.set(row.cor_document_id as string, list);
    }

    const mapped: CorDocumentDraft[] = (docs ?? []).map((doc) => ({
      id: doc.id as string,
      file_name: doc.file_name as string,
      file_type: doc.file_type as string,
      status: doc.status as CorStatus,
      student_name: (doc.student_name as string) ?? '',
      student_number: (doc.student_number as string) ?? '',
      school: (doc.school as string) ?? '',
      course: (doc.course as string) ?? '',
      year_level: (doc.year_level as string) ?? '',
      academic_term: (doc.academic_term as string) ?? '',
      raw_ocr_text: (doc.raw_ocr_text as string) ?? '',
      overall_confidence:
        doc.overall_confidence !== null ? Number(doc.overall_confidence) : null,
      replaced_by_id: (doc.replaced_by_id as string | null) ?? null,
      verified_at: (doc.verified_at as string | null) ?? null,
      created_at: doc.created_at as string,
      updated_at: doc.updated_at as string,
      subjects: subjectsByDoc.get(doc.id as string) ?? [],
    }));

    saveCorHistoryLocally(userId, mapped);
    return { documents: mapped, fromCache: false };
  } catch {
    return { documents: getLocalCorHistory(userId), fromCache: true };
  }
}

export async function saveCorDocument(
  userId: string,
  draft: CorDocumentDraft,
  nextStatus: CorStatus
): Promise<CorDocumentDraft> {
  const nowIso = new Date().toISOString();
  const docPayload = {
    user_id: userId,
    file_name: draft.file_name,
    file_type: draft.file_type,
    status: nextStatus,
    student_name: draft.student_name.trim() || null,
    student_number: draft.student_number.trim() || null,
    school: draft.school.trim() || null,
    course: draft.course.trim() || null,
    year_level: draft.year_level.trim() || null,
    academic_term: draft.academic_term.trim() || null,
    raw_ocr_text: draft.raw_ocr_text || null,
    overall_confidence: draft.overall_confidence,
    verified_at: nextStatus === 'approved' ? nowIso : draft.verified_at ?? null,
  };

  let savedDocId = draft.id;

  if (savedDocId) {
    const { error } = await supabase
      .from('cor_documents')
      .update(docPayload)
      .eq('id', savedDocId)
      .eq('user_id', userId);
    if (error) throw error;

    // Replace subjects cleanly for this draft
    const { error: delError } = await supabase
      .from('cor_subjects')
      .delete()
      .eq('cor_document_id', savedDocId)
      .eq('user_id', userId);
    if (delError) throw delError;
  } else {
    const { data, error } = await supabase
      .from('cor_documents')
      .insert(docPayload)
      .select('id')
      .single();
    if (error) throw error;
    savedDocId = data.id as string;
  }

  if (draft.subjects.length > 0) {
    const subjectRows = draft.subjects.map((s) => ({
      user_id: userId,
      cor_document_id: savedDocId!,
      subject_code: s.subject_code.trim(),
      subject_description: s.subject_description.trim(),
      class_days: s.class_days,
      raw_days: s.raw_days.trim() || null,
      start_time: s.start_time.trim() || null,
      end_time: s.end_time.trim() || null,
      // Preserve TBA or blank room exactly
      room: s.room.trim(),
      // Modality only if explicitly written
      modality: s.modality.trim() || null,
      // Optional manual instructor
      instructor: s.instructor.trim() || null,
      confidence: s.confidence,
      needs_verification: s.needs_verification,
    }));

    const { error: subjErr } = await supabase.from('cor_subjects').insert(subjectRows);
    if (subjErr) throw subjErr;
  }

  return {
    ...draft,
    id: savedDocId,
    status: nextStatus,
    verified_at: docPayload.verified_at,
  };
}

/**
 * Replaces an existing approved COR while preserving historical records.
 * Never deletes existing CORs, tasks, or schedule history.
 */
export async function replaceApprovedCor(
  userId: string,
  previousApprovedId: string,
  newDraft: CorDocumentDraft,
  newStatus: CorStatus
): Promise<CorDocumentDraft> {
  const savedNew = await saveCorDocument(userId, newDraft, newStatus);

  const { error } = await supabase
    .from('cor_documents')
    .update({
      status: 'replaced',
      replaced_by_id: savedNew.id ?? null,
    })
    .eq('id', previousApprovedId)
    .eq('user_id', userId);

  if (error) throw error;
  return savedNew;
}

export async function archiveCorDocument(userId: string, corId: string): Promise<void> {
  const { error } = await supabase
    .from('cor_documents')
    .update({ status: 'archived' })
    .eq('id', corId)
    .eq('user_id', userId);
  if (error) throw error;
}
