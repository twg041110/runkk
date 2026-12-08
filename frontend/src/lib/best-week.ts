/**
 * 주간 최고기록 계산 (홈 챌린지 바 · 챌린지 화면 · 러닝 결과 팝업이 같이 써요)
 *
 * 서버에 따로 저장하지 않고, 내 기록(lib/runs.ts의 fetchMyRuns)으로 앱에서 계산해요.
 * - 한 주는 월요일 0시 ~ 일요일 밤
 * - 한 번에 1km 이상 달린 기록만 더해요 (Figma 챌린지 "이렇게 진행돼요")
 *   지금은 1km 미만 기록은 아예 저장하지 않지만(run/result.tsx), 그 전에 저장된 기록이 남아 있어서 여기서도 빼요
 * - 지금까지의 주간 최고기록보다 많이 달리면 갱신이에요 (같으면 갱신 아님)
 * - 이번 주도 달리는 대로 바로 셈해요. 그래서 이번 주가 지난 최고기록을 넘으면 이번 주가 최고기록이 돼요
 */
export const MIN_RUN_KM = 1; // 이보다 짧은 러닝은 저장하지 않고(결과 화면), 챌린지에도 안 더해요
const RECENT_WEEKS = 8; // 챌린지 화면 "최근 8주 기록"

type Run = { date: string; distanceKm: number };
export type WeekKm = { monday: Date; km: number };

export type BestWeek = {
  thisWeekKm: number; // 이번 주 거리 (1km 이상 기록만)
  prevBestKm: number | null; // 지난주까지의 최고기록 (지난 기록이 없으면 null)
  best: WeekKm | null; // 이번 주까지 넣은 최고 주 (거리가 같으면 먼저 세운 주)
  renewed: boolean; // 이번 주가 지난 최고기록을 넘었는지 (홈 "최고기록 갱신" 배지)
  history: (WeekKm & { first: boolean })[]; // 최고기록을 세운 주들, 최근 것부터. first = 처음 세운 기록
  recent: WeekKm[]; // 최근 8주 (오래된 주부터 이번 주까지, 안 달린 주는 0)
};

/** 0.1 + 0.2 같은 소수 더하기 오차를 없애요 (0.01km 단위) */
const round = (km: number) => Math.round(km * 100) / 100;

/** 그 날짜가 있는 주의 월요일 0시 */
function mondayOfDate(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
}

export function bestWeekOf(runs: Run[], now = new Date()): BestWeek {
  // 주마다 거리 더하기 (월요일 시각을 이름표로)
  const totals = new Map<number, number>();
  for (const r of runs) {
    if (r.distanceKm < MIN_RUN_KM) continue;
    const key = mondayOfDate(new Date(r.date)).getTime();
    totals.set(key, (totals.get(key) ?? 0) + r.distanceKm);
  }
  const weeks = [...totals.entries()]
    .map(([t, km]) => ({ monday: new Date(t), km: round(km) }))
    .sort((a, b) => a.monday.getTime() - b.monday.getTime()); // 오래된 주부터

  const thisMonday = mondayOfDate(now);
  const thisWeekKm = totals.has(thisMonday.getTime()) ? round(totals.get(thisMonday.getTime())!) : 0;

  // 오래된 주부터 보면서, 그때까지의 최고보다 많으면 새 최고기록
  const history: BestWeek['history'] = [];
  let prevBestKm: number | null = null;
  for (const w of weeks) {
    if (w.monday.getTime() === thisMonday.getTime()) continue; // 이번 주는 아래에서 따로
    if (prevBestKm === null || w.km > prevBestKm) {
      history.unshift({ ...w, first: prevBestKm === null });
      prevBestKm = w.km;
    }
  }
  const renewed = prevBestKm !== null && thisWeekKm > prevBestKm;
  // 이번 주가 지난 최고를 넘었거나, 지난 기록 없이 이번 주가 첫 기록이면 이번 주가 최고기록
  if (thisWeekKm > 0 && (prevBestKm === null || renewed)) {
    history.unshift({ monday: thisMonday, km: thisWeekKm, first: prevBestKm === null });
  }

  const recent = Array.from({ length: RECENT_WEEKS }, (_, i) => {
    const monday = new Date(thisMonday);
    monday.setDate(thisMonday.getDate() - (RECENT_WEEKS - 1 - i) * 7);
    return { monday, km: round(totals.get(monday.getTime()) ?? 0) };
  });

  return { thisWeekKm, prevBestKm, best: history[0] ?? null, renewed, history, recent };
}

/**
 * 러닝 결과 화면: 이번 러닝을 더하면 처음으로 최고기록을 넘는지 (아직 저장 전 기록이라 따로 더해요)
 * 이미 이번 주에 넘었거나, 지난 최고기록이 없으면(첫 주) 갱신 팝업을 띄우지 않아요.
 */
export function bestAfterRun(b: BestWeek, runKm: number) {
  const weekKm = round(b.thisWeekKm + (runKm >= MIN_RUN_KM ? runKm : 0));
  const renewed = b.prevBestKm !== null && b.thisWeekKm <= b.prevBestKm && weekKm > b.prevBestKm;
  return { weekKm, renewed };
}
