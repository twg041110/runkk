/**
 * 설정 값을 앱 전체에서 함께 쓰는 곳 (React Context)
 *
 * 왜 Context를 쓰나요?
 * - "거리 단위"를 마일로 바꾸면 설정 메인 화면의 "km" 글자도 같이 바뀌어야 해요.
 * - 화면마다 useState를 따로 쓰면 값이 서로 공유되지 않아서, 앱 맨 위(_layout)에 값을 하나 두고
 *   필요한 화면에서 useSettings()로 꺼내 쓰는 방식이에요.
 *
 * 서버 저장 (계정으로 로그인했을 때만)
 * - 로그인하면 서버의 내 설정(GET /api/members/me/settings)을 받아 와요. 러닝 화면도 이 값(자동 일시정지 등)을 써요.
 * - update()로 바꾸면 화면에 바로 보이고, 서버에도 저장해요(PATCH). 저장에 실패하면 원래 값으로 돌리고 안내를 띄워요.
 * - 로그아웃하면 처음 값(INITIAL)으로 돌아가요.
 * - 계정 없이 시작했으면 서버 없이 폰 안에서만 바뀌어요 (앱을 껐다 켜면 처음 값).
 * - 알림 설정은 서버가 알림을 보낼지 판단할 때 써요.
 */
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { api, hasToken } from '@/lib/api';

// 알림 종류별 켜짐/꺼짐. 이름은 ERD의 '회원 설정' 컬럼과 맞춰서 백엔드와 정하면 돼요.
export type NotifyKey =
  | 'friendRequest' // 친구 요청
  | 'runInvite' // 같이 달리기 초대
  | 'crewSchedule' // 크루 모임 일정
  | 'crewNotice' // 크루 공지
  | 'crewMember' // 가입 승인 · 새 멤버
  | 'comment' // 댓글 · 답글
  | 'like' // 좋아요
  | 'hotPost' // HOT 게시글 선정
  | 'bestRecord' // 최고기록 갱신
  | 'weeklyGoal'; // 주간 목표 알림

// 시각은 24시간 기준 "시"와 "분"으로 저장해요. (예: 오후 10시 → { hour: 22, minute: 0 })
export type Time = { hour: number; minute: number };

type Settings = {
  pushEnabled: boolean; // 푸시 알림 받기 (전체 스위치)
  notify: Record<NotifyKey, boolean>;
  quietEnabled: boolean; // 방해 금지 켜짐/꺼짐 (처음 가입하면 꺼짐)
  quietStart: Time; // 방해 금지 시작 (꺼져 있어도 다시 켤 때 쓰려고 기억해 둬요)
  quietEnd: Time; // 방해 금지 종료
  distanceUnit: 'km' | 'mi';
  voiceGuide: boolean; // 음성 안내
  autoPause: boolean; // 자동 일시정지
  keepScreenOn: boolean; // 러닝 중 화면 켜짐 유지
  shareRunLocation: boolean; // 달리는 중 친구에게 내 위치 보이기 (처음엔 꺼짐)
  notice: string; // 다른 화면으로 돌아갔을 때 잠깐 보여줄 안내 문구 (예: "비밀번호를 바꿨어요")
};

// Figma 화면에 그려진 값을 초기값으로 썼어요.
const INITIAL: Settings = {
  pushEnabled: true,
  notify: {
    friendRequest: true,
    runInvite: true,
    crewSchedule: true,
    crewNotice: true,
    crewMember: false,
    comment: true,
    like: false,
    hotPost: true,
    bestRecord: true,
    weeklyGoal: true,
  },
  quietEnabled: false, // 서버도 처음엔 꺼짐이에요
  quietStart: { hour: 22, minute: 0 },
  quietEnd: { hour: 7, minute: 0 },
  distanceUnit: 'km',
  voiceGuide: true,
  autoPause: false,
  keepScreenOn: true,
  shareRunLocation: false, // 위치는 민감한 정보라 직접 켜야 해요
  notice: '',
};

