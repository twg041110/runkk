/**
 * 내 러닝 기록 불러오기 (홈 · 챌린지 · 기록 통계 · 내 러닝 기록이 같이 써요)
 *
 * 기록이 있는 곳이 두 군데라서, 여기서 한 번에 골라 읽고 같은 모양(RunItem)으로 바꿔 줘요.
 * - 계정으로 로그인했으면: 서버 (GET /api/runs). 최신 기록부터 50개씩 받아요
 * - 계정 없이 들어왔으면: 폰 저장소 (utils/runStorage.ts의 getRunRecords)
 * 로그인한 사람은 서버 기록만 보여 줘요. 폰에 남은 기록은 "옮길까요?" 팝업으로 옮기면 보여요
 * (섞어서 보여 주면 옮긴 뒤에 같은 기록이 두 번 세어질 수 있어서요).
 *
 * 서버에 연결되지 않으면 오류를 던져요. 화면에서 잡아서 빈 기록으로 보여 주면 돼요.
 *
 * - fetchMyRuns(since?): 기록 목록
 * - fetchRunDetail(id): 기록 하나 + 지나온 길 (내 러닝 기록 상세)
 * - deleteRun(id): 기록 지우기 (서버 또는 폰)
 */
import { api, hasToken } from '@/lib/api';
import type { Page } from '@/lib/posts';
import { getRunRecords, removeRunRecord, type RunRecord } from '@/utils/runStorage';

/** 화면들이 쓰는 기록 한 개 */
export type RunItem = {
  id: string;
  date: string; // 달리기 시작한 시각 (new Date(date)로 바꿔 써요)
  distanceKm: number;
  durationSec: number;
  paceSecPerKm: number; // 1km 평균 페이스(초)
  calories: number;
  runType: ServerRun['runType']; // 바로 FREE · 목표 GOAL · 코스 COURSE · 함께 TOGETHER · 크루 CREW
  title: string; // 목록에 보일 이름: 코스 이름 · "목표 거리 2km" · "바로 러닝"
  goalLabel: string | null; // 목표 러닝이면 "목표 거리 2km" · "목표 시간 30분" (상세 화면 칩)
  goalAchieved: boolean | null; // 목표 · 코스를 달성했는지 (서버 기록만 알아요. 모르면 null)
};

/** 기록 상세: 기록 + 지나온 길. at은 그 점을 지난 시각(ms). 폰 기록은 시각이 없어서 null */
export type RunDetail = RunItem & { route: { lat: number; lng: number; at: number | null }[] };

type GoalType = 'NONE' | 'DISTANCE' | 'TIME' | 'DISTANCE_TIME';

/** 서버 기록 (backend RunDto.Summary 중 쓰는 값만) */
type ServerRun = {
  recordId: number;
  runType: 'FREE' | 'GOAL' | 'COURSE' | 'TOGETHER' | 'CREW';
  distanceKm: number;
  durationSec: number;
  avgPaceSec: number | null;
  calories: number | null;
  startedAt: string; // "2026-12-05T07:12:05" (한국 시간)
  courseName: string | null;
  goalType: GoalType | null;
  goalValue: number | null;
  goalAchieved: boolean | null;
};

/** 서버 기록 상세 (backend RunDto.Detail) */
type ServerDetail = { record: ServerRun; routePoints: { lat: number; lng: number; recordedAt: string | null }[] };

const TYPE_TITLE = { FREE: '바로 러닝', GOAL: '목표 러닝', COURSE: '코스 러닝', TOGETHER: '함께 러닝', CREW: '크루 러닝' } as const;

/** 목표 이름: 거리 목표는 km, 시간 목표는 분 (서버 · 폰이 같은 방식으로 저장해요) */
function goalLabelOf(type: GoalType | null | undefined, value: number | null | undefined) {
  if (!type || type === 'NONE' || !value) return null;
  const v = Number(value); // 2.00 → 2, 2.50 → 2.5
  return type === 'TIME' ? `목표 시간 ${v}분` : `목표 거리 ${v}km`;
}

