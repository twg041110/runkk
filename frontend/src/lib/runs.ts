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
 */
import { api, hasToken } from '@/lib/api';
import type { Page } from '@/lib/posts';
import { getRunRecords, type RunRecord } from '@/utils/runStorage';

/** 화면들이 쓰는 기록 한 개 */
export type RunItem = {
  id: string;
  date: string; // 달리기 시작한 시각 (new Date(date)로 바꿔 써요)
  distanceKm: number;
  durationSec: number;
  paceSecPerKm: number; // 1km 평균 페이스(초)
  calories: number;
  title: string; // 목록에 보일 이름: 코스 이름 · "바로 러닝" · "목표 러닝"
};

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
};

const TYPE_TITLE = { FREE: '바로 러닝', GOAL: '목표 러닝', COURSE: '코스 러닝', TOGETHER: '함께 러닝', CREW: '크루 러닝' } as const;

function fromServer(r: ServerRun): RunItem {
  return {
    id: String(r.recordId),
    date: r.startedAt,
    distanceKm: Number(r.distanceKm) || 0,
    durationSec: r.durationSec,
    paceSecPerKm: r.avgPaceSec ?? 0,
    calories: r.calories ?? 0,
    title: r.courseName ?? TYPE_TITLE[r.runType] ?? '러닝',
  };
}

function fromPhone(r: RunRecord): RunItem {
  return {
    id: r.id,
    date: r.date,
    distanceKm: Number(r.distanceKm) || 0,
    durationSec: Number(r.durationSec) || 0,
    paceSecPerKm: Number(r.paceSecPerKm) || 0,
    calories: Number(r.calories) || 0,
    title: TYPE_TITLE[r.runType ?? 'FREE'],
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
