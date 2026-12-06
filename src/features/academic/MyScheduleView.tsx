import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  X,
} from 'lucide-react';
import type { DayCode } from '../../types/cor';
import {
  exportOneWeekScheduleToExcel,
  exportOneWeekScheduleToPdf,
  parseTimeToMinutes,
} from '../../lib/schedule/scheduleExporter';
import { getRotationSummary } from '../../lib/schedule/scheduleEngine';
import type { GeneratedOccurrence, ScheduleRule } from '../../types/schedule';
import { useAuth } from '../auth/AuthContext';
import type { ActiveAcademicState } from './academicDataService';

const WEEKDAYS: { short: DayCode; full: string }[] = [
  { short: 'Mon', full: 'Monday' },
  { short: 'Tue', full: 'Tuesday' },
  { short: 'Wed', full: 'Wednesday' },
  { short: 'Thu', full: 'Thursday' },
  { short: 'Fri', full: 'Friday' },
  { short: 'Sat', full: 'Saturday' },
  { short: 'Sun', full: 'Sunday' },
];

const START_HOUR = 7;
const END_HOUR = 21;
const HOUR_HEIGHT_PX = 52;

function getMondayOfWeek(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
}

function formatHourLabel(hour24: number): string {
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const ampm = hour24 >= 12 ? 'PM' : 'AM';
  return `${h12}:00 ${ampm}`;
}

