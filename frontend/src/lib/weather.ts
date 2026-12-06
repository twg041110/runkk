/**
 * 지금 날씨 (홈 "이번 주 러닝" 카드 오른쪽 위)
 *
 * Open-Meteo(https://open-meteo.com)에서 받아요. 키가 필요 없어서 앱이 바로 불러요 (비상업용 무료).
 * - fetchWeather(위도, 경도): 지금 기온 · 날씨 종류 · 낮인지
 * - 30분 안에 다시 부르면 서버에 묻지 않고 받아 둔 값을 줘요 (홈에 들어올 때마다 부르지 않게)
 * 인터넷이 안 되거나 응답이 이상하면 오류를 던져요. 화면에서 잡아서 날씨 칸을 숨기면 돼요.
 */

/** 날씨 종류 (아이콘 5개): 맑음 · 구름 조금 · 흐림(안개 포함) · 비(소나기 · 천둥 포함) · 눈 */
export type WeatherKind = 'clear' | 'partly' | 'cloudy' | 'rain' | 'snow';

export type Weather = { tempC: number; kind: WeatherKind; isDay: boolean };

export const WEATHER_LABEL: Record<WeatherKind, string> = {
  clear: '맑음',
  partly: '구름 조금',
  cloudy: '흐림',
  rain: '비',
  snow: '눈',
};

const KEEP_MS = 30 * 60 * 1000; // 받아 둔 날씨를 다시 쓰는 시간 (30분)
let saved: { at: number; weather: Weather } | null = null;

/** Open-Meteo 날씨 코드(WMO) → 날씨 종류. https://open-meteo.com/en/docs 의 "WMO Weather interpretation codes" */
export function kindOf(code: number): WeatherKind {
  if (code === 0) return 'clear';
  if (code === 1 || code === 2) return 'partly';
  if (code === 3 || code === 45 || code === 48) return 'cloudy';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  return 'rain'; // 이슬비 51~57 · 비 61~67 · 소나기 80~82 · 천둥 95~99
}

export async function fetchWeather(latitude: number, longitude: number): Promise<Weather> {
  if (saved && Date.now() - saved.at < KEEP_MS) return saved.weather;
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude.toFixed(3)}&longitude=${longitude.toFixed(3)}` +
    '&current=temperature_2m,weather_code,is_day';
  const res = await fetch(url);
  if (!res.ok) throw new Error(`날씨 응답 ${res.status}`);
  const data = await res.json();
  const now = data?.current;
  if (typeof now?.temperature_2m !== 'number' || typeof now?.weather_code !== 'number') throw new Error('날씨 응답 모양이 달라요');
  const weather: Weather = { tempC: Math.round(now.temperature_2m), kind: kindOf(now.weather_code), isDay: now.is_day !== 0 };
  saved = { at: Date.now(), weather };
  return weather;
}
