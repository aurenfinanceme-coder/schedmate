import { useState } from 'react';
import { CheckCircle2, LogOut, RefreshCw, Shield, UserCheck, WifiOff } from 'lucide-react';
import { AnimalAvatarIcon, ANIMAL_AVATAR_OPTIONS } from '../../components/AnimalAvatarIcon';
import { PolarBearMascot } from '../../components/PolarBearMascot';
import type { AnimalAvatarId, AppLanguage, ThemeMode } from '../../types/profile';
import { useAuth } from '../auth/AuthContext';

const LEVEL_LABEL: Record<string, string> = {
  jhs: 'Junior High School',
  shs: 'Senior High School',
  college: 'College',
};

export function ProfileView({ embedded = false }: { embedded?: boolean }) {
  const { user, profile, isOfflineFallback, signOut, updateProfile, refreshProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [school, setSchool] = useState(profile?.school ?? '');
  const [yearLevel, setYearLevel] = useState(profile?.year_level ?? '');
  const [animalAvatar, setAnimalAvatar] = useState<AnimalAvatarId>(
    profile?.animal_avatar ?? 'google'
  );
  const [themeMode, setThemeMode] = useState<ThemeMode>(profile?.theme_mode ?? 'minimalist');
  const [language, setLanguage] = useState<AppLanguage>(profile?.language ?? 'en');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!profile) return null;

  const googlePhotoUrl =
    (user?.user_metadata?.avatar_url as string | undefined) ??
    (user?.user_metadata?.picture as string | undefined) ??
    null;

  async function handleSave() {
    setSaving(true);
    setFeedback(null);
    const { error } = await updateProfile({
      full_name: fullName.trim() || null,
      school: school.trim() || null,
      year_level: yearLevel.trim() || null,
      animal_avatar: animalAvatar,
      theme_mode: themeMode,
      language,
    });
    setSaving(false);
    if (error) {
      setFeedback(`Update failed: ${error}`);
    } else {
      setEditing(false);
      setFeedback('Profile updated.');
    }
  }

  return (
    <div className={embedded ? '' : 'min-h-screen bg-slate-50'}>
      {!embedded && (
        <header className="bg-white border-b border-slate-200">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <PolarBearMascot size={38} />
              <div>
                <span className="font-bold text-slate-900">SchedMate</span>
                <span className="ml-2 text-xs font-medium text-slate-500 hidden sm:inline">
                  Your Personal Academic Companion
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void refreshProfile()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                title="Refresh profile"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Sync
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          </div>
        </header>
      )}

      <main className={embedded ? 'space-y-6' : 'max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6'}>
        {isOfflineFallback && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-center gap-2.5 text-sm text-amber-800">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              Viewing locally cached profile (IndexedDB). Changes require an internet connection to
              sync.
            </span>
          </div>
        )}

        {feedback && (
          <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
            {feedback}
          </div>
        )}

        {/* Profile Card */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <AnimalAvatarIcon
                avatarId={profile.animal_avatar}
                googlePhotoUrl={googlePhotoUrl}
                size={56}
              />
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  {profile.full_name || 'SchedMate Student'}
                </h1>
                <p className="text-sm text-slate-500">{profile.email || user?.email}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setFullName(profile.full_name ?? '');
                setSchool(profile.school ?? '');
                setYearLevel(profile.year_level ?? '');
                setAnimalAvatar(profile.animal_avatar ?? 'google');
                setThemeMode(profile.theme_mode);
                setLanguage(profile.language);
                setEditing((prev) => !prev);
              }}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer self-start sm:self-auto"
            >
              {editing ? 'Cancel' : 'Edit Profile'}
            </button>
          </div>

          {!editing ? (
            <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 border-t border-slate-100 text-sm">
              <div>
                <dt className="text-xs font-medium text-slate-500">Academic Level</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {profile.academic_level ? LEVEL_LABEL[profile.academic_level] : 'Not set'}
                </dd>
              </div>
              {profile.academic_level === 'college' ? (
                <div>
                  <dt className="text-xs font-medium text-slate-500">Department</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {profile.department ?? 'Not set'}
                  </dd>
                </div>
              ) : (
                <div>
                  <dt className="text-xs font-medium text-slate-500">Track / Section</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {profile.high_school_track || 'Not set'}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-xs font-medium text-slate-500">Year / Grade Level</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {profile.year_level || 'Not set'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">School</dt>
                <dd className="mt-1 font-medium text-slate-900">{profile.school || 'Not set'}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Theme Preference</dt>
                <dd className="mt-1 font-medium text-slate-900 capitalize">{profile.theme_mode}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Language</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {profile.language === 'tl-en' ? 'Filipino / Taglish' : 'English'}
                </dd>
              </div>
            </dl>
          ) : (
            <div className="mt-6 pt-6 border-t border-slate-100 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">School</label>
                  <input
                    type="text"
                    value={school}
                    onChange={(e) => setSchool(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Year / Grade Level
                  </label>
                  <input
                    type="text"
                    value={yearLevel}
                    onChange={(e) => setYearLevel(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Theme</label>
                  <select
                    value={themeMode}
                    onChange={(e) => setThemeMode(e.target.value as ThemeMode)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="minimalist">Minimalist (Default)</option>
                    <option value="dynamic">Dynamic (Optional)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as AppLanguage)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="en">English</option>
                    <option value="tl-en">Filipino / Taglish</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Profile Avatar
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {ANIMAL_AVATAR_OPTIONS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setAnimalAvatar(item.id)}
                      className={`rounded-xl border py-2 px-1.5 flex flex-col items-center text-center text-[11px] font-medium transition cursor-pointer ${
                        animalAvatar === item.id
                          ? 'border-blue-600 bg-blue-50 text-blue-700 ring-1 ring-blue-600'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <AnimalAvatarIcon
                        avatarId={item.id}
                        googlePhotoUrl={googlePhotoUrl}
                        size={34}
                      />
                      <span className="mt-1 truncate w-full">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          )}
        </section>

        {/* Phase 2 Security & Ownership Status */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-600" />
            Account &amp; Phase 2 Security Status
          </h2>
          <ul className="mt-3 space-y-2 text-xs text-slate-600">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              Authenticated via Google OAuth (Supabase Auth PKCE)
            </li>
            <li className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              Row Level Security (RLS) active — profile scoped to your user ID
            </li>
          </ul>
          <p className="mt-4 text-xs text-slate-500">
            Next phases will unlock COR Processing (Phase 3), Schedule Generation (Phase 4), and
            Academic Preview &amp; Calendar (Phase 5).
          </p>
        </section>
      </main>
    </div>
  );
}