export function MyScheduleView({ academic }: { academic: ActiveAcademicState }) {
  const { profile } = useAuth();
  const { activeTerm, rules, occurrences } = academic;
  const [weekStart, setWeekStart] = useState<Date>(() => getMondayOfWeek(new Date()));
  const [selectedOcc, setSelectedOcc] = useState<GeneratedOccurrence | null>(null);
  const [exportingExcel, setExportingExcel] = useState(false);

  const weekDates = useMemo(() => {
    return WEEKDAYS.map((day, idx) => {
      const dt = new Date(weekStart.getTime());
      dt.setUTCDate(dt.getUTCDate() + idx);
      return {
        ...day,
        iso: dt.toISOString().slice(0, 10),
      };
    });
  }, [weekStart]);

  const weekLabel = `${weekDates[0].iso} to ${weekDates[6].iso}`;
  const rotation = activeTerm ? getRotationSummary(weekDates[0].iso, activeTerm) : null;

  // Check if any real occurrences fall in this viewed week; if classes haven't started yet,
  // render the 1-week colorful template from rules so the grid is never blank.
  const weekHasOccurrences = useMemo(
    () =>
      weekDates.some((d) => occurrences.some((o) => o.occurrence_date === d.iso)),
    [occurrences, weekDates]
  );

  function shiftWeek(days: number) {
    setWeekStart((prev) => {
      const next = new Date(prev.getTime());
      next.setUTCDate(next.getUTCDate() + days);
      return next;
    });
  }

  async function handleExcelExport() {
    if (!activeTerm) return;
    setExportingExcel(true);
    try {
      await exportOneWeekScheduleToExcel(rules, activeTerm.name);
    } finally {
      setExportingExcel(false);
    }
  }

  const hours = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);
  const selectedRule: ScheduleRule | undefined = selectedOcc
    ? rules.find((r) => r.id === selectedOcc.rule_id)
    : undefined;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start">
        <section
          className={`${
            selectedOcc ? 'xl:col-span-3' : 'xl:col-span-4'
          } bg-white/95 backdrop-blur-xs border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4`}
        >
          {/* Header & Exports */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900">Academic Schedule</h1>
                {activeTerm && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3 h-3" />
                    Active
                  </span>
                )}
                {activeTerm && !weekHasOccurrences && rules.length > 0 && (
                  <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                    1-Week Preview (Starts {activeTerm.first_class_date})
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {weekLabel}
                {rotation ? ` • ${rotation.currentModality} (${rotation.rotationLabel})` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => shiftWeek(-7)}
                  className="p-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
                  aria-label="Previous week"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setWeekStart(getMondayOfWeek(new Date()))}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  This Week
                </button>
                <button
                  type="button"
                  onClick={() => shiftWeek(7)}
                  className="p-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
                  aria-label="Next week"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {activeTerm && rules.length > 0 && (
                <>
                  <button
                    type="button"
                    disabled={exportingExcel}
                    onClick={() => void handleExcelExport()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    {exportingExcel ? 'Exporting...' : 'Excel (.xlsx)'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      exportOneWeekScheduleToPdf(rules, activeTerm.name, profile?.full_name)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export PDF
                  </button>
                </>
              )}
            </div>
          </div>

          {!activeTerm ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
              No active schedule yet. Activate an academic period in <strong>Period Setup</strong>.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[780px] border border-slate-200 rounded-xl overflow-hidden">
                <div className="grid grid-cols-[72px_repeat(7,1fr)] bg-slate-50 border-b border-slate-200 text-center">
                  <div className="py-2.5 text-[11px] font-bold text-slate-500 border-r border-slate-200">
                    Time
                  </div>
                  {weekDates.map((d) => (
                    <div
                      key={d.iso}
                      className="py-2 px-1 border-r last:border-r-0 border-slate-200"
                    >
                      <div className="text-xs font-bold text-slate-800">{d.full}</div>
                      <div className="text-[10px] text-slate-500">{d.iso.slice(5)}</div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-[72px_repeat(7,1fr)] relative bg-white">
                  <div className="border-r border-slate-200">
                    {hours.map((h) => (
                      <div
                        key={h}
                        style={{ height: `${HOUR_HEIGHT_PX}px` }}
                        className="border-b last:border-b-0 border-slate-100 px-2 flex items-start pt-1 text-[10px] font-medium text-slate-400"
                      >
                        {formatHourLabel(h)}
                      </div>
                    ))}
                  </div>

                  {weekDates.map((d) => {
                    const dayClasses: GeneratedOccurrence[] = weekHasOccurrences
                      ? occurrences.filter((o) => o.occurrence_date === d.iso)
                      : rules
                          .filter((r) => r.class_days.includes(d.short))
                          .map((r) => ({
                            term_id: activeTerm.id,
                            rule_id: r.id,
                            occurrence_date: d.iso,
                            subject_code: r.subject_code,
                            subject_description: r.subject_description,
                            start_time: r.start_time,
                            end_time: r.end_time,
                            room: r.room,
                            modality: r.explicit_modality || rotation?.currentModality || 'F2F',
                            is_cancelled: false,
                            is_override: false,
                            note: '',
                          }));

                    return (
                      <div
                        key={d.iso}
                        className="relative border-r last:border-r-0 border-slate-200"
                        style={{ height: `${hours.length * HOUR_HEIGHT_PX}px` }}
                      >
                        {hours.map((h) => (
                          <div
                            key={h}
                            style={{ height: `${HOUR_HEIGHT_PX}px` }}
                            className="border-b last:border-b-0 border-slate-100"
                          />
                        ))}

                        {dayClasses.map((occ) => {
                          const startMin = parseTimeToMinutes(occ.start_time) ?? START_HOUR * 60;
                          const endMin = parseTimeToMinutes(occ.end_time) ?? startMin + 60;
                          const topPx = Math.max(
                            0,
                            ((startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT_PX
                          );
                          const heightPx = Math.max(
                            40,
                            ((Math.max(30, endMin - startMin)) / 60) * HOUR_HEIGHT_PX
                          );
                          const rule = rules.find((r) => r.id === occ.rule_id);
                          const color = rule?.color_hex ?? '#2563EB';

                          return (
                            <button
                              key={`${occ.rule_id}-${occ.start_time}`}
                              type="button"
                              onClick={() => setSelectedOcc(occ)}
                              style={{
                                top: `${topPx + 2}px`,
                                height: `${heightPx - 4}px`,
                                backgroundColor: `${color}1A`,
                                borderColor: `${color}55`,
                                borderLeftColor: color,
                              }}
                              className={`absolute left-1 right-1 rounded-lg border border-l-4 px-2 py-1 text-left overflow-hidden shadow-2xs hover:brightness-95 transition cursor-pointer ${
                                occ.is_cancelled ? 'opacity-50 line-through' : ''
                              }`}
                            >
                              <div className="text-[11px] font-bold text-slate-900 truncate">
                                {occ.subject_code}
                              </div>
                              <div className="text-[10px] text-slate-700 truncate">
                                {occ.start_time} – {occ.end_time}
                              </div>
                              <div className="text-[9px] font-semibold text-slate-600 truncate">
                                {occ.is_cancelled ? 'Cancelled' : occ.modality}
                                {occ.room ? ` • ${occ.room}` : ''}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {rules.length > 0 && (
            <div className="flex flex-wrap gap-3 pt-1">
              {rules.map((r) => (
                <span key={r.id} className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: r.color_hex }}
                  />
                  {r.subject_code}
                </span>
              ))}
            </div>
          )}
        </section>

        {selectedOcc && (
          <aside className="bg-white/95 backdrop-blur-xs border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Subject Details</h2>
              <button
                type="button"
                onClick={() => setSelectedOcc(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close subject details"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="text-sm font-bold text-slate-900">
                {selectedOcc.subject_description || selectedOcc.subject_code}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">{selectedOcc.subject_code}</div>
            </div>

            <dl className="space-y-2.5 text-xs">
              <div>
                <dt className="text-slate-500">Class Days</dt>
                <dd className="font-semibold text-slate-900">
                  {selectedRule?.class_days.join(', ') || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Class Time</dt>
                <dd className="font-semibold text-slate-900">
                  {selectedOcc.start_time} – {selectedOcc.end_time}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Room</dt>
                <dd className="font-semibold text-slate-900">{selectedOcc.room || 'Not set'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Modality</dt>
                <dd className="font-semibold text-blue-700">
                  {selectedOcc.is_cancelled ? 'Cancelled' : selectedOcc.modality}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Instructor</dt>
                <dd className="font-semibold text-slate-900">
                  {selectedRule?.instructor || 'Not set'}
                </dd>
              </div>
            </dl>
          </aside>
        )}
      </div>
    </div>
  );
}
