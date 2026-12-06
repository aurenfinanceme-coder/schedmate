import { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  BookOpen,
  Calendar,
  CalendarClock,
  CheckSquare,
  FileCheck2,
  FileText,
  GraduationCap,
  Home,
  LayoutGrid,
  LogOut,
  Menu,
  Search,
  Settings,
  User,
  X,
} from 'lucide-react';
import { AnimalAvatarIcon } from './components/AnimalAvatarIcon';
import { DynamicCharacterPortrait } from './components/DynamicCharacterPortrait';
import { PolarBearMascot } from './components/PolarBearMascot';
import { AcademicArchiveView } from './features/academic/AcademicArchiveView';
import { AcademicCalendarView } from './features/academic/AcademicCalendarView';
import { AcademicPreviewView } from './features/academic/AcademicPreviewView';
import {
  fetchActiveAcademicState,
  type ActiveAcademicState,
} from './features/academic/academicDataService';
import { MyScheduleView } from './features/academic/MyScheduleView';
import { MySubjectsView } from './features/academic/MySubjectsView';
import { SubjectDetailView } from './features/academic/SubjectDetailView';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { LoginScreen } from './features/auth/LoginScreen';
import { ClassroomView } from './features/classroom/ClassroomView';
import { CorWorkspace } from './features/cor/CorWorkspace';
import { DocumentToolsWorkspace } from './features/documents/DocumentToolsWorkspace';
import { OnboardingFlow } from './features/onboarding/OnboardingFlow';
import { ProfileView } from './features/profile/ProfileView';
import { PeriodSetupWorkspace } from './features/schedule/PeriodSetupWorkspace';
import { SettingsView } from './features/settings/SettingsView';
import { listSubjectResources } from './features/study/resourceService';
import { StudyAssistantView } from './features/study/StudyAssistantView';
import { syncAndLoadTasks } from './features/tasks/taskService';
import { TasksView } from './features/tasks/TasksView';
import { UI_LABELS } from './lib/i18n/translations';
import {
  DYNAMIC_CHARACTERS,
  loadAccessibilityPrefs,
  saveAccessibilityPrefs,
  type AccessibilityPreferences,
} from './lib/theme/themeConfig';
import type { ThemeMode } from './types/profile';
import type { ScheduleRule } from './types/schedule';
import type { SubjectResource } from './types/study';
import type { AcademicTask, SyncStatus } from './types/task';

type ActiveSection =
  | 'preview'
  | 'subjects'
  | 'schedule'
  | 'calendar'
  | 'tasks'
  | 'archive'
  | 'study'
  | 'documents'
  | 'classroom'
  | 'cor'
  | 'period'
  | 'profile'
  | 'settings';

