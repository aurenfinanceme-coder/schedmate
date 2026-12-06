import { useState } from 'react';
import { BookOpen, Clock, Edit3, MapPin, User } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { updateScheduleRuleDetails, type ActiveAcademicState } from './academicDataService';

interface MySubjectsViewProps {
  academic: ActiveAcademicState;
  onRefresh: () => Promise<void>;
  onOpenSubject?: (rule: import('../../types/schedule').ScheduleRule) => void;
}

export function MySubjectsView({ academic, onRefresh, onOpenSubject }: MySubjectsViewProps) {
  const { user } = useAuth();
  const { activeTerm, rules } = academic;
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [roomInput, setRoomInput] = useState('');
  const [instructorInput, setInstructorInput] = useState('');
  const [saving, setSaving] = useState(false);

  async function saveEdit(ruleId: string) {
    if (!user) return;
    setSaving(true);
    try {
      await updateScheduleRuleDetails(user.id, ruleId, {
        room: roomInput,
        instructor: instructorInput,
      });
      setEditingRuleId(null);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900">My Subjects</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeTerm
                ? `${activeTerm.name} • ${rules.length} registered subjects`
                : 'Activate an academic period to view your registered subjects.'}
            </p>
          </div>
        </div>

        {rules.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
            No subjects found in an active term yet.
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            {rules.map((rule) => {
              const isEditing = editingRuleId === rule.id;
              return (
                <article
                  key={rule.id}
                  className="rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3 h-8 rounded-full shrink-0"
                          style={{ backgroundColor: rule.color_hex }}
                        />
                        <div>
                          <h2 className="text-sm font-bold text-slate-900">{rule.subject_code}</h2>
                          <p className="text-xs text-slate-600">
                            {rule.subject_description || 'No description'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditing) {
                            setEditingRuleId(null);
                          } else {
                            setEditingRuleId(rule.id);
                            setRoomInput(rule.room);
                            setInstructorInput(rule.instructor);
                          }
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                        title="Edit room or instructor"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          {rule.class_days.join(', ')} • {rule.start_time} – {rule.end_time}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span>Room: {rule.room || 'Not specified'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span>Instructor: {rule.instructor || 'Not set'}</span>
                      </div>
                      {rule.explicit_modality && (
                        <div className="flex items-center gap-2">
                          <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                          <span>COR Modality: {rule.explicit_modality}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <div className="pt-3 border-t border-slate-100 space-y-2.5 text-xs">
                      <input
                        type="text"
                        value={roomInput}
                        onChange={(e) => setRoomInput(e.target.value)}
                        placeholder="Room (or TBA)"
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                      />
                      <input
                        type="text"
                        value={instructorInput}
                        onChange={(e) => setInstructorInput(e.target.value)}
                        placeholder="Instructor (optional)"
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                      />
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void saveEdit(rule.id)}
                        className="rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700 cursor-pointer"
                      >
                        {saving ? 'Saving...' : 'Save'}
                      </button>
                    </div>
                  )}

                  {onOpenSubject && (
                    <button
                      type="button"
                      onClick={() => onOpenSubject(rule)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 transition cursor-pointer"
                    >
                      Open Subject Workspace →
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
