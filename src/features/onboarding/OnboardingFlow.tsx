import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Check,
  Code2,
  GraduationCap,
  Hotel,
  MoreHorizontal,
  School,
} from 'lucide-react';
import { AnimalAvatarIcon, ANIMAL_AVATAR_OPTIONS } from '../../components/AnimalAvatarIcon';
import { PolarBearMascot } from '../../components/PolarBearMascot';
import type {
  AcademicLevel,
  AnimalAvatarId,
  AppLanguage,
  CollegeDepartment,
  ThemeMode,
} from '../../types/profile';
import { useAuth } from '../auth/AuthContext';

const DEPARTMENTS: {
  id: CollegeDepartment;
  title: string;
  subtitle: string;
  accent: string;
  icon: typeof Code2;
}[] = [
  {
    id: 'BSEduc',
    title: 'Teacher Education',
    subtitle: 'BSEduc',
    accent: 'border-blue-200 bg-blue-50/70 text-blue-700',
    icon: BookOpen,
  },
  {
    id: 'BSCS',
    title: 'BSCS',
    subtitle: 'Computer Science',
    accent: 'border-violet-200 bg-violet-50/70 text-violet-700',
    icon: Code2,
  },
  {
    id: 'BSBA',
    title: 'BSBA',
    subtitle: 'Business Administration',
    accent: 'border-amber-200 bg-amber-50/70 text-amber-700',
    icon: Briefcase,
  },
  {
    id: 'BSHM',
    title: 'BSHM',
    subtitle: 'Hospitality Management',
    accent: 'border-rose-200 bg-rose-50/70 text-rose-700',
    icon: Hotel,
  },
];

