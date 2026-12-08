/**
 * 알림 (Figma: 알림 / 전체, 알림 / 친구 · 크루 · 커뮤니티)
 * 들어오는 곳: 홈 오른쪽 위 종 버튼 (계정 없이 들어오면 로그인 시트가 떠서 여기로 못 와요)
 *
 * - 오른쪽 위 "모두 읽음": 안 읽은 빨간 점을 모두 지워요 (PATCH /api/notifications/read-all)
 * - 카테고리: 전체 · 친구 · 크루 · 커뮤니티 (러닝 알림은 없어요)
 * - 묶음: 오늘 · 이번 주 · 이전. 문장 · 좋아요 묶기 · 시간 계산은 lib/notifications.ts
 * - 알림을 누르면 읽음으로 바뀌어요. 커뮤니티 알림(댓글 · 좋아요)은 그 글로, 친구 알림은 친구 탭, 크루 알림은 크루 탭으로 가요
 * - 알림 안 버튼은 서버에 바로 답해요: 친구 요청 수락 · 거절, 같이 달리기 참여하기 · 거절, 크루 모임 참석하기
 *   이미 답한 요청 · 약속, 이미 참석한 모임(친구 · 크루 탭에서 답한 것 포함)에는 버튼이 안 보여요
 */
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState, type ComponentType } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BoltIcon, CommunityIcon, FlagIcon, HeartIcon, ProfileIcon, TrophyIcon } from '@/components/common/icons';
import { ScreenHeader } from '@/components/common/screen-header';
import { Toast } from '@/components/common/toast';
import { requestFriendFocus } from '@/components/home/friend-markers';
import { Palette } from '@/constants/theme';
import { errorMessage } from '@/lib/api';
import { setAttendance } from '@/lib/crews';
import { fetchFriendLocations } from '@/lib/live-location';
import { acceptFriendRequest, acceptRunInvite, rejectFriendRequest, rejectRunInvite } from '@/lib/friends';
import {
  canAnswer,
  CATEGORIES,
  fetchNotifications,
  fetchOpenTargets,
  markAllRead,
  markRead,
  sectionOf,
  timeAgo,
  toRows,
  type Category,
  type NotiRow,
  type NotiType,
  type OpenTargets,
} from '@/lib/notifications';

const SECTIONS = ['오늘', '이번 주', '이전'] as const;
const NO_OPEN: OpenTargets = { friendRequests: [], invites: [], meetups: [], requesters: {} };

// 크루 공지 알림이 공지 번호를 가리키기 시작한 날. 그 전 알림은 크루 번호를 가리켜서 공지 상세를 열 수 없어요 (크루 탭으로 보내요)
const NOTICE_LINK_FROM = new Date('2026-12-09T00:00:00').getTime();

/** 알림 안 버튼 → 서버 요청(알림이 가리키는 번호로) + 끝나면 띄울 안내. 문구는 친구 · 크루 탭과 맞췄어요 */
const ANSWERS: Record<string, { call: (id: number) => Promise<unknown>; done: string }> = {
  'FRIEND_REQUEST 수락': { call: acceptFriendRequest, done: '친구 요청을 수락했어요' },
  'FRIEND_REQUEST 거절': { call: rejectFriendRequest, done: '요청을 거절했어요' },
  'RUN_INVITE 참여하기': { call: acceptRunInvite, done: '약속을 수락했어요' },
  'RUN_INVITE 거절': { call: rejectRunInvite, done: '약속을 거절했어요' },
  'CREW_MEETUP 참석하기': { call: (id) => setAttendance(id, true), done: '참석으로 표시했어요' },
};

