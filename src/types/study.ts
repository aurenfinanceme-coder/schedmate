export type ResourceType = 'note' | 'link' | 'study_material';

export interface SubjectResource {
  id: string;
  user_id: string;
  rule_id: string | null;
  subject_code: string;
  title: string;
  resource_type: ResourceType;
  url: string | null;
  content: string;
  created_at?: string;
  updated_at?: string;
}

export interface RetrievalMatch {
  resourceId: string;
  subjectCode: string;
  title: string;
  resourceType: ResourceType;
  url: string | null;
  excerpt: string;
  similarityScore: number; // 0 to 100
  matchedTerms: string[];
}
