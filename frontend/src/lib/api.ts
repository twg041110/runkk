/**
 * 서버(백엔드)를 부르는 공통 함수. 주소와 주고받는 모양은 backend/API.md 참고.
 *
 * 쓰는 법: const res = await api<TokenResponse>('POST', '/api/auth/login', { email, password });
 * - 로그인하면 setToken(토큰)으로 넣어 두고, 그 뒤 요청마다 "Authorization: Bearer 토큰"을 붙여요.
 * - 실패하면 ApiError를 던져요. message는 화면에 그대로 보여 줘도 되는 한국어 문장이에요.
 * - 토큰은 앱을 켜 둔 동안만 기억해요 (앱을 다시 켜면 다시 로그인).
 */
import { API_URL } from '@/constants/api';

let token: string | null = null;

export function setToken(value: string | null) {
  token = value;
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
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.', 0);
  }
  // 내용 없는 응답(204)도 있어서, 읽을 수 없으면 null
  const data = await res.json().catch(() => null);
  if (!res.ok) {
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
