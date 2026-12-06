import { useState } from 'react';
import { CheckCircle2, Eye, Languages, Palette, Shield, Sparkles } from 'lucide-react';
import { DynamicCharacterPortrait } from '../../components/DynamicCharacterPortrait';
import {
  DYNAMIC_CHARACTERS,
  normalizeHexColor,
  PRESET_ACCENT_COLORS,
  type AccessibilityPreferences,
} from '../../lib/theme/themeConfig';
import type { AppLanguage, ThemeMode } from '../../types/profile';
import type { AcademicTerm } from '../../types/schedule';
import type { AcademicTask } from '../../types/task';
import { useAuth } from '../auth/AuthContext';
import { PrivacyDataView } from '../privacy/PrivacyDataView';

interface SettingsViewProps {
  a11y: AccessibilityPreferences;
  onA11yChange: (next: AccessibilityPreferences) => void;
  onLivePreviewAccent: (hex: string) => void;
  onLivePreviewTheme: (mode: ThemeMode, charId: string | null) => void;
  activeTerm: AcademicTerm | null;
  tasks: AcademicTask[];
  onRefreshAll: () => Promise<void>;
}

export function SettingsView({
  a11y,
  onA11yChange,
  onLivePreviewAccent,
  onLivePreviewTheme,
  activeTerm,
  tasks,
  onRefreshAll,
}: SettingsViewProps) {
  const { profile, updateProfile } = useAuth();
  const [settingsTab, setSettingsTab] = useState<'appearance' | 'privacy'>('appearance');

  const [themeMode, setThemeMode] = useState<ThemeMode>(profile?.theme_mode ?? 'minimalist');
  const [accentHex, setAccentHex] = useState(profile?.accent_color ?? '#2563EB');
  const [hexInput, setHexInput] = useState(profile?.accent_color ?? '#2563EB');
  const [hexError, setHexError] = useState<string | null>(null);
  const [characterId, setCharacterId] = useState<string>(
    profile?.dynamic_character_id ?? DYNAMIC_CHARACTERS[0].id
  );
  const [language, setLanguage] = useState<AppLanguage>(profile?.language ?? 'en');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  if (!profile) return null;

  function applyAccent(nextHex: string) {
    setAccentHex(nextHex);
    setHexInput(nextHex);
    setHexError(null);
    onLivePreviewAccent(nextHex);
  }

  function handleHexInputChange(raw: string) {
    setHexInput(raw);
    const normalized = normalizeHexColor(raw);
    if (normalized) {
      setAccentHex(normalized);
      setHexError(null);
      onLivePreviewAccent(normalized);
    } else {
      setHexError('Enter a valid 6-digit HEX color (e.g., #2563EB).');
    }
  }

  async function handleSaveAppearance() {
    const normalized = normalizeHexColor(hexInput);
    if (!normalized) {
      setHexError('Enter a valid 6-digit HEX color before saving.');
      return;
    }

    setSaving(true);
    setSavedMsg(null);
    const { error } = await updateProfile({
      theme_mode: themeMode,
      accent_color: normalized,
      dynamic_character_id: themeMode === 'dynamic' ? characterId : profile?.dynamic_character_id ?? null,
      language,
    });
    setSaving(false);

    if (error) {
      setHexError(error);
    } else {
      setSavedMsg('Appearance & language settings saved.');
    }
  }

  const selectedChar =
    DYNAMIC_CHARACTERS.find((c) => c.id === characterId) ?? DYNAMIC_CHARACTERS[0];

  return (
    <div className="space-y-6">
      {/* Settings Sub-Navigation */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold shadow-xs">
        <button
          type="button"
          onClick={() => setSettingsTab('appearance')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 cursor-pointer ${
            settingsTab === 'appearance'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          Appearance &amp; Accessibility
        </button>
        <button
          type="button"
          onClick={() => setSettingsTab('privacy')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 cursor-pointer ${
            settingsTab === 'privacy'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Shield className="w-3.5 h-3.5" />
          Privacy, Backup &amp; Data
        </button>
      </div>

      {settingsTab === 'privacy' ? (
        <PrivacyDataView
          activeTerm={activeTerm}
          tasks={tasks}
          onRefreshAll={onRefreshAll}
        />
      ) : (
        <>
          <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-2">
        <h1 className="text-lg font-bold text-slate-900">Appearance &amp; Accessibility Settings</h1>
        <p className="text-xs text-slate-500">
          Customize your theme, accent color, Dynamic character, language, and readability.
          Appearance changes never alter your academic records or schedule logic.
        </p>
      </section>

      {savedMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Theme Mode */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-blue-600" />
          Theme Mode
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <button
            type="button"
            onClick={() => {
              setThemeMode('minimalist');
              onLivePreviewTheme('minimalist', characterId);
            }}
            className={`rounded-xl border p-4 text-left transition cursor-pointer ${
              themeMode === 'minimalist'
                ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="font-bold text-slate-900">Minimalist Theme (Default)</div>
            <p className="text-slate-600 mt-1">
              Clean white workspace, neutral surfaces, subtle accents, and zero character
              illustrations.
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setThemeMode('dynamic');
              onLivePreviewTheme('dynamic', characterId);
            }}
            className={`rounded-xl border p-4 text-left transition cursor-pointer ${
              themeMode === 'dynamic'
                ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="font-bold text-slate-900">Dynamic Theme (Optional)</div>
            <p className="text-slate-600 mt-1">
              Same layout and functionality with an expressive sidebar character cutout and course
              aura colors.
            </p>
          </button>
        </div>
      </section>

      {/* Accent Color Picker + HEX Input + Presets + Live Preview */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Palette className="w-4 h-4 text-blue-600" />
          Interface Accent Color &amp; Live Preview
        </h2>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <span>Color Picker:</span>
            <input
              type="color"
              value={accentHex}
              onChange={(e) => applyAccent(e.target.value.toUpperCase())}
              className="w-9 h-9 rounded-lg border border-slate-300 cursor-pointer"
              aria-label="Custom accent color picker"
            />
          </label>

          <div className="flex items-center gap-2">
            <label htmlFor="hex-accent-input" className="text-xs font-medium text-slate-700">
              HEX:
            </label>
            <input
              id="hex-accent-input"
              type="text"
              value={hexInput}
              onChange={(e) => handleHexInputChange(e.target.value)}
              placeholder="#2563EB"
              maxLength={7}
              className="w-28 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-mono"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {PRESET_ACCENT_COLORS.map((preset) => (
              <button
                key={preset.hex}
                type="button"
                onClick={() => applyAccent(preset.hex)}
                className={`w-7 h-7 rounded-full border-2 transition cursor-pointer ${
                  accentHex === preset.hex ? 'border-slate-900 scale-110' : 'border-white shadow-xs'
                }`}
                style={{ backgroundColor: preset.hex }}
                title={preset.label}
                aria-label={`Select ${preset.label} accent`}
              />
            ))}
          </div>
        </div>

        {hexError && <p className="text-xs text-red-600">{hexError}</p>}

        {/* Live Preview Box */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-bold text-slate-900">Live Accent Preview</div>
            <div className="text-slate-500">Buttons and active highlights update immediately.</div>
          </div>
          <span
            className="rounded-xl px-4 py-2 font-semibold text-white"
            style={{ backgroundColor: accentHex }}
          >
            Active Button ({accentHex})
          </span>
        </div>
      </section>

      {/* Dynamic Theme Character Selection (10 Characters, User-Controlled) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Dynamic Theme Character Selection (10 Options)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Explicitly choose any character across BSCS, BSEduc, BSBA, BSHM, or General. Course aura
            colors remain independent of your interface accent. (Currently using temporary
            placeholder portraits.)
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {DYNAMIC_CHARACTERS.map((char) => {
            const selected = characterId === char.id;
            return (
              <button
                key={char.id}
                type="button"
                onClick={() => {
                  setCharacterId(char.id);
                  if (themeMode === 'dynamic') {
                    onLivePreviewTheme('dynamic', char.id);
                  }
                }}
                className={`text-left rounded-2xl transition cursor-pointer ${
                  selected ? 'ring-2 ring-blue-600' : 'opacity-85 hover:opacity-100'
                }`}
              >
                <DynamicCharacterPortrait character={char} compact />
              </button>
            );
          })}
        </div>

        {themeMode === 'dynamic' && (
          <div className="pt-2">
            <div className="text-xs font-semibold text-slate-700 mb-2">
              Selected Sidebar Character Preview:
            </div>
            <div className="max-w-xs">
              <DynamicCharacterPortrait character={selectedChar} />
            </div>
          </div>
        )}
      </section>

      {/* Language & Accessibility */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Languages className="w-4 h-4 text-blue-600" />
              Language
            </h2>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as AppLanguage)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="en">English</option>
              <option value="tl-en">Filipino / Taglish</option>
            </select>
          </div>

          <div className="space-y-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Eye className="w-4 h-4 text-blue-600" />
              Accessibility Preferences
            </h2>
            <div className="space-y-2 text-xs text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={a11y.largeText}
                  onChange={(e) => onA11yChange({ ...a11y, largeText: e.target.checked })}
                />
                Larger readable typography
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={a11y.highContrast}
                  onChange={(e) => onA11yChange({ ...a11y, highContrast: e.target.checked })}
                />
                High-contrast borders &amp; text
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={a11y.reducedMotion}
                  onChange={(e) => onA11yChange({ ...a11y, reducedMotion: e.target.checked })}
                />
                Reduce UI motion
              </label>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveAppearance()}
            className="rounded-xl px-5 py-2.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: accentHex }}
          >
            {saving ? 'Saving...' : 'Save Appearance Settings'}
          </button>
        </div>
      </section>
        </>
      )}
    </div>
  );
}
