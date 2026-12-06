import { ArrowRight, Calendar, CalendarClock, CheckSquare, FileText, Layers, MapPin } from 'lucide-react';
import { getRotationSummary } from '../../lib/schedule/scheduleEngine';
import { isTaskOverdue } from '../../lib/tasks/taskHelpers';
import type { AcademicTask } from '../../types/task';
import { useAuth } from '../auth/AuthContext';
import { WeatherOverview } from '../weather/WeatherOverview';
import type { ActiveAcademicState } from './academicDataService';

interface AcademicPreviewProps {
  academic: ActiveAcademicState;
  tasks: AcademicTask[];
  onNavigate: (tab: 'cor' | 'period' | 'subjects' | 'schedule' | 'calendar' | 'tasks') => void;
}

function localTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function AcademicPreviewView({ academic, tasks, onNavigate }: AcademicPreviewProps) {
  const { profile } = useAuth();
  const today = localTodayIso();
  const { activeTerm, rules, occurrences } = academic;

  const todaysClasses = occurrences.filter(
    (o) => o.occurrence_date === today && !o.is_cancelled
  );
  const upcomingClasses = occurrences
    .filter((o) => o.occurrence_date > today && !o.is_cancelled)
    .slice(0, 5);
  const upcomingDeadlines = tasks.filter((t) => t.status !== 'done').slice(0, 5);

  const rotation = activeTerm ? getRotationSummary(today, activeTerm) : null;

  return (
    <div className="space-y-6">
      {/* Greeting Banner (zero fake stats) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {profile?.language === 'tl-en' ? 'Magandang araw,' : 'Good day,'}{' '}
            {profile?.full_name || 'Scholar'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {activeTerm
              ? `Active Term: ${activeTerm.name} (${activeTerm.first_class_date} → ${activeTerm.expected_end_date})`
              : 'No active academic schedule yet. Configure your COR or Period Setup to get started.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {profile?.academic_level === 'college' && (
            <button
              type="button"
              onClick={() => onNavigate('cor')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              COR Upload
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('period')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            {activeTerm ? 'Manage Period' : 'Set Up Schedule'}
          </button>
        </div>
      </section>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Today's Classes + Upcoming Classes */}
        <div className="lg:col-span-2 space-y-6">
          {/* Today's Classes */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Today&apos;s Classes</h2>
                <p className="text-[11px] text-slate-500">{today}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('schedule')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                My Schedule
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {!activeTerm ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                Activate an academic period in <strong>Period Setup</strong> to see today&apos;s
                classes here.
              </div>
            ) : todaysClasses.length === 0 ? (
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-5 text-center text-xs text-slate-500">
                No scheduled classes today ({today}).
              </div>
            ) : (
              <div className="space-y-2.5">
                {todaysClasses.map((occ) => {
                  const rule = rules.find((r) => r.id === occ.rule_id);
                  return (
                    <div
                      key={`${occ.rule_id}-${occ.start_time}`}
                      className="rounded-xl border border-slate-200 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="w-2.5 h-10 rounded-full shrink-0"
                          style={{ backgroundColor: rule?.color_hex ?? '#2563EB' }}
                        />
                        <div>
                          <div className="text-xs font-bold text-slate-900">
                            {occ.subject_code}
                            {occ.subject_description ? ` — ${occ.subject_description}` : ''}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap gap-2">
                            <span>
                              {occ.start_time} – {occ.end_time}
                            </span>
                            {occ.room && (
                              <span className="inline-flex items-center gap-0.5">
                                <MapPin className="w-3 h-3" />
                                {occ.room}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                          occ.modality === 'Online'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {occ.modality}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Upcoming Classes */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-900">Upcoming Classes</h2>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                Academic Calendar
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {upcomingClasses.length === 0 ? (
              <p className="text-xs text-slate-500">
                {activeTerm
                  ? 'No upcoming class occurrences remaining in this term.'
                  : 'No active schedule yet.'}
              </p>
            ) : (
              <div className="space-y-2">
                {upcomingClasses.map((occ) => (
                  <div
                    key={`${occ.rule_id}-${occ.occurrence_date}-${occ.start_time}`}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">{occ.subject_code}</span>
                      <span className="text-slate-500 ml-2">
                        {occ.occurrence_date} • {occ.start_time}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-700">
                      {occ.modality}
                      {occ.room ? ` • ${occ.room}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Upcoming Deadlines */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-900">Upcoming Deadlines</h2>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                Tasks &amp; Assignments
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {upcomingDeadlines.length === 0 ? (
              <p className="text-xs text-slate-500">No pending tasks or deadlines.</p>
            ) : (
              <div className="space-y-2">
                {upcomingDeadlines.map((t) => {
                  const overdue = isTaskOverdue(t);
                  return (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <CheckSquare className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span className="font-semibold text-slate-900">{t.title}</span>
                        {t.subject_code && (
                          <span className="text-[10px] font-semibold text-slate-500">
                            ({t.subject_code})
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[11px] font-semibold ${
                          overdue ? 'text-rose-600' : 'text-slate-600'
                        }`}
                      >
                        {overdue ? 'Overdue • ' : ''}
                        {t.deadline_date}
                        {t.deadline_time ? ` ${t.deadline_time}` : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Class Modality Status + Weather Overview + Quick Actions */}
        <div className="space-y-6">
          {/* Modality Status */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Class Modality Status</h3>
            {rotation ? (
              <div className="space-y-2 text-xs">
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 flex justify-between items-center">
                  <span className="text-blue-900 font-medium">This Week</span>
                  <span className="font-bold text-blue-700">{rotation.currentModality}</span>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 flex justify-between items-center">
                  <span className="text-emerald-900 font-medium">Next Week</span>
                  <span className="font-bold text-emerald-700">{rotation.nextWeekModality}</span>
                </div>
                <div className="text-[11px] text-slate-500 pt-1">
                  <div>
                    <strong>Rotation:</strong> {rotation.rotationLabel}
                  </div>
                  {rotation.nextTransitionDate && (
                    <div>
                      <strong>Next switch:</strong> {rotation.nextTransitionDate}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Configure an academic period to view your current and next week modality.
              </p>
            )}
          </section>

          {/* Compact Weather Overview */}
          <WeatherOverview />

          {/* Quick Actions */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => onNavigate('subjects')}
                className="rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50 cursor-pointer"
              >
                <Layers className="w-4 h-4 text-blue-600 mb-1" />
                <div className="font-semibold text-slate-800">My Subjects</div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50 cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-blue-600 mb-1" />
                <div className="font-semibold text-slate-800">Calendar</div>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