export function OnboardingFlow() {
  const { user, profile, updateProfile, signOut } = useAuth();
  const googlePhotoUrl =
    (user?.user_metadata?.avatar_url as string | undefined) ??
    (user?.user_metadata?.picture as string | undefined) ??
    null;

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [academicLevel, setAcademicLevel] = useState<AcademicLevel>(
    profile?.academic_level ?? 'college'
  );
  const [department, setDepartment] = useState<CollegeDepartment>(
    profile?.department ?? 'BSCS'
  );
  const [highSchoolTrack, setHighSchoolTrack] = useState(
    profile?.high_school_track ?? ''
  );
  const [yearLevel, setYearLevel] = useState(profile?.year_level ?? '');
  const [school, setSchool] = useState(profile?.school ?? '');
  const [studentNumber, setStudentNumber] = useState(profile?.student_number ?? '');
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [animalAvatar, setAnimalAvatar] = useState<AnimalAvatarId>(
    profile?.animal_avatar && profile.animal_avatar !== 'none'
      ? profile.animal_avatar
      : 'google'
  );
  const [themeMode, setThemeMode] = useState<ThemeMode>(
    profile?.theme_mode ?? 'minimalist'
  );
  const [language, setLanguage] = useState<AppLanguage>(profile?.language ?? 'en');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFinish() {
    if (!fullName.trim()) {
      setError('Please enter your display name.');
      return;
    }

    setSaving(true);
    setError(null);

    const { error: updateError } = await updateProfile({
      full_name: fullName.trim(),
      academic_level: academicLevel,
      department: academicLevel === 'college' ? department : null,
      high_school_track: academicLevel !== 'college' ? highSchoolTrack.trim() || null : null,
      year_level: yearLevel.trim() || null,
      school: school.trim() || null,
      student_number: academicLevel === 'college' ? studentNumber.trim() || null : null,
      animal_avatar: animalAvatar,
      theme_mode: themeMode,
      language,
      onboarding_completed: true,
    });

    setSaving(false);
    if (updateError) {
      setError(updateError);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center px-4 py-8">
      <div className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <PolarBearMascot size={48} />
            <div>
              <h1 className="text-lg font-bold text-slate-900">SchedMate</h1>
              <p className="text-xs text-slate-500">Plan &bull; Study &bull; Achieve</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            Sign out
          </button>
        </div>

        {/* Stepper */}
        <div className="mt-6 flex items-center justify-center gap-2" aria-label="Onboarding progress">
          {[1, 2, 3].map((num) => {
            const active = step === num;
            const completed = step > num;
            return (
              <div key={num} className="flex items-center gap-2">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold border transition ${
                    completed
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : active
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-slate-100 border-slate-200 text-slate-500'
                  }`}
                >
                  {completed ? <Check className="w-4 h-4" /> : num}
                </div>
                {num < 3 && (
                  <div
                    className={`w-10 h-0.5 rounded-full ${
                      step > num ? 'bg-blue-600' : 'bg-slate-200'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Step 1: Academic Level */}
        {step === 1 && (
          <div className="mt-7">
            <h2 className="text-xl font-bold text-slate-900 text-center">
              Select your Academic Level
            </h2>
            <p className="text-sm text-slate-600 text-center mt-1">
              SchedMate adapts your setup rules based on your academic level.
            </p>

            <div className="mt-6 grid gap-3">
              {[
                {
                  id: 'college' as AcademicLevel,
                  title: 'College',
                  desc: 'COR-based schedule setup, department tracking, and hybrid rotation.',
                  icon: GraduationCap,
                },
                {
                  id: 'shs' as AcademicLevel,
                  title: 'Senior High School (SHS)',
                  desc: 'Manual subject & schedule setup with strand/track support (no COR required).',
                  icon: School,
                },
                {
                  id: 'jhs' as AcademicLevel,
                  title: 'Junior High School (JHS)',
                  desc: 'Manual subject & class timetable configuration (no COR required).',
                  icon: BookOpen,
                },
              ].map((item) => {
                const Icon = item.icon;
                const selected = academicLevel === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAcademicLevel(item.id)}
                    className={`w-full text-left rounded-xl border p-4 flex items-start gap-3.5 transition cursor-pointer ${
                      selected
                        ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div
                      className={`p-2 rounded-lg ${
                        selected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="font-semibold text-slate-900 text-sm">{item.title}</div>
                      <div className="text-xs text-slate-600 mt-0.5">{item.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              className="mt-6 w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition cursor-pointer"
            >
              Continue
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Step 2: Department (College) OR High School Configuration */}
        {step === 2 && (
          <div className="mt-7">
            {academicLevel === 'college' ? (
              <>
                <h2 className="text-xl font-bold text-slate-900 text-center">
                  Choose your Department
                </h2>
                <p className="text-sm text-slate-600 text-center mt-1">
                  Select the program that best matches your studies.
                </p>

                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {DEPARTMENTS.map((dept) => {
                    const Icon = dept.icon;
                    const selected = department === dept.id;
                    return (
                      <button
                        key={dept.id}
                        type="button"
                        onClick={() => setDepartment(dept.id)}
                        className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                          selected
                            ? 'border-blue-600 ring-1 ring-blue-600 bg-blue-50/40'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className={`inline-flex p-2 rounded-lg border ${dept.accent}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="mt-3 font-semibold text-slate-900 text-sm">
                          {dept.title}
                        </div>
                        <div className="text-xs text-slate-500">{dept.subtitle}</div>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setDepartment('Other')}
                  className={`mt-3 w-full rounded-xl border px-4 py-3 flex items-center justify-center gap-2 text-sm font-medium transition cursor-pointer ${
                    department === 'Other'
                      ? 'border-blue-600 bg-blue-50/50 text-blue-700 ring-1 ring-blue-600'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <MoreHorizontal className="w-4 h-4" />
                  Other / Not Listed
                </button>

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Year Level (optional)
                    </label>
                    <input
                      type="text"
                      value={yearLevel}
                      onChange={(e) => setYearLevel(e.target.value)}
                      placeholder="e.g., 3rd Year"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Student No. (optional)
                    </label>
                    <input
                      type="text"
                      value={studentNumber}
                      onChange={(e) => setStudentNumber(e.target.value)}
                      placeholder="e.g., 2024-00123"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <h2 className="text-xl font-bold text-slate-900 text-center">
                  High School Configuration
                </h2>
                <p className="text-sm text-slate-600 text-center mt-1">
                  No COR upload needed. You can configure your subjects manually later.
                </p>

                <div className="mt-5 space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Grade Level
                    </label>
                    <select
                      value={yearLevel}
                      onChange={(e) => setYearLevel(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="">Select grade level</option>
                      {academicLevel === 'jhs' ? (
                        <>
                          <option value="Grade 7">Grade 7</option>
                          <option value="Grade 8">Grade 8</option>
                          <option value="Grade 9">Grade 9</option>
                          <option value="Grade 10">Grade 10</option>
                        </>
                      ) : (
                        <>
                          <option value="Grade 11">Grade 11</option>
                          <option value="Grade 12">Grade 12</option>
                        </>
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {academicLevel === 'shs' ? 'Strand / Track (optional)' : 'Section (optional)'}
                    </label>
                    <input
                      type="text"
                      value={highSchoolTrack}
                      onChange={(e) => setHighSchoolTrack(e.target.value)}
                      placeholder={
                        academicLevel === 'shs'
                          ? 'e.g., STEM, ABM, HUMSS, GAS, TVL'
                          : 'e.g., Rizal / Section A'
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="mt-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                School Name (optional)
              </label>
              <input
                type="text"
                value={school}
                onChange={(e) => setSchool(e.target.value)}
                placeholder="Enter your school name"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="flex-2 flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Profile & Preferences */}
        {step === 3 && (
          <div className="mt-7">
            <h2 className="text-xl font-bold text-slate-900 text-center">
              Profile &amp; Preferences
            </h2>
            <p className="text-sm text-slate-600 text-center mt-1">
              Personalize your SchedMate experience. You can change these anytime.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Display Name *
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Profile Avatar (Google Pic by default, or choose a cute animal SVG)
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
                        size={36}
                      />
                      <div className="mt-1 truncate w-full">{item.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Theme Mode
                  </label>
                  <select
                    value={themeMode}
                    onChange={(e) => setThemeMode(e.target.value as ThemeMode)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="minimalist">Minimalist (Default)</option>
                    <option value="dynamic">Dynamic (Optional)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Language
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as AppLanguage)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="en">English</option>
                    <option value="tl-en">Filipino / Taglish</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleFinish()}
                className="flex-2 flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Complete Setup'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