/** 목록 이름: 코스 러닝은 코스 이름, 목표 러닝은 목표 이름, 나머지는 러닝 종류 */
function titleOf(runType: ServerRun['runType'], courseName: string | null | undefined, goalLabel: string | null) {
  if (runType === 'COURSE') return courseName ?? TYPE_TITLE.COURSE;
  if (runType === 'GOAL') return goalLabel ?? TYPE_TITLE.GOAL;
  return TYPE_TITLE[runType] ?? '러닝';
}

function fromServer(r: ServerRun): RunItem {
  const goalLabel = goalLabelOf(r.goalType, r.goalValue);
  return {
    id: String(r.recordId),
    date: r.startedAt,
    distanceKm: Number(r.distanceKm) || 0,
    durationSec: r.durationSec,
    paceSecPerKm: r.avgPaceSec ?? 0,
    calories: r.calories ?? 0,
    runType: r.runType,
    title: titleOf(r.runType, r.courseName, goalLabel),
    goalLabel,
    goalAchieved: r.goalAchieved,
  };
}

function fromPhone(r: RunRecord): RunItem {
  const goalLabel = goalLabelOf(r.goalType, r.goalValue);
  return {
    id: r.id,
    date: r.date,
    distanceKm: Number(r.distanceKm) || 0,
    durationSec: Number(r.durationSec) || 0,
    paceSecPerKm: Number(r.paceSecPerKm) || 0,
    calories: Number(r.calories) || 0,
    runType: r.runType ?? 'FREE',
    title: titleOf(r.runType ?? 'FREE', null, goalLabel),
    goalLabel,
    goalAchieved: null,
  };
}

/**
 * 내 러닝 기록 (최신 기록이 먼저). since를 주면 그 뒤에 달린 기록만 받아요.
 * 서버는 50개씩 나눠 주니까, 다음 장이 없거나 since보다 오래된 기록이 나올 때까지 이어서 받아요.
 */
export async function fetchMyRuns(since?: Date): Promise<RunItem[]> {
  const isNew = (r: RunItem) => !since || new Date(r.date) >= since;
  if (!hasToken()) return (await getRunRecords()).map(fromPhone).filter(isNew);

  const all: RunItem[] = [];
  for (let page = 0; ; page++) {
    const res = await api<Page<ServerRun>>('GET', `/api/runs?page=${page}&size=50`);
    const items = res.content.map(fromServer);
    all.push(...items.filter(isNew));
    if (!res.hasNext || items.some((r) => !isNew(r))) return all;
  }
}

/** 기록 하나 + 지나온 길. 없는 기록이면 오류를 던져요 */
export async function fetchRunDetail(id: string): Promise<RunDetail> {
  if (!hasToken()) {
    const r = (await getRunRecords()).find((x) => x.id === id);
    if (!r) throw new Error('기록을 찾을 수 없어요');
    return { ...fromPhone(r), route: (r.route ?? []).map((p) => ({ lat: p.latitude, lng: p.longitude, at: null })) };
  }
  const d = await api<ServerDetail>('GET', `/api/runs/${id}`);
  return {
    ...fromServer(d.record),
    route: d.routePoints.map((p) => ({ lat: p.lat, lng: p.lng, at: p.recordedAt ? new Date(p.recordedAt).getTime() : null })),
  };
}

/** 기록 지우기: 로그인했으면 서버(DELETE /api/runs/{id}), 계정 없이면 폰에서 */
export async function deleteRun(id: string) {
  if (hasToken()) await api('DELETE', `/api/runs/${id}`);
  else await removeRunRecord(id);
}

// 상세 화면에서 기록을 지우고 목록으로 돌아갈 때, 목록 화면이 띄울 안내 ("기록을 삭제했어요")
let runNotice = '';
export function setRunNotice(message: string) {
  runNotice = message;
}
/** 안내를 꺼내고 비워요 (한 번만 뜨게) */
export function takeRunNotice() {
  const message = runNotice;
  runNotice = '';
  return message;
}