function AuthenticatedShell() {
  const { user, profile, signOut } = useAuth();
  const [section, setSection] = useState<ActiveSection>('preview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [academic, setAcademic] = useState<ActiveAcademicState>({
    activeTerm: null,
    rules: [],
    occurrences: [],
    fromCache: false,
  });
  const [tasks, setTasks] = useState<AcademicTask[]>([]);
  const [taskSyncStatus, setTaskSyncStatus] = useState<SyncStatus>('Synced');
  const [resources, setResources] = useState<SubjectResource[]>([]);
  const [selectedSubjectRule, setSelectedSubjectRule] = useState<ScheduleRule | null>(null);
  const [studySubjectFilter, setStudySubjectFilter] = useState('');
  const [a11y, setA11y] = useState<AccessibilityPreferences>(() => loadAccessibilityPrefs());
  const [previewAccent, setPreviewAccent] = useState<string>(
    profile?.accent_color || '#2563EB'
  );
  const [previewThemeMode, setPreviewThemeMode] = useState<ThemeMode>(
    profile?.theme_mode || 'minimalist'
  );
  const [previewCharId, setPreviewCharId] = useState<string | null>(
    profile?.dynamic_character_id ?? null
  );

  useEffect(() => {
    if (profile?.accent_color) setPreviewAccent(profile.accent_color);
    if (profile?.theme_mode) setPreviewThemeMode(profile.theme_mode);
    if (profile?.dynamic_character_id !== undefined) {
      setPreviewCharId(profile.dynamic_character_id);
    }
  }, [profile?.accent_color, profile?.dynamic_character_id, profile?.theme_mode]);

  useEffect(() => {
    document.documentElement.style.setProperty('--schedmate-accent', previewAccent);
  }, [previewAccent]);

  const labels = UI_LABELS[profile?.language ?? 'en'];
  const navItems: { id: ActiveSection; label: string; icon: typeof Home }[] = [
    { id: 'preview', label: labels.navPreview, icon: Home },
    { id: 'subjects', label: labels.navSubjects, icon: BookOpen },
    { id: 'schedule', label: labels.navSchedule, icon: LayoutGrid },
    { id: 'calendar', label: labels.navCalendar, icon: Calendar },
    { id: 'tasks', label: labels.navTasks, icon: CheckSquare },
    { id: 'archive', label: labels.navArchive, icon: Archive },
    { id: 'study', label: labels.navStudy, icon: Search },
    { id: 'documents', label: 'Reviewer & Docs', icon: FileCheck2 },
    { id: 'classroom', label: 'Google Classroom', icon: GraduationCap },
    { id: 'cor', label: labels.navCor, icon: FileText },
    { id: 'period', label: labels.navPeriod, icon: CalendarClock },
    { id: 'profile', label: labels.navProfile, icon: User },
    { id: 'settings', label: labels.navSettings, icon: Settings },
  ];

  const activeDynamicChar =
    previewThemeMode === 'dynamic'
      ? DYNAMIC_CHARACTERS.find((c) => c.id === previewCharId) ?? DYNAMIC_CHARACTERS[0]
      : null;

  const dynamicAura = activeDynamicChar?.auraColor ?? null;
  const googlePhotoUrl =
    (user?.user_metadata?.avatar_url as string | undefined) ??
    (user?.user_metadata?.picture as string | undefined) ??
    null;

  const refreshAcademic = useCallback(async () => {
    if (!user) return;
    const [state, taskRes, resResult] = await Promise.all([
      fetchActiveAcademicState(user.id),
      syncAndLoadTasks(user.id),
      listSubjectResources(user.id),
    ]);
    setAcademic(state);
    setTasks(taskRes.tasks);
    setTaskSyncStatus(taskRes.syncStatus);
    setResources(resResult.resources);
  }, [user]);

  useEffect(() => {
    void refreshAcademic();
  }, [refreshAcademic, section]);

  useEffect(() => {
    function handleOnline() {
      void refreshAcademic();
    }
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [refreshAcademic]);

  function navigateTo(next: ActiveSection) {
    setSelectedSubjectRule(null);
    setSection(next);
    setMobileMenuOpen(false);
  }

  return (
    <div
      style={
        dynamicAura
          ? {
              background: `linear-gradient(135deg, ${dynamicAura}16 0%, #F8FAFC 45%, ${dynamicAura}1C 100%)`,
            }
          : undefined
      }
      className={`min-h-screen bg-slate-50 flex flex-col md:flex-row ${
        a11y.largeText ? 'text-[106%]' : ''
      } ${a11y.highContrast ? 'contrast-125' : ''} ${
        a11y.reducedMotion ? 'motion-reduce' : ''
      }`}
    >
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200 px-4 py-6 justify-between overflow-y-auto">
        <div>
          <div className="flex items-center gap-3 px-2 mb-6">
            <PolarBearMascot size={40} />
            <div>
              <div className="font-bold text-slate-900 leading-tight">SchedMate</div>
              <div className="text-[11px] text-slate-500">Academic Companion</div>
            </div>
          </div>

          <nav className="space-y-1" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  style={
                    active
                      ? {
                          color: previewAccent,
                          backgroundColor: `${previewAccent}14`,
                          borderColor: `${previewAccent}44`,
                        }
                      : undefined
                  }
                  className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer border ${
                    active
                      ? 'border-transparent'
                      : 'border-transparent text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {activeDynamicChar && (
            <div className="mt-5">
              <DynamicCharacterPortrait character={activeDynamicChar} sidebarShowcase />
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 space-y-2 mt-4">
          <div className="px-2 flex items-center gap-2.5">
            <AnimalAvatarIcon
              avatarId={profile?.animal_avatar ?? 'google'}
              googlePhotoUrl={
                (user?.user_metadata?.avatar_url as string | undefined) ??
                (user?.user_metadata?.picture as string | undefined) ??
                null
              }
              size={30}
            />
            <span className="text-[11px] font-medium text-slate-700 truncate">
              {profile?.full_name || user?.email}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-700 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            {labels.signOut}
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden bg-white border-b border-slate-200 sticky top-0 z-20 px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <PolarBearMascot size={32} />
          <span className="font-bold text-slate-900 text-sm">SchedMate</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="p-2 rounded-lg border border-slate-200 text-slate-700 cursor-pointer"
          aria-label="Toggle navigation menu"
        >
          {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-slate-200 px-4 py-3 space-y-1 z-20">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold cursor-pointer ${
                  active ? 'bg-blue-50 text-blue-700' : 'text-slate-600'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold text-red-700 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{labels.signOut}</span>
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 md:pl-64">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
          {/* Student Identity Header Bar */}
          <div
            className="rounded-2xl border bg-white/95 backdrop-blur-xs px-4 py-3 shadow-2xs flex flex-wrap items-center justify-between gap-3"
            style={
              dynamicAura
                ? { borderColor: `${dynamicAura}40` }
                : { borderColor: '#E2E8F0' }
            }
          >
            <div className="flex items-center gap-3">
              <AnimalAvatarIcon
                avatarId={profile?.animal_avatar ?? 'google'}
                googlePhotoUrl={googlePhotoUrl}
                size={40}
              />
              <div>
                <div className="text-xs font-bold text-slate-900">
                  {profile?.full_name || user?.email}
                </div>
                <div className="text-[11px] text-slate-500">
                  {profile?.student_number ? `Student No.: ${profile.student_number}` : user?.email}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
              {profile?.school && (
                <div>
                  <div className="font-bold text-slate-800">{profile.school}</div>
                  <div>
                    {profile.department || profile.high_school_track || profile.academic_level}
                    {profile.year_level ? ` • ${profile.year_level}` : ''}
                  </div>
                </div>
              )}
              {academic.activeTerm && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-1.5">
                  <div className="font-bold text-slate-800">{academic.activeTerm.name}</div>
                  <div className="text-[10px] text-slate-500">
                    {academic.activeTerm.first_class_date} → {academic.activeTerm.expected_end_date}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() =>
                  setPreviewThemeMode((m) => (m === 'dynamic' ? 'minimalist' : 'dynamic'))
                }
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                title="Quick switch Minimalist / Dynamic theme"
              >
                {previewThemeMode === 'dynamic' ? '✨ Dynamic' : '◻️ Minimalist'}
              </button>
            </div>
          </div>
          {section === 'preview' && (
            <AcademicPreviewView academic={academic} tasks={tasks} onNavigate={navigateTo} />
          )}
          {section === 'subjects' && selectedSubjectRule ? (
            <SubjectDetailView
              rule={selectedSubjectRule}
              occurrences={academic.occurrences}
              tasks={tasks}
              resources={resources}
              onBack={() => setSelectedSubjectRule(null)}
              onResourcesChange={refreshAcademic}
              onTasksChange={(nextTasks, nextStatus) => {
                setTasks(nextTasks);
                setTaskSyncStatus(nextStatus);
              }}
              onOpenStudyAssistant={(code) => {
                setStudySubjectFilter(code);
                setSelectedSubjectRule(null);
                setSection('study');
              }}
            />
          ) : section === 'subjects' ? (
            <MySubjectsView
              academic={academic}
              onRefresh={refreshAcademic}
              onOpenSubject={(rule) => setSelectedSubjectRule(rule)}
            />
          ) : null}
          {section === 'schedule' && <MyScheduleView academic={academic} />}
          {section === 'calendar' && (
            <AcademicCalendarView
              academic={academic}
              tasks={tasks}
              onRefreshAcademic={refreshAcademic}
              onTasksChange={(nextTasks, nextStatus) => {
                setTasks(nextTasks);
                setTaskSyncStatus(nextStatus);
              }}
            />
          )}
          {section === 'tasks' && (
            <TasksView
              tasks={tasks}
              syncStatus={taskSyncStatus}
              rules={academic.rules}
              activeTermId={academic.activeTerm?.id ?? null}
              onTasksChange={(nextTasks, nextStatus) => {
                setTasks(nextTasks);
                setTaskSyncStatus(nextStatus);
              }}
              onRetrySync={refreshAcademic}
            />
          )}
          {section === 'archive' && <AcademicArchiveView tasks={tasks} />}
          {section === 'study' && (
            <StudyAssistantView
              resources={resources}
              rules={academic.rules}
              initialSubjectCode={studySubjectFilter}
            />
          )}
          {section === 'documents' && (
            <DocumentToolsWorkspace
              rules={academic.rules}
              resources={resources}
              onResourcesChange={refreshAcademic}
            />
          )}
          {section === 'classroom' && (
            <ClassroomView
              existingTasks={tasks}
              onTasksChange={(nextTasks, nextStatus) => {
                setTasks(nextTasks);
                setTaskSyncStatus(nextStatus);
              }}
            />
          )}
          {section === 'cor' && <CorWorkspace />}
          {section === 'period' && <PeriodSetupWorkspace />}
          {section === 'profile' && <ProfileView embedded />}
          {section === 'settings' && (
            <SettingsView
              a11y={a11y}
              onA11yChange={(next) => {
                setA11y(next);
                saveAccessibilityPrefs(next);
              }}
              onLivePreviewAccent={setPreviewAccent}
              onLivePreviewTheme={(mode, charId) => {
                setPreviewThemeMode(mode);
                setPreviewCharId(charId);
              }}
              activeTerm={academic.activeTerm}
              tasks={tasks}
              onRefreshAll={refreshAcademic}
            />
          )}
        </div>
      </main>
    </div>
  );
}

function AppShell() {
  const { session, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <PolarBearMascot size={60} />
        <p className="text-sm font-medium text-slate-600">Loading SchedMate...</p>
      </div>
    );
  }

  if (!session) {
    return <LoginScreen />;
  }

  if (!profile || !profile.onboarding_completed) {
    return <OnboardingFlow />;
  }

  return <AuthenticatedShell />;
}

export function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

export default App;
