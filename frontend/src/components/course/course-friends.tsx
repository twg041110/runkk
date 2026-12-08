/**
 * 저장한 코스 상세: "이 코스를 달린 친구" 칸의 내용
 *
 * 내 친구가 이 코스로 달린 기록을 친구마다 한 줄로 보여 줘요.
 *   프로필 · 닉네임 · "3번 달림 · 12월 5일"            최고 23:00 (5'45"/km)
 * 최고 기록은 끝까지 달린(완주) 기록 중 가장 빠른 시간이에요. 완주한 적이 없으면 "완주 기록 없음".
 * 달린 친구가 없으면 안내 한 줄만 보여요.
 */
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/theme';
import { fetchCourseFriendRuns, type CourseFriendRun } from '@/lib/course-friends';
import { serverPhotoUrl } from '@/lib/photos';

/** 1380초 → "23:00", 3725초 → "1:02:05" */
function timeLabel(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** "2026-12-05T07:00:00" → "12월 5일" */
function dayLabel(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

export function CourseFriends({ courseId }: { courseId: number }) {
  // null = 받는 중, 'error' = 못 받음
  const [friends, setFriends] = useState<CourseFriendRun[] | 'error' | null>(null);

  useEffect(() => {
    let alive = true; // 화면을 떠난 뒤에 도착한 결과는 버려요
    fetchCourseFriendRuns(courseId)
      .then((list) => alive && setFriends(list))
      .catch(() => alive && setFriends('error'));
    return () => {
      alive = false;
    };
  }, [courseId]);

  if (friends === null) return <Text style={styles.hint}>친구 기록을 불러오는 중이에요</Text>;
  if (friends === 'error') return <Text style={styles.hint}>친구 기록을 불러오지 못했어요</Text>;
  if (friends.length === 0) return <Text style={styles.hint}>아직 이 코스를 달린 친구가 없어요</Text>;

  return (
    <View style={styles.list}>
      {friends.map((f) => (
        <View key={f.memberId} style={styles.row}>
          <View style={styles.avatar}>
            {f.profileImageUrl ? (
              <Image source={serverPhotoUrl(f.profileImageUrl)} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : (
              <Text style={styles.avatarText}>{f.nickname.slice(0, 1)}</Text>
            )}
          </View>
          <View style={styles.texts}>
            <Text style={styles.name} numberOfLines={1}>
              {f.nickname}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              {f.runCount}번 달림 · {dayLabel(f.lastRunAt)}
            </Text>
          </View>
          {f.bestDurationSec !== null ? (
            <View style={styles.best}>
              <Text style={styles.bestTime}>최고 {timeLabel(f.bestDurationSec)}</Text>
              {f.bestPaceSec !== null && (
                <Text style={styles.sub}>
                  {Math.floor(f.bestPaceSec / 60)}&apos;{String(f.bestPaceSec % 60).padStart(2, '0')}&quot;/km
                </Text>
              )}
            </View>
          ) : (
            <Text style={styles.sub}>완주 기록 없음</Text>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  hint: {
    fontSize: 13,
    color: Palette.hint,
  },
  list: {
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: '#FCE3C3',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  sub: {
    fontSize: 12,
    color: Palette.hint,
    fontVariant: ['tabular-nums'],
  },
  best: {
    alignItems: 'flex-end',
    gap: 2,
  },
  bestTime: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
    fontVariant: ['tabular-nums'],
  },
});