/** 알림 종류별 아이콘 (Figma: 검은 동그라미 안 노란 선 아이콘) */
const ICON: Record<NotiType, ComponentType<{ color: string; size?: number }>> = {
  FRIEND_REQUEST: ProfileIcon,
  FRIEND_ACCEPTED: ProfileIcon,
  RUN_INVITE: BoltIcon,
  RUN_INVITE_ACCEPTED: BoltIcon,
  CREW_JOIN_REQUEST: FlagIcon,
  CREW_APPROVED: FlagIcon,
  CREW_NOTICE: FlagIcon,
  CREW_MEETUP: FlagIcon,
  COMMENT: CommunityIcon,
  LIKE: HeartIcon,
  HOT_POST: TrophyIcon,
  FRIEND_RUN_START: BoltIcon,
};

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<NotiRow[] | null>(null); // null = 받는 중
  const [open, setOpen] = useState<OpenTargets>(NO_OPEN); // 아직 답하지 않은 요청 · 약속 · 모임
  const [answered, setAnswered] = useState<number[]>([]); // 이 화면에서 버튼으로 답한 알림 (버튼을 바로 숨겨요)
  const [busy, setBusy] = useState(false); // 버튼을 두 번 누르지 않게
  const [filter, setFilter] = useState<Category | 'all'>('all');
  const [notice, setNotice] = useState('');

  // 화면이 보일 때마다 새로 받아요 (글을 보고 돌아왔을 때 등)
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      fetchNotifications()
        .then((list) => !cancelled && setRows(toRows(list)))
        .catch((e) => {
          if (cancelled) return;
          setRows([]);
          setNotice(`알림을 불러오지 못했어요. ${errorMessage(e)}`);
        });
      // 못 받으면 버튼만 안 보여요 (알림 목록은 그대로)
      fetchOpenTargets()
        .then((o) => !cancelled && setOpen(o))
        .catch(() => !cancelled && setOpen(NO_OPEN));
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const readAll = async () => {
    if (!rows?.some((r) => !r.read)) return;
    try {
      await markAllRead();
      setRows((list) => list && list.map((r) => ({ ...r, read: true })));
    } catch (e) {
      setNotice(errorMessage(e));
    }
  };

  const read = (row: NotiRow) => {
    if (row.read) return;
    setRows((list) => list && list.map((r) => (r.ids[0] === row.ids[0] ? { ...r, read: true } : r)));
    markRead(row.ids).catch(() => {}); // 못 바꿔도 다음에 다시 받을 때 빨간 점이 보일 뿐이라 넘어가요
  };

  /**
   * 알림을 누르면 그 알림이 말하는 곳까지 바로 가요.
   * - 커뮤니티 → 그 글
   * - 크루 모임 → 그 모임 상세, 크루 공지 → 그 공지 상세
   * - 친구 요청(아직 답하지 않은 것) → 요청을 보낸 사람 프로필
   * - 친구가 달리기 시작 → 홈 지도의 그 친구 위치 (이미 다 달렸으면 안내만)
   * - 그 밖의 친구 알림 → 친구 탭, 크루 알림 → 크루 탭
   */
  const openRow = async (row: NotiRow) => {
    read(row);
    const id = row.targetId;
    if (row.category === 'community') {
      if (id !== null) router.push({ pathname: '/posts/[id]', params: { id: String(id) } });
    } else if (row.type === 'CREW_MEETUP' && id !== null) {
      router.push(`/crew/meetup/${id}` as Href);
    } else if (row.type === 'CREW_NOTICE' && id !== null && new Date(row.createdAt).getTime() >= NOTICE_LINK_FROM) {
      router.push(`/crew/notice/${id}` as Href);
    } else if (row.type === 'FRIEND_REQUEST' && id !== null && open.requesters[id] != null) {
      router.push(`/member/${open.requesters[id]}` as Href);
    } else if (row.type === 'FRIEND_RUN_START' && id !== null) {
      // 알림이 가리키는 번호는 달리기 시작한 친구의 회원 번호예요. 지금도 달리는 중이면 위치를 받아 홈 지도로 가요
      const running = await fetchFriendLocations()
        .then((list) => list.find((f) => f.memberId === id))
        .catch(() => undefined);
      if (!running) {
        setNotice('지금은 달리고 있지 않아요');
        return;
      }
      requestFriendFocus({ lat: running.lat, lng: running.lng });
      router.dismissTo('/');
    } else {
      // navigate는 탭을 하나 더 쌓아서, 알림 화면을 닫고 아래에 있는 탭으로 가요
      router.dismissTo(row.category === 'friend' ? '/friends' : '/crew');
    }
  };

  /** 알림 안 버튼: 서버에 답하고, 되면 버튼을 숨기고 안내를 띄워요 */
  const answer = async (row: NotiRow, label: string) => {
    const action = ANSWERS[`${row.type} ${label}`];
    if (!action || row.targetId === null || busy) return;
    setBusy(true);
    try {
      await action.call(row.targetId);
      setAnswered((ids) => [...ids, row.ids[0]]);
      read(row);
      setNotice(action.done);
    } catch (e) {
      setNotice(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const shown = (rows ?? []).filter((r) => filter === 'all' || r.category === filter);

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="알림"
        right={
          <Pressable onPress={readAll} hitSlop={8} accessibilityRole="button">
            <Text style={styles.readAll} numberOfLines={1}>
              모두 읽음
            </Text>
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {CATEGORIES.map((c) => (
            <Pressable
              key={c.key}
              style={[styles.chip, filter === c.key && styles.chipOn]}
              onPress={() => setFilter(c.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: filter === c.key }}>
              <Text style={[styles.chipLabel, filter === c.key && styles.chipLabelOn]}>{c.label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {rows !== null && shown.length === 0 && <Text style={styles.empty}>알림이 없어요</Text>}

        {SECTIONS.map((section) => {
          const list = shown.filter((r) => sectionOf(r.createdAt) === section);
          if (list.length === 0) return null;
          return (
            <View key={section} style={styles.section}>
              <Text style={styles.sectionLabel}>{section}</Text>
              <View style={styles.box}>
                {list.map((row, i) => (
                  <Row
                    key={row.ids[0]}
                    row={row}
                    buttons={canAnswer(row, open) && !answered.includes(row.ids[0]) ? row.buttons : []}
                    first={i === 0}
                    onPress={() => openRow(row)}
                    onButton={(label) => answer(row, label)}
                  />
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>
      <Toast message={notice} onHide={() => setNotice('')} />
    </View>
  );
}

/** 알림 한 줄: 아이콘 · 굵은 문장 · 설명 · 시간 · 버튼(아직 답하지 않은 것만), 안 읽었으면 오른쪽 위 빨간 점 */
function Row({
  row,
  buttons,
  first,
  onPress,
  onButton,
}: {
  row: NotiRow;
  buttons: string[];
  first: boolean;
  onPress: () => void;
  onButton: (label: string) => void;
}) {
  const Icon = ICON[row.type];
  return (
    <Pressable style={[styles.row, !first && styles.rowLine]} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${row.title}${row.read ? '' : ', 안 읽음'}`}>
      <View style={styles.icon}>
        <Icon color={Palette.accent} size={20} />
      </View>
      <View style={styles.body}>
        <Text style={styles.title}>{row.title}</Text>
        {row.desc !== '' && (
          <Text style={styles.desc} numberOfLines={1}>
            {row.desc}
          </Text>
        )}
        <Text style={styles.time}>{timeAgo(row.createdAt)}</Text>
        {buttons.length > 0 && (
          <View style={styles.buttons}>
            {buttons.map((label, i) => (
              <Pressable key={label} style={[styles.button, i > 0 && styles.buttonLine]} onPress={() => onButton(label)} accessibilityRole="button">
                <Text style={[styles.buttonLabel, i > 0 && styles.buttonLabelLine]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
      {!row.read && <View style={styles.dot} />}
    </Pressable>
  );
}

// Figma 크기 · 색 그대로
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  readAll: {
    minWidth: 60, // 공용 헤더 오른쪽 칸이 좁아서 두 줄로 꺾이지 않게 (왼쪽으로 조금 넘쳐요)
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '500',
    color: Palette.muted,
  },
  content: {
    gap: 14,
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  chips: {
    gap: 8,
  },
  chip: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  chipOn: {
    borderColor: Palette.ink,
    backgroundColor: Palette.ink,
  },
  chipLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.muted,
  },
  chipLabelOn: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  empty: {
    paddingTop: 60,
    textAlign: 'center',
    fontSize: 14,
    color: Palette.hint,
  },
  section: {
    gap: 14,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.hint,
  },
  box: {
    overflow: 'hidden',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  rowLine: {
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  icon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: Palette.ink,
  },
  body: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  desc: {
    fontSize: 13,
    color: Palette.muted,
  },
  time: {
    fontSize: 12,
    fontWeight: '500',
    color: Palette.hint,
  },
  buttons: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 6,
  },
  button: {
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Palette.ink,
    backgroundColor: Palette.ink,
  },
  buttonLine: {
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  buttonLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  buttonLabelLine: {
    color: Palette.ink,
  },
  dot: {
    width: 7,
    height: 7,
    marginTop: 4,
    borderRadius: 4,
    backgroundColor: Palette.alert,
  },
});
