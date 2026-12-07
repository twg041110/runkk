/**
 * 저장한 코스 (Figma: 저장한 코스, 저장한 코스 - 저장 취소, 저장한 코스 / 빈 화면)
 * 들어오는 곳: 내 정보 → 저장한 코스 (계정 없이는 로그인 시트)
 *
 * - "N개의 코스" + 코스 카드(작은 경로 그림 · 이름 · 거리 · 난이도 · 예상 시간 · 첫 번째 특징 태그)
 * - 카드를 누르면 저장한 코스 상세(saved-courses/[id].tsx)
 * - 오른쪽 노란 북마크를 누르면 저장 취소: 카드는 이 화면을 나갈 때까지 빈 북마크로 남고,
 *   아래에 "저장한 코스에서 뺐어요 · 되돌리기" 바가 떠요 (되돌리기 = 다시 저장)
 * - 저장한 코스가 없으면 빈 화면 + "코스 둘러보기"(러닝 시작 → 코스 정하기 목록)
 * 코스 저장은 러닝 시작 → 코스 정하기 → 코스 상세 오른쪽 위 북마크에서 해요.
 * 서버: GET /api/courses/saved, POST · DELETE /api/courses/{id}/save (lib/courses.ts)
 */
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { BookmarkIcon } from '@/components/common/icons';
import { ScreenHeader } from '@/components/common/screen-header';
import { Toast } from '@/components/common/toast';
import { Palette } from '@/constants/theme';
import { errorMessage } from '@/lib/api';
import { fetchSavedCourses, saveCourse, type Course } from '@/lib/courses';

const UNDO_MS = 4000; // 되돌리기 바가 떠 있는 시간

export default function SavedCoursesScreen() {
  const insets = useSafeAreaInsets();
  const [courses, setCourses] = useState<Course[] | null>(null); // null = 받는 중
  const [unsaved, setUnsaved] = useState<number[]>([]); // 이 화면에서 저장 취소한 코스 번호 (나가기 전까지 카드는 남아요)
  const [undo, setUndo] = useState<Course | null>(null); // 되돌리기 바에 보일 코스
  const [notice, setNotice] = useState('');

  // 화면이 보일 때마다 새로 받아요 (상세에서 저장을 바꾸고 돌아왔을 때 등)
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      fetchSavedCourses()
        .then((list) => {
          if (cancelled) return;
          setCourses(list);
          setUnsaved([]);
        })
        .catch((e) => {
          if (cancelled) return;
          setCourses([]);
          setNotice(`저장한 코스를 불러오지 못했어요. ${errorMessage(e)}`);
        });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  // 되돌리기 바는 4초 뒤에 사라져요
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  /** 북마크: 저장돼 있으면 저장 취소, 취소한 코스면 다시 저장 */
  const toggle = async (course: Course) => {
    const save = unsaved.includes(course.id);
    try {
      await saveCourse(course.id, save);
      setUnsaved((ids) => (save ? ids.filter((id) => id !== course.id) : [...ids, course.id]));
      setUndo(save ? null : course);
    } catch (e) {
      setNotice(errorMessage(e));
    }
  };

  const savedCount = (courses ?? []).filter((c) => !unsaved.includes(c.id)).length;

  return (
    <View style={styles.screen}>
      <ScreenHeader title="저장한 코스" />
      {courses !== null && courses.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <BookmarkIcon color={Palette.muted} size={22} />
          </View>
          <Text style={styles.emptyTitle}>저장한 코스가 없어요</Text>
          <Text style={styles.emptyText}>{'마음에 드는 코스를 저장하면\n여기에 모여요'}</Text>
          <Pressable style={styles.emptyButton} onPress={() => router.push('/run/course')} accessibilityRole="button">
            <Text style={styles.emptyButtonLabel}>코스 둘러보기</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 96 }]}>
          {courses !== null && <Text style={styles.count}>{savedCount}개의 코스</Text>}
          {(courses ?? []).map((c) => {
            const saved = !unsaved.includes(c.id);
            return (
              <Pressable
                key={c.id}
                style={styles.card}
                onPress={() => router.push({ pathname: '/saved-courses/[id]', params: { id: String(c.id) } })}
                accessibilityRole="button"
                accessibilityLabel={c.name}>
                <RouteThumb course={c} />
                <View style={styles.info}>
                  <Text style={styles.name} numberOfLines={1}>
                    {c.name}
                  </Text>
                  <Text style={styles.meta}>
                    {(c.distanceM / 1000).toFixed(1)}km · {c.level} · 약 {c.minutes}분
                  </Text>
                  {c.features[0] && <Text style={styles.tag}>{c.features[0]}</Text>}
                </View>
                <Pressable
                  onPress={() => toggle(c)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={saved ? '저장 취소' : '다시 저장'}>
                  <BookmarkIcon color={Palette.ink} size={22} filled={saved} />
                </Pressable>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {/* 저장 취소 바 (Figma: 저장한 코스 - 저장 취소) */}
      {undo && (
        <View style={[styles.undoBar, { bottom: insets.bottom + 24 }]}>
          <Text style={styles.undoText}>저장한 코스에서 뺐어요</Text>
          <Pressable onPress={() => toggle(undo)} hitSlop={10} accessibilityRole="button">
            <Text style={styles.undoAction}>되돌리기</Text>
          </Pressable>
        </View>
      )}
      <Toast message={notice} onHide={() => setNotice('')} />
    </View>
  );
}

/** 카드 왼쪽 작은 경로 그림: 코스 모양을 상자에 맞춰 그리고, 끝에 노란 점 */
function RouteThumb({ course }: { course: Course }) {
  const SIZE = 72;
  const PAD = 14;
  const lats = course.route.map((p) => p.lat);
  const lngs = course.route.map((p) => p.lng);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  // 가로 · 세로 비율은 지키고 긴 쪽을 상자에 맞춰요 (경도 1도는 위도에 따라 짧아져서 cos로 맞춰요)
  const kx = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const w = (maxLng - minLng) * kx || 1e-9;
  const h = maxLat - minLat || 1e-9;
  const scale = (SIZE - PAD * 2) / Math.max(w, h);
  const pts = course.route.map((p) => ({
    x: SIZE / 2 + ((p.lng - (minLng + maxLng) / 2) * kx) * scale,
    y: SIZE / 2 - (p.lat - (minLat + maxLat) / 2) * scale,
  }));
  const end = pts[pts.length - 1];
  return (
    <View style={styles.thumb}>
      <Svg width={SIZE} height={SIZE}>
        <Polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={Palette.ink} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx={end.x} cy={end.y} r={4} fill={Palette.accent} stroke={Palette.ink} strokeWidth={1.5} />
      </Svg>
    </View>
  );
}

// Figma 크기 · 색 그대로
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    gap: 12,
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  count: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.hint,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  thumb: {
    width: 72,
    height: 72,
    overflow: 'hidden',
    borderRadius: 12,
    backgroundColor: Palette.border,
  },
  info: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 4,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  meta: {
    fontSize: 13,
    color: Palette.muted,
  },
  tag: {
    overflow: 'hidden',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 999,
    fontSize: 11,
    fontWeight: '700',
    color: Palette.muted,
    backgroundColor: Palette.background,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingBottom: 80,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    marginBottom: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 32,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Palette.ink,
  },
  emptyText: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: Palette.muted,
  },
  emptyButton: {
    marginTop: 16,
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 999,
    backgroundColor: Palette.ink,
  },
  emptyButtonLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  undoBar: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: Palette.ink,
  },
  undoText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  undoAction: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.accent,
  },
});
