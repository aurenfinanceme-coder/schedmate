import { useEffect, useState } from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudLightning,
  CloudRain,
  Moon,
  RefreshCw,
  Sun,
  WifiOff,
} from 'lucide-react';
import {
  describeWeatherCode,
  fetchWeatherSnapshot,
  type WeatherSnapshot,
} from '../../lib/weather/weatherService';

function WeatherIcon({ code, isDay, className }: { code: number; isDay: boolean; className?: string }) {
  if (code === 0) {
    return isDay ? (
      <Sun className={`text-amber-500 ${className ?? ''}`} />
    ) : (
      <Moon className={`text-indigo-500 ${className ?? ''}`} />
    );
  }
  if (code >= 95) return <CloudLightning className={`text-amber-600 ${className ?? ''}`} />;
  if (code >= 61 && code <= 82) return <CloudRain className={`text-blue-600 ${className ?? ''}`} />;
  if (code >= 51 && code <= 57) return <CloudDrizzle className={`text-sky-600 ${className ?? ''}`} />;
  return <Cloud className={`text-slate-500 ${className ?? ''}`} />;
}

export function WeatherOverview() {
  const [view, setView] = useState<'today' | '7days'>('today');
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [isStale, setIsStale] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadWeather(force = false) {
    setLoading(true);
    const res = await fetchWeatherSnapshot(force);
    setWeather(res.snapshot);
    setIsStale(res.isStale);
    setError(res.error);
    setLoading(false);
  }

  useEffect(() => {
    void loadWeather(false);
  }, []);

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Weather Overview</h3>
          <p className="text-[11px] text-slate-500">
            {weather ? `${weather.locationLabel} • Updated ${new Date(weather.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Open-Meteo'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setView('today')}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                view === 'today' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setView('7days')}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                view === '7days' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              7 Days
            </button>
          </div>
          <button
            type="button"
            onClick={() => void loadWeather(true)}
            disabled={loading}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            title="Refresh weather"
            aria-label="Refresh weather"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {isStale && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-[11px] text-amber-800 flex items-center gap-1.5">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>Cached forecast (offline/stale)</span>
        </div>
      )}

      {!weather && error && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600">
          {error}
        </div>
      )}

      {weather && view === 'today' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <WeatherIcon
                code={weather.currentWeatherCode}
                isDay={weather.isDay}
                className="w-10 h-10"
              />
              <div>
                <div className="text-2xl font-bold text-slate-900">{weather.currentTempC}°C</div>
                <div className="text-xs text-slate-600">
                  {describeWeatherCode(weather.currentWeatherCode, weather.isDay)} • Feels like{' '}
                  {weather.feelsLikeC}°C
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-base font-bold text-blue-700">
                {weather.currentRainProbability}%
              </div>
              <div className="text-[11px] text-slate-500">Rain probability</div>
            </div>
          </div>

          {/* 2-hour rolling intervals */}
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
            {weather.twoHourSlots.slice(0, 6).map((slot) => (
              <div
                key={slot.timeIso}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-2 text-center text-[11px]"
              >
                <div className="font-semibold text-slate-600">{slot.label}</div>
                <WeatherIcon
                  code={slot.weatherCode}
                  isDay={slot.isDay}
                  className="w-4 h-4 mx-auto my-1"
                />
                <div className="font-bold text-slate-900">{slot.temperatureC}°</div>
                <div className="text-[10px] text-blue-600">{slot.rainProbability}%</div>
              </div>
            ))}
          </div>

          {/* Moon Info */}
          <div className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-100 px-3 py-2 text-xs">
            <div className="flex items-center gap-2 text-slate-700">
              <Moon className="w-4 h-4 text-indigo-600" />
              <span className="font-semibold">{weather.moon.phaseName}</span>
            </div>
            <span className="text-slate-500">{weather.moon.illuminationPct}% illuminated</span>
          </div>
        </div>
      )}

      {weather && view === '7days' && (
        <div className="grid grid-cols-7 gap-1.5">
          {weather.dailyForecast.map((day) => (
            <div
              key={day.dateIso}
              className="rounded-xl border border-slate-100 bg-slate-50/70 p-2 text-center text-[11px]"
            >
              <div className="font-semibold text-slate-700">{day.dayLabel}</div>
              <WeatherIcon code={day.weatherCode} isDay className="w-4 h-4 mx-auto my-1.5" />
              <div className="font-bold text-slate-900">
                {day.tempMaxC}°/{day.tempMinC}°
              </div>
              <div className="text-[10px] text-blue-600">{day.rainProbabilityMax}%</div>
            </div>
          ))}
        </div>
      )}

      <p className="text-[10px] text-slate-400">Weather data by Open-Meteo.com</p>
    </section>
  );
}
