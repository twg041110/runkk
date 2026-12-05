import AsyncStorage from '@react-native-async-storage/async-storage';

export interface RunRecord {
  id: string;
  date: string; // ISO string
  distanceKm: number;
  durationSec: number;
  paceSecPerKm: number;
  calories: number;
  route?: { latitude: number; longitude: number }[];
  // 아래 칸은 계정 없이 달린 기록을 회원가입 · 로그인 뒤 서버로 옮길 때 써요 (lib/guest-runs.ts).
  // 예전에 저장한 기록에는 없을 수 있어서 모두 "있어도 되고 없어도 되는(?)" 칸이에요. 없으면 바로 러닝으로 옮겨요
  runType?: 'FREE' | 'GOAL' | 'COURSE'; // 바로 · 목표 · 코스 러닝
  goalType?: 'NONE' | 'DISTANCE' | 'TIME' | 'DISTANCE_TIME'; // 목표 종류
  goalValue?: number | null; // 목표 값 (거리 목표는 km, 시간 목표는 분)
  courseId?: number; // 코스 러닝이면 서버 코스 번호
  completionRate?: number; // 코스 러닝이면 코스를 따라 달린 비율(0~100)
}

export const STORAGE_KEYS = {
  RECORDS: '@runkk_run_records',
  GOAL_KM: '@runkk_weekly_goal_km',
  BEST_WEEK_KM: '@runkk_best_week_km',
  UNREAD_NOTI: '@runkk_unread_notifications',
  INITIALIZED_ZERO: '@runkk_v2_clean_zero',
};

// 기존 기록 및 주간 최고기록 모두 0으로 초기화 (최초 1회)
async function ensureCleanZeroState() {
  const cleaned = await AsyncStorage.getItem(STORAGE_KEYS.INITIALIZED_ZERO);
  if (!cleaned) {
    await AsyncStorage.multiSet([
      [STORAGE_KEYS.RECORDS, JSON.stringify([])],
      [STORAGE_KEYS.BEST_WEEK_KM, '0'],
      [STORAGE_KEYS.INITIALIZED_ZERO, 'true'],
    ]);
  }
}

export async function getRunRecords(): Promise<RunRecord[]> {
  try {
    await ensureCleanZeroState();
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.RECORDS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function saveRunRecord(record: RunRecord): Promise<void> {
  const existing = await getRunRecords();
  const updated = [record, ...existing];
  await AsyncStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(updated));

  // 이번 주 누적 거리 계산 후 주간 최고기록 갱신
  const now = new Date();
  const day = now.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(now.getDate() + diffToMon);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  const thisWeekTotal = updated
    .filter((r) => {
      const d = new Date(r.date);
      return d >= monday && d <= sunday;
    })
    .reduce((sum, r) => sum + (Number(r.distanceKm) || 0), 0);

  const prevBestRaw = await AsyncStorage.getItem(STORAGE_KEYS.BEST_WEEK_KM);
  const prevBest = prevBestRaw ? Number(prevBestRaw) : 0;
  if (thisWeekTotal > prevBest) {
    await AsyncStorage.setItem(STORAGE_KEYS.BEST_WEEK_KM, String(thisWeekTotal));
  }
}

/** 폰 기록 하나 지우기 (내 러닝 기록에서 삭제, 계정으로 옮긴 기록 지우기) */
export async function removeRunRecord(id: string): Promise<void> {
  const left = (await getRunRecords()).filter((r) => r.id !== id);
  await AsyncStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(left));
}

export async function clearAllRunRecords(): Promise<void> {
  await AsyncStorage.multiSet([
    [STORAGE_KEYS.RECORDS, JSON.stringify([])],
    [STORAGE_KEYS.BEST_WEEK_KM, '0'],
  ]);
}

export function formatDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const secs = sec % 60;

  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatPace(paceSecPerKm: number): string {
  if (!paceSecPerKm || !Number.isFinite(paceSecPerKm) || paceSecPerKm <= 0) {
    return `0'00"`;
  }
  const mins = Math.floor(paceSecPerKm / 60);
  const secs = Math.floor(paceSecPerKm % 60);
  return `${mins}'${String(secs).padStart(2, '0')}"`;
}