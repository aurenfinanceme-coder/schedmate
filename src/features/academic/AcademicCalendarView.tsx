import { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Laptop,
  School,
  Trash2,
} from 'lucide-react';
import { expandTaskDatesInRange, isTaskOverdue } from '../../lib/tasks/taskHelpers';
import type { AcademicTask, SyncStatus } from '../../types/task';
import { useAuth } from '../auth/AuthContext';
import { deleteTaskOfflineFirst } from '../tasks/taskService';
import { deleteClassOccurrence, type ActiveAcademicState } from './academicDataService';

function formatIso(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function AcademicCalendarView({
  academic,
  tasks = [],
  onRefreshAcademic,
  onTasksChange,
}: {
  academic: ActiveAcademicState;
  tasks?: AcademicTask[];
  onRefreshAcademic?: () => Promise<void>;
  onTasksChange?: (tasks: AcademicTask[], syncStatus: SyncStatus) => void;
}) {
  const { user } = useAuth();
  const { occurrences, rules } = academic;
  const now = new Date();
  const [cursorYear, setCursorYear] = useState(now.getFullYear());
  const [cursorMonth, setCursorMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(
    formatIso(now.getFullYear(), now.getMonth(), now.getDate())
  );

  // Upper section: 7-day weekly timetable around selectedDate
  const weekDates = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dayOfWeek = dt.getUTCDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    dt.setUTCDate(dt.getUTCDate() + mondayOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const cell = new Date(dt.getTime());
      cell.setUTCDate(cell.getUTCDate() + i);
      return cell.toISOString().slice(0, 10);
    });
  }, [selectedDate]);

  // Lower section: monthly calendar cells
  const monthDays = useMemo(() => {
    const firstDay = new Date(Date.UTC(cursorYear, cursorMonth, 1));
    const startPad = firstDay.getUTCDay();
    const daysInMonth = new Date(Date.UTC(cursorYear, cursorMonth + 1, 0)).getUTCDate();

    const cells: { iso: string | null; dayNum: number | null }[] = [];
    for (let i = 0; i < startPad; i++) cells.push({ iso: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ iso: formatIso(cursorYear, cursorMonth, d), dayNum: d });
    }
    return cells;
  }, [cursorMonth, cursorYear]);

  // Shared underlying event source: group occurrences + tasks by date
  const eventsByDate = useMemo(() => {
    const map = new Map<string, typeof occurrences>();
    for (const occ of occurrences) {
      const list = map.get(occ.occurrence_date) ?? [];
      list.push(occ);
      map.set(occ.occurrence_date, list);
    }
    return map;
  }, [occurrences]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, AcademicTask[]>();
    const rangeStart = formatIso(cursorYear, cursorMonth, 1);
    const lastDayNum = new Date(Date.UTC(cursorYear, cursorMonth + 1, 0)).getUTCDate();
    const rangeEnd = formatIso(cursorYear, cursorMonth, lastDayNum);
    const weekStart = weekDates[0] < rangeStart ? weekDates[0] : rangeStart;
    const weekEnd = weekDates[6] > rangeEnd ? weekDates[6] : rangeEnd;

    for (const task of tasks) {
      const dates = expandTaskDatesInRange(task, weekStart, weekEnd);
      for (const dt of dates) {
        const list = map.get(dt) ?? [];
        list.push(task);
        map.set(dt, list);
      }
    }
    return map;
  }, [cursorMonth, cursorYear, tasks, weekDates]);

  const selectedDayEvents = eventsByDate.get(selectedDate) ?? [];
  const selectedDayTasks = tasksByDate.get(selectedDate) ?? [];

  function shiftMonth(delta: number) {
    const next = new Date(Date.UTC(cursorYear, cursorMonth + delta, 1));
    setCursorYear(next.getUTCFullYear());
    setCursorMonth(next.getUTCMonth());
  }

  const monthLabel = new Date(Date.UTC(cursorYear, cursorMonth, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  return (
    <div className="space-y-6">
      {/* Upper Section: Weekly Class Timetable */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Academic Calendar</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Upper: Weekly class timetable • Lower: Monthly calendar (synchronized from one shared
            event source)
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
          {weekDates.map((iso) => {
            const list = eventsByDate.get(iso) ?? [];
            const dayTasks = tasksByDate.get(iso) ?? [];
            const isSelected = iso === selectedDate;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedDate(iso)}
                className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                    : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100/70'
                }`}
              >
                <div className="text-[11px] font-bold text-slate-800">{iso.slice(5)}</div>
                <div className="mt-1.5 space-y-1">
                  {list.slice(0, 2).map((ev) => (
                    <div
                      key={`${ev.rule_id}-${ev.start_time}`}
                      className="rounded px-1.5 py-0.5 text-[10px] font-semibold bg-white border border-slate-200 truncate"
                    >
                      {ev.subject_code}
                    </div>
                  ))}
                  {dayTasks.slice(0, 2).map((t) => (
                    <div
                      key={t.id}
                      className="rounded px-1.5 py-0.5 text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 truncate"
                    >
                      • {t.title}
                    </div>
                  ))}
                  {list.length + dayTasks.length > 4 && (
                    <div className="text-[10px] text-blue-600 font-semibold">
                      +{list.length + dayTasks.length - 4} more
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Lower Section: Monthly Calendar + Selected Date Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-blue-600" />
              {monthLabel}
            </h2>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {monthDays.map((cell, idx) => {
              if (!cell.iso) {
                return <div key={`pad-${idx}`} className="h-14 rounded-lg bg-slate-50/40" />;
              }
              const dayEvents = eventsByDate.get(cell.iso) ?? [];
              const dayTasks = tasksByDate.get(cell.iso) ?? [];
              const isSelected = cell.iso === selectedDate;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso!)}
                  className={`h-14 rounded-xl border p-1.5 flex flex-col justify-between text-left transition cursor-pointer ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-xs font-semibold text-slate-800">{cell.dayNum}</span>
                  {(dayEvents.length > 0 || dayTasks.length > 0) && (
                    <div className="flex items-center gap-1.5">
                      {dayEvents.length > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-blue-700">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                          {dayEvents.length}
                        </span>
                      )}
                      {dayTasks.length > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-amber-700">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                          {dayTasks.length}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Date Activity List */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Activities on {selectedDate}</h3>
          {selectedDayEvents.length === 0 && selectedDayTasks.length === 0 ? (
            <p className="text-xs text-slate-500">No classes or events scheduled on this date.</p>
          ) : (
            <div className="space-y-2.5">
              {selectedDayTasks.map((t) => {
                const overdue = isTaskOverdue(t);
                return (
                  <div
                    key={t.id}
                    className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 inline-flex items-center gap-1.5">
                        <CheckSquare className="w-3.5 h-3.5 text-amber-700" />
                        {t.title}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-semibold text-amber-800">
                          {t.status === 'done' ? 'Done' : overdue ? 'Overdue' : 'Task'}
                        </span>
                        {user && onTasksChange && (
                          <button
                            type="button"
                            onClick={() =>
                              void deleteTaskOfflineFirst(user.id, t.id).then((res) =>
                                onTasksChange(res.tasks, res.syncStatus)
                              )
                            }
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                            title="Delete task from calendar"
                            aria-label={`Delete task ${t.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="text-slate-600">
                      {t.subject_code ? `${t.subject_code} • ` : ''}
                      {t.deadline_time ? `Due ${t.deadline_time}` : 'All day'}
                    </div>
                  </div>
                );
              })}
              {selectedDayEvents.map((ev) => {
                const rule = rules.find((r) => r.id === ev.rule_id);
                return (
                  <div
                    key={`${ev.rule_id}-${ev.start_time}`}
                    className="rounded-xl border border-slate-200 p-3 text-xs space-y-1"
                    style={{ borderLeftWidth: '4px', borderLeftColor: rule?.color_hex ?? '#2563EB' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{ev.subject_code}</span>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                          {ev.modality === 'Online' ? (
                            <Laptop className="w-3 h-3 text-blue-600" />
                          ) : (
                            <School className="w-3 h-3 text-emerald-600" />
                          )}
                          {ev.is_cancelled ? 'Cancelled' : ev.modality}
                        </span>
                        {user && onRefreshAcademic && (
                          <button
                            type="button"
                            onClick={() =>
                              void deleteClassOccurrence(
                                user.id,
                                ev.term_id,
                                ev.rule_id,
                                ev.occurrence_date,
                                ev.start_time
                              ).then(onRefreshAcademic)
                            }
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                            title="Remove this class session from date"
                            aria-label={`Remove ${ev.subject_code} on ${ev.occurrence_date}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="text-slate-600">
                      {ev.start_time} – {ev.end_time}
                    </div>
                    {ev.room && <div className="text-slate-500">Room: {ev.room}</div>}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
