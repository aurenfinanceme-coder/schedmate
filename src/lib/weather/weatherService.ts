export interface TwoHourSlot {
  timeIso: string;
  label: string;
  temperatureC: number;
  rainProbability: number;
  weatherCode: number;
  isDay: boolean;
}

export interface DailyForecast {
  dateIso: string;
  dayLabel: string;
  tempMaxC: number;
  tempMinC: number;
  rainProbabilityMax: number;
  weatherCode: number;
}

export interface MoonInfo {
  phaseName: string;
  illuminationPct: number;
}

export interface WeatherSnapshot {
  locationLabel: string;
  fetchedAt: string;
  currentTempC: number;
  feelsLikeC: number;
  currentRainProbability: number;
  currentWeatherCode: number;
  isDay: boolean;
  twoHourSlots: TwoHourSlot[];
  dailyForecast: DailyForecast[];
  moon: MoonInfo;
}

const WEATHER_CACHE_KEY = 'schedmate_weather_cache_v1';
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes controlled refresh

/**
 * Computes lunar phase name and illumination percentage locally (zero API cost).
 */
export function calculateMoonInfo(date: Date = new Date()): MoonInfo {
  const synodicMonth = 29.53058867;
  // Known new moon reference: Jan 6, 2000 18:14 UTC
  const refNewMoon = Date.UTC(2000, 0, 6, 18, 14, 0);
  const diffDays = (date.getTime() - refNewMoon) / (1000 * 60 * 60 * 24);
  const cyclePos = ((diffDays % synodicMonth) + synodicMonth) % synodicMonth;
  const phaseFraction = cyclePos / synodicMonth; // 0..1

  const illuminationPct = Math.round(((1 - Math.cos(2 * Math.PI * phaseFraction)) / 2) * 100);

  let phaseName = 'New Moon';
  if (phaseFraction < 0.0625 || phaseFraction >= 0.9375) phaseName = 'New Moon';
  else if (phaseFraction < 0.1875) phaseName = 'Waxing Crescent';
  else if (phaseFraction < 0.3125) phaseName = 'First Quarter';
  else if (phaseFraction < 0.4375) phaseName = 'Waxing Gibbous';
  else if (phaseFraction < 0.5625) phaseName = 'Full Moon';
  else if (phaseFraction < 0.6875) phaseName = 'Waning Gibbous';
  else if (phaseFraction < 0.8125) phaseName = 'Last Quarter';
  else phaseName = 'Waning Crescent';

  return { phaseName, illuminationPct };
}

export function describeWeatherCode(code: number, isDay = true): string {
  if (code === 0) return isDay ? 'Clear sky' : 'Clear night';
  if (code <= 3) return isDay ? 'Partly cloudy' : 'Cloudy night';
  if (code === 45 || code === 48) return 'Foggy';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 80 && code <= 82) return 'Rain showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Cloudy';
}

export function getCachedWeather(): WeatherSnapshot | null {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as WeatherSnapshot;
  } catch {
    return null;
  }
}

export function isWeatherCacheFresh(snapshot: WeatherSnapshot): boolean {
  const age = Date.now() - new Date(snapshot.fetchedAt).getTime();
  return age >= 0 && age < CACHE_TTL_MS;
}

async function resolveCoordinates(): Promise<{ lat: number; lon: number; label: string }> {
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 3500 });
      });
      return {
        lat: Number(pos.coords.latitude.toFixed(4)),
        lon: Number(pos.coords.longitude.toFixed(4)),
        label: 'Local Area',
      };
    } catch {
      // Fall back gracefully if user denies geolocation or offline
    }
  }
  // Default fallback: Metro Manila / Central Luzon, PH
  return { lat: 14.5995, lon: 120.9842, label: 'Manila, PH' };
}

export async function fetchWeatherSnapshot(forceRefresh = false): Promise<{
  snapshot: WeatherSnapshot | null;
  isStale: boolean;
  error: string | null;
}> {
  const cached = getCachedWeather();
  if (!forceRefresh && cached && isWeatherCacheFresh(cached)) {
    return { snapshot: cached, isStale: false, error: null };
  }

  try {
    const { lat, lon, label } = await resolveCoordinates();
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,apparent_temperature,is_day,weather_code` +
      `&hourly=temperature_2m,precipitation_probability,weather_code,is_day` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
      `&timezone=auto&forecast_days=7`;

    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Weather service returned ${res.status}`);
    }

    const json = (await res.json()) as {
      current: {
        temperature_2m: number;
        apparent_temperature: number;
        is_day: number;
        weather_code: number;
      };
      hourly: {
        time: string[];
        temperature_2m: number[];
        precipitation_probability: number[];
        weather_code: number[];
        is_day: number[];
      };
      daily: {
        time: string[];
        weather_code: number[];
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        precipitation_probability_max: number[];
      };
    };

    const nowMs = Date.now();
    const startIdx = Math.max(
      0,
      json.hourly.time.findIndex((t) => new Date(t).getTime() >= nowMs - 60 * 60 * 1000)
    );

    const twoHourSlots: TwoHourSlot[] = [];
    for (let offset = 0; offset < 24 && startIdx + offset < json.hourly.time.length; offset += 2) {
      const idx = startIdx + offset;
      const dt = new Date(json.hourly.time[idx]);
      const hour = dt.getHours();
      const hour12 = hour % 12 === 0 ? 12 : hour % 12;
      const ampm = hour >= 12 ? 'PM' : 'AM';
      twoHourSlots.push({
        timeIso: json.hourly.time[idx],
        label: `${hour12}${ampm}`,
        temperatureC: Math.round(json.hourly.temperature_2m[idx]),
        rainProbability: Math.round(json.hourly.precipitation_probability[idx] ?? 0),
        weatherCode: json.hourly.weather_code[idx],
        isDay: json.hourly.is_day[idx] === 1,
      });
    }

    const dailyForecast: DailyForecast[] = json.daily.time.map((dateIso, idx) => {
      const dt = new Date(`${dateIso}T00:00:00`);
      return {
        dateIso,
        dayLabel: dt.toLocaleDateString('en-US', { weekday: 'short' }),
        tempMaxC: Math.round(json.daily.temperature_2m_max[idx]),
        tempMinC: Math.round(json.daily.temperature_2m_min[idx]),
        rainProbabilityMax: Math.round(json.daily.precipitation_probability_max[idx] ?? 0),
        weatherCode: json.daily.weather_code[idx],
      };
    });

    const snapshot: WeatherSnapshot = {
      locationLabel: label,
      fetchedAt: new Date().toISOString(),
      currentTempC: Math.round(json.current.temperature_2m),
      feelsLikeC: Math.round(json.current.apparent_temperature),
      currentRainProbability: twoHourSlots[0]?.rainProbability ?? 0,
      currentWeatherCode: json.current.weather_code,
      isDay: json.current.is_day === 1,
      twoHourSlots,
      dailyForecast,
      moon: calculateMoonInfo(new Date()),
    };

    try {
      localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors
    }

    return { snapshot, isStale: false, error: null };
  } catch (err) {
    if (cached) {
      return {
        snapshot: cached,
        isStale: true,
        error: 'Offline or weather service unavailable. Showing cached forecast.',
      };
    }
    return {
      snapshot: null,
      isStale: false,
      error: err instanceof Error ? err.message : 'Weather forecast unavailable.',
    };
  }
}
