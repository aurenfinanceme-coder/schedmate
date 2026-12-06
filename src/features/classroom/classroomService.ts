import {
  CLASSROOM_MINIMAL_SCOPES,
  mapCourseworkToCandidate,
  type ClassroomCourse,
  type ClassroomCourseWork,
  type ClassroomImportCandidate,
} from '../../lib/classroom/classroomMapper';
import {
  getConfiguredGoogleClientId,
  requestGoogleScopesToken,
} from './googleAuthHelper';

export { getConfiguredGoogleClientId };

const CACHE_KEY_PREFIX = 'schedmate_classroom_cache_v1_';

export interface ClassroomCacheState {
  lastSyncedAt: string | null;
  courses: ClassroomCourse[];
  candidates: ClassroomImportCandidate[];
}

export function loadClassroomCache(userId: string): ClassroomCacheState {
  try {
    const raw = localStorage.getItem(`${CACHE_KEY_PREFIX}${userId}`);
    if (!raw) return { lastSyncedAt: null, courses: [], candidates: [] };
    return JSON.parse(raw) as ClassroomCacheState;
  } catch {
    return { lastSyncedAt: null, courses: [], candidates: [] };
  }
}

function saveClassroomCache(userId: string, state: ClassroomCacheState) {
  try {
    localStorage.setItem(`${CACHE_KEY_PREFIX}${userId}`, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export async function requestClassroomAccessToken(clientId: string): Promise<string> {
  return requestGoogleScopesToken(clientId, CLASSROOM_MINIMAL_SCOPES);
}

export async function fetchClassroomPreview(
  userId: string,
  accessToken: string
): Promise<ClassroomCacheState> {
  const headers = { Authorization: `Bearer ${accessToken}` };

  const coursesRes = await fetch(
    'https://classroom.googleapis.com/v1/courses?courseStates=ACTIVE&pageSize=20',
    { headers }
  );
  if (!coursesRes.ok) {
    throw new Error(`Google Classroom courses API returned ${coursesRes.status}`);
  }
  const coursesJson = (await coursesRes.json()) as { courses?: ClassroomCourse[] };
  const courses = coursesJson.courses ?? [];

  const allCandidates: ClassroomImportCandidate[] = [];
  for (const course of courses) {
    const cwRes = await fetch(
      `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(
        course.id
      )}/courseWork?courseWorkStates=PUBLISHED&pageSize=25`,
      { headers }
    );
    if (!cwRes.ok) continue;
    const cwJson = (await cwRes.json()) as { courseWork?: ClassroomCourseWork[] };
    for (const cw of cwJson.courseWork ?? []) {
      allCandidates.push(mapCourseworkToCandidate(cw, course.name));
    }
  }

  const state: ClassroomCacheState = {
    lastSyncedAt: new Date().toISOString(),
    courses,
    candidates: allCandidates,
  };
  saveClassroomCache(userId, state);
  return state;
}
