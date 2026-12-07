/**
 * 알림 (Figma: 알림 / 전체, 알림 / 친구 · 크루 · 커뮤니티)
 * 들어오는 곳: 홈 오른쪽 위 종 버튼 (계정 없이 들어오면 로그인 시트가 떠서 여기로 못 와요)
 *
 * - 오른쪽 위 "모두 읽음": 안 읽은 빨간 점을 모두 지워요 (PATCH /api/notifications/read-all)
 * - 카테고리: 전체 · 친구 · 크루 · 커뮤니티 (러닝 알림은 없어요)
 * - 묶음: 오늘 · 이번 주 · 이전. 문장 · 좋아요 묶기 · 시간 계산은 lib/notifications.ts
 * - 알림을 누르면 읽음으로 바뀌어요. 커뮤니티 알림(댓글 · 좋아요)은 그 글로 가고,
 *   친구 · 크루 알림은 팀원 화면이라 아직 "아직 준비 중인 화면이에요" 안내만 떠요
 * - 알림 안 버튼(수락 · 거절 · 참여하기 · 참석하기)도 같은 이유로 아직 안내만 떠요 (12/07 결정)
 */
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ComponentType } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BoltIcon, CommunityIcon, FlagIcon, HeartIcon, ProfileIcon } from '@/components/common/icons';
import { ScreenHeader } from '@/components/common/screen-header';
import { Toast } from '@/components/common/toast';
import { Palette } from '@/constants/theme';
import { errorMessage } from '@/lib/api';
import {
  CATEGORIES,
  fetchNotifications,
  markAllRead,
  markRead,
  sectionOf,
  timeAgo,
  toRows,
  type Category,
  type NotiRow,
  type NotiType,
} from '@/lib/notifications';

const NOT_READY = '아직 준비 중인 화면이에요';
const SECTIONS = ['오늘', '이번 주', '이전'] as const;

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
};

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<NotiRow[] | null>(null); // null = 받는 중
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

  const open = (row: NotiRow) => {
    if (!row.read) {
      setRows((list) => list && list.map((r) => (r === row ? { ...r, read: true } : r)));
      markRead(row.ids).catch(() => {}); // 못 바꿔도 다음에 다시 받을 때 빨간 점이 보일 뿐이라 넘어가요
    }
    if (row.category === 'community' && row.targetId !== null) {
      router.push({ pathname: '/posts/[id]', params: { id: String(row.targetId) } });
    } else {
      setNotice(NOT_READY);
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
                  <Row key={row.ids[0]} row={row} first={i === 0} onPress={() => open(row)} onButton={() => setNotice(NOT_READY)} />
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

/** 알림 한 줄: 아이콘 · 굵은 문장 · 설명 · 시간 · 버튼, 안 읽었으면 오른쪽 위 빨간 점 */
function Row({ row, first, onPress, onButton }: { row: NotiRow; first: boolean; onPress: () => void; onButton: () => void }) {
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
        {row.buttons.length > 0 && (
          <View style={styles.buttons}>
            {row.buttons.map((label, i) => (
              <Pressable key={label} style={[styles.button, i > 0 && styles.buttonLine]} onPress={onButton} accessibilityRole="button">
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
