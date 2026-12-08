/**
 * 서버(백엔드)를 부르는 공통 함수. 주소와 주고받는 모양은 backend/API.md 참고.
 *
 * 쓰는 법: const res = await api<TokenResponse>('POST', '/api/auth/login', { email, password });
 * - 로그인하면 setToken(토큰)으로 넣어 두고, 그 뒤 요청마다 "Authorization: Bearer 토큰"을 붙여요.
 * - 실패하면 ApiError를 던져요. message는 화면에 그대로 보여 줘도 되는 한국어 문장이에요.
 * - 로그인 유지를 체크하면 토큰을 폰에도 저장해 둬요 (lib/token-store.ts). 앱을 켤 때 _layout.tsx가 꺼내서 setToken해요.
 * - 서버가 "로그인이 풀렸다"(401)고 하면 setUnauthorizedHandler로 넣어 둔 일(로그아웃)을 해요.
 * - body에 FormData를 넣으면 파일(사진)을 보내요 (lib/photos.ts). 이때는 JSON으로 바꾸지 않아요.
 */
import { API_URL } from '@/constants/api';

let token: string | null = null;

export function setToken(value: string | null) {
  token = value;
}

/** 계정으로 로그인했는지 ("계정 없이 시작하기"로 들어왔으면 토큰이 없어서 false) */
export function hasToken() {
  return token !== null;
}

// 로그인이 풀렸을 때(토큰 만료 등으로 서버가 401) 할 일. _layout.tsx가 "로그아웃"을 넣어 둬요
let onUnauthorized: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number, // 0이면 서버에 아예 닿지 못한 것
  ) {
    super(message);
  }
}

export async function api<T>(method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  let res: Response;
  const isForm = body instanceof FormData; // 사진 같은 파일 보내기 (Content-Type은 fetch가 알아서 붙여요)
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(isForm ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.', 0);
  }
  // 내용 없는 응답(204)도 있어서, 읽을 수 없으면 null
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // 토큰을 붙여 보냈는데 401이면 로그인이 풀린 거예요 → 로그인 화면으로 (로그인 화면의 "비밀번호 틀림" 401은 토큰이 없어서 해당 안 돼요)
    if (res.status === 401 && token) onUnauthorized?.();
    // 서버 오류 모양: { message, fields?: { 칸 이름: 안내 } }. 칸별 안내가 있으면 그게 더 정확해요
    const fieldMessage = data?.fields ? Object.values(data.fields)[0] : null;
    throw new ApiError(String(fieldMessage ?? data?.message ?? '잠시 후 다시 시도해 주세요.'), res.status);
  }
  return data as T;
}

/** 오류를 화면에 보여 줄 문장으로 */
export function errorMessage(e: unknown) {
  return e instanceof ApiError ? e.message : '잠시 후 다시 시도해 주세요.';
}

// ---------- 서버가 돌려주는 모양 (backend의 AuthDto와 같아요) ----------

/** 회원가입 · 로그인 응답 */
export type TokenResponse = { accessToken: string; tokenType: string; expiresIn: number; member: { nickname: string } };

/** 이메일 · 닉네임 중복 확인 응답 */
export type AvailableResponse = { available: boolean };

/** 이번 주 러닝 요약 (GET /api/runs/weekly, backend RunDto.WeeklySummary 중 쓰는 값만). days는 월요일부터 7개 */
export type WeeklySummary = {
  totalKm: number;
  runCount: number;
  weeklyGoalKm: number | null; // 회원가입 때 정한 주간 목표 (안 정했으면 null)
  days: { date: string; distanceKm: number }[];
};