type SettingsContextValue = {
  settings: Settings;
  // 바꾸고 싶은 값만 넘기면 나머지는 그대로 두고 합쳐요. 예: update({ voiceGuide: false })
  update: (changes: Partial<Settings>) => void;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

// 앱 맨 위(_layout.tsx)에서 화면 전체를 이걸로 감싸요.
// ───────── 서버 설정 ↔ 앱 설정 (서버 이름: backend MemberDto.Settings) ─────────

/** 서버가 주는 설정. 시각은 "22:00:00" 글자, 거리 단위는 KM · MILE */
type ServerSettings = {
  pushEnabled: boolean;
  quietStart: string | null;
  quietEnd: string | null;
  distanceUnit: 'KM' | 'MILE';
  voiceGuide: boolean;
  autoPause: boolean;
  keepScreenOn: boolean;
  shareRunLocation?: boolean; // 예전 서버에는 없는 값이라 없을 수도 있어요
} & Record<string, unknown>;

// 앱 알림 이름 → 서버 이름 (friendRequest → notifyFriendRequest)
const serverNotifyKey = (key: NotifyKey) => `notify${key[0].toUpperCase()}${key.slice(1)}`;
const NOTIFY_KEYS = Object.keys(INITIAL.notify) as NotifyKey[];

// "22:00:00" ↔ { hour: 22, minute: 0 }
const toTime = (text: string): Time => ({ hour: Number(text.slice(0, 2)), minute: Number(text.slice(3, 5)) });
const toServerTime = (t: Time) => `${formatTime(t)}:00`;

function fromServer(s: ServerSettings): Partial<Settings> {
  // 서버는 방해 금지가 꺼져 있으면 시각이 비어 있어요(null). 그때는 앱의 시각(처음엔 22:00 ~ 07:00)을 그대로 둬요
  const quiet = s.quietStart && s.quietEnd ? { quietStart: toTime(s.quietStart), quietEnd: toTime(s.quietEnd) } : {};
  return {
    pushEnabled: s.pushEnabled,
    notify: Object.fromEntries(NOTIFY_KEYS.map((key) => [key, Boolean(s[serverNotifyKey(key)])])) as Settings['notify'],
    quietEnabled: Boolean(s.quietStart && s.quietEnd),
    ...quiet,
    distanceUnit: s.distanceUnit === 'MILE' ? 'mi' : 'km',
    voiceGuide: s.voiceGuide,
    autoPause: s.autoPause,
    keepScreenOn: s.keepScreenOn,
    shareRunLocation: Boolean(s.shareRunLocation),
  };
}

/** 바뀐 값만 서버 모양으로 (notice 같은 화면용 값은 빠져요) */
function toServer(changes: Partial<Settings>) {
  const body: Record<string, unknown> = {};
  if (changes.pushEnabled !== undefined) body.pushEnabled = changes.pushEnabled;
  if (changes.notify) for (const key of NOTIFY_KEYS) body[serverNotifyKey(key)] = changes.notify[key];
  // 방해 금지: 끄면 quietTimeOff, 켜거나 시각을 바꾸면 시작 · 종료 시각을 같이 보내요
  if (changes.quietEnabled === false) body.quietTimeOff = true;
  else if (changes.quietStart && changes.quietEnd) {
    body.quietStart = toServerTime(changes.quietStart);
    body.quietEnd = toServerTime(changes.quietEnd);
  }
  if (changes.distanceUnit) body.distanceUnit = changes.distanceUnit === 'mi' ? 'MILE' : 'KM';
  if (changes.voiceGuide !== undefined) body.voiceGuide = changes.voiceGuide;
  if (changes.autoPause !== undefined) body.autoPause = changes.autoPause;
  if (changes.keepScreenOn !== undefined) body.keepScreenOn = changes.keepScreenOn;
  if (changes.shareRunLocation !== undefined) body.shareRunLocation = changes.shareRunLocation;
  return body;
}

// 앱 맨 위(_layout.tsx)에서 화면 전체를 이걸로 감싸요. signedIn: 로그인했는지 (바뀔 때 서버 설정을 받거나 처음 값으로)
export function SettingsProvider({ signedIn, children }: { signedIn: boolean; children: ReactNode }) {
  const [settings, setSettings] = useState(INITIAL);

  useEffect(() => {
    if (!signedIn) {
      setSettings(INITIAL); // 로그아웃: 처음 값으로
      return;
    }
    if (!hasToken()) return; // 계정 없이 시작: 폰 안에서만
    api<ServerSettings>('GET', '/api/members/me/settings')
      .then((s) => setSettings((prev) => ({ ...prev, ...fromServer(s) })))
      .catch(() => {}); // 못 받으면 처음 값 그대로 써요
  }, [signedIn]);

  const update = (changes: Partial<Settings>) => {
    const before = settings;
    setSettings((prev) => ({ ...prev, ...changes })); // 화면에는 바로 보여요
    const body = toServer(changes);
    if (!hasToken() || Object.keys(body).length === 0) return;
    api('PATCH', '/api/members/me/settings', body).catch(() => {
      // 저장 못 했으면 원래 값으로 돌리고 안내 (settings/_layout.tsx가 notice를 띄워요)
      setSettings({ ...before, notice: '설정을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.' });
    });
  };

  return <SettingsContext value={{ settings, update }}>{children}</SettingsContext>;
}

// 화면에서 쓰는 법: const { settings, update } = useSettings();
export function useSettings() {
  const value = use(SettingsContext);
  if (!value) throw new Error('useSettings는 SettingsProvider 안에서만 쓸 수 있어요.');
  return value;
}

// 22:00 → "22:00" 처럼 두 자리로 맞춰서 보여줘요.
export function formatTime({ hour, minute }: Time) {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}
