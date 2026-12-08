/**
 * 저장한 코스 - 코스 상세 (Figma: 저장한 코스 - 코스 상세)
 * 들어오는 곳: 내 정보 → 저장한 코스 → 코스 카드. 주소: /saved-courses/코스번호
 *
 * - 위: 뒤로 · "코스 상세" · 북마크(저장 · 저장 취소)
 * - 지도(코스 경로), 난이도 · 별점(후기 수), 이름, 지역 · 출발하는 곳, 거리 · 예상 시간 · 고도
 * - 고도: 서버에 값이 없으면 앱이 Open-Meteo로 "올라가는 높이 합"을 계산해요 (lib/elevation.ts, 못 받으면 "-")
 * - 코스 특징 + 초보 팁, 이 코스를 달린 친구(준비 중), 코스 후기(글이 있는 최근 후기 2개)
 * - 아래: [친구와 함께] → 친구 초대 시트(components/course/friend-invite-sheet.tsx), [이 코스로 달리기] → 러닝 코스 상세(그냥 완주하기 · 목표 시간 정하기)
 *   러닝 상태는 러닝 화면 묶음(run/) 안에서만 쓸 수 있어서, 거기 코스 상세로 이어 가요
 * - "이 코스를 달린 친구"는 친구 기능(팀원 담당)이 서버와 아직 이어지지 않아서 칸만 두고 준비 중 안내를 띄워요
 * 서버: GET /api/courses/{id}, GET /api/courses/{id}/reviews, POST · DELETE /api/courses/{id}/save
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BookmarkIcon, ChevronLeftIcon, ChevronRightIcon, FriendsIcon, PlayIcon, StarIcon } from '@/components/common/icons';
import { LoadState } from '@/components/common/load-state';
import { Toast } from '@/components/common/toast';
import { FriendInviteSheet } from '@/components/course/friend-invite-sheet';
import { RunMap } from '@/components/run/run-map';
import { avatarColor } from '@/constants/community';
import { Palette } from '@/constants/theme';
import { useCourse } from '@/hooks/use-courses';
import { errorMessage } from '@/lib/api';
import { fetchElevationGain } from '@/lib/elevation';
import { fetchCourseReviews, saveCourse, type CourseReview } from '@/lib/courses';

const NOT_READY = '아직 준비 중인 화면이에요';

export default function SavedCourseDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loaded = useCourse(id);
  const course = loaded.data ?? null;
  const [saved, setSaved] = useState<boolean | null>(null); // null = 서버 값 그대로
  const [reviews, setReviews] = useState<CourseReview[]>([]);
  const [notice, setNotice] = useState('');
  const [gain, setGain] = useState<number | null>(null); // 앱이 계산한 고도 (서버 값이 없을 때)
  const [inviteOpen, setInviteOpen] = useState(false); // 친구와 함께 시트

  // 고도: 서버에 없으면 경로로 계산해요 (못 받으면 "-" 그대로)
  useEffect(() => {
    if (!course || course.elevationM !== null) return;
    let cancelled = false;
    fetchElevationGain(course.id, course.route)
      .then((m) => !cancelled && setGain(m))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [course]);
  const elevation = course?.elevationM ?? gain;

  // 후기: 별점만 남긴 후기는 빼고, 글이 있는 최근 후기 2개
  useEffect(() => {
    let cancelled = false;
    fetchCourseReviews(Number(id), 10)
      .then((list) => !cancelled && setReviews(list.filter((r) => r.content).slice(0, 2)))
      .catch(() => {}); // 못 받으면 후기 칸만 비어 보여요
    return () => {
      cancelled = true;
    };
  }, [id]);

  const isSaved = saved ?? course?.saved ?? false;
  const toggleSave = async () => {
    if (!course) return;
    try {
      await saveCourse(course.id, !isSaved);
      setSaved(!isSaved);
      setNotice(isSaved ? '저장한 코스에서 뺐어요' : '저장한 코스에 담았어요');
    } catch (e) {
      setNotice(errorMessage(e));
    }
  };

  const topBar = (
    <View style={styles.topBar}>
      <Pressable style={styles.squareButton} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="뒤로가기">
        <ChevronLeftIcon color={Palette.ink} size={22} />
      </Pressable>
      <Text style={styles.topTitle}>코스 상세</Text>
      <Pressable
        style={styles.squareButton}
        onPress={toggleSave}
        disabled={!course}
        accessibilityRole="button"
        accessibilityLabel={isSaved ? '저장 취소' : '저장하기'}>
        <BookmarkIcon color={Palette.ink} size={22} filled={isSaved} />
      </Pressable>
    </View>
  );

  if (!course) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
        {topBar}
        <LoadState error={loaded.loading ? '' : loaded.error || '코스를 찾을 수 없어요.'} onRetry={loaded.retry} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      {topBar}
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]}>
        <View style={styles.map}>
          <RunMap points={[]} live={false} course={{ route: course.route, doneM: 0 }} />
          {course.shape && <Text style={styles.shapeBadge}>{course.shape === '순환' ? '출발 · 도착 같은 순환 코스' : '같은 길로 돌아오는 왕복 코스'}</Text>}
        </View>

        <View style={styles.titleBox}>
          <View style={styles.chips}>
            <Text style={styles.levelChip}>{course.level}</Text>
            <View style={styles.ratingChip}>
              <StarIcon color="#3A3F4A" fill={Palette.accent} size={12} />
              <Text style={styles.ratingText}>
                {course.rating.toFixed(1)} ({course.reviewCount})
              </Text>
            </View>
          </View>
          <Text style={styles.name}>{course.name}</Text>
          <Text style={styles.place}>{[course.region, course.place && `${course.place} 출발`].filter(Boolean).join(' · ')}</Text>
        </View>

        <View style={styles.stats}>
          <Stat title="거리" value={(course.distanceM / 1000).toFixed(1)} unit="km" />
          <Stat title="예상 시간" value={String(course.minutes)} unit="분" />
          <Stat title="고도" value={elevation === null ? '-' : `+${elevation}`} unit={elevation === null ? '' : 'm'} />
        </View>

        {(course.features.length > 0 || course.tip !== '') && (
          <View style={styles.box}>
            <Text style={styles.boxTitle}>코스 특징</Text>
            {course.features.length > 0 && (
              <View style={styles.features}>
                {course.features.map((f) => (
                  <Text key={f} style={styles.feature}>
                    {f}
                  </Text>
                ))}
              </View>
            )}
            {course.tip !== '' && <Text style={styles.tip}>초보 팁 · {course.tip}</Text>}
          </View>
        )}

        {/* 이 코스를 달린 친구: 친구 기능이 서버와 이어지면 친구 얼굴 · "○○님 외 3명이 달렸어요" · 친구 최고 기록을 넣어요 */}
        <View style={styles.box}>
          <Text style={styles.boxTitle}>이 코스를 달린 친구</Text>
          <View style={styles.friendRow}>
            <Text style={styles.friendText}>친구 기능이 준비되면 이 코스를 달린 친구와 기록이 보여요</Text>
            <Pressable style={styles.compareButton} onPress={() => setNotice(NOT_READY)} accessibilityRole="button">
              <Text style={styles.compareLabel}>기록 비교</Text>
            </Pressable>
          </View>
        </View>

        <View style={[styles.box, styles.reviewBox]}>
          <View style={styles.reviewHead}>
            <Text style={styles.boxTitle}>코스 후기 {course.reviewCount}</Text>
            <Pressable style={styles.more} onPress={() => setNotice(NOT_READY)} hitSlop={8} accessibilityRole="button">
              <Text style={styles.moreText}>후기 더보기</Text>
              <ChevronRightIcon color={Palette.muted} size={16} />
            </Pressable>
          </View>
          {reviews.length === 0 ? (
            <Text style={styles.noReview}>아직 글로 남긴 후기가 없어요</Text>
          ) : (
            reviews.map((r, i) => (
              <View key={r.reviewId} style={[styles.review, i > 0 && styles.reviewLine]}>
                <View style={[styles.avatar, { backgroundColor: avatarColor(r.member.nickname) }]}>
                  <Text style={styles.avatarText}>{r.member.nickname.slice(0, 1)}</Text>
                </View>
                <View style={styles.reviewBody}>
                  <View style={styles.reviewTop}>
                    <Text style={styles.reviewName}>{r.member.nickname}</Text>
                    <View style={styles.stars}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <StarIcon key={n} color={Palette.ink} fill={n <= r.rating ? Palette.accent : 'none'} size={12} />
                      ))}
                    </View>
                  </View>
                  <Text style={styles.reviewText}>{r.content}</Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <View style={[styles.cta, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable style={[styles.ctaButton, styles.ctaDark]} onPress={() => setInviteOpen(true)} accessibilityRole="button">
          <FriendsIcon color="#FFFFFF" size={20} />
          <Text style={styles.ctaDarkLabel}>친구와 함께</Text>
        </Pressable>
        <Pressable
          style={[styles.ctaButton, styles.ctaMain]}
          onPress={() => router.push({ pathname: '/run/course-detail', params: { id: String(course.id) } })}
          accessibilityRole="button">
          <PlayIcon color={Palette.ink} size={16} />
          <Text style={styles.ctaMainLabel}>이 코스로 달리기</Text>
        </Pressable>
      </View>
      <Toast message={notice} onHide={() => setNotice('')} bottom={insets.bottom + 100} />
      <FriendInviteSheet
        visible={inviteOpen}
        onClose={() => setInviteOpen(false)}
        course={{ id: course.id, name: course.name, distanceKm: (course.distanceM / 1000).toFixed(1), startPlace: course.place }}
      />
    </View>
  );
}

/** 거리 · 예상 시간 · 고도 작은 카드 */
function Stat({ title, value, unit }: { title: string; value: string; unit: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statTitle}>{title}</Text>
      <View style={styles.statRow}>
        <Text style={styles.statValue}>{value}</Text>
        {unit !== '' && <Text style={styles.statUnit}>{unit}</Text>}
      </View>
    </View>
  );
}

// Figma 크기 · 색 그대로
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  // 뒤로가기 · 북마크: 다른 화면처럼 테두리 없는 아이콘 (누르는 자리는 44로 넉넉하게)
  squareButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  content: {
    gap: 16,
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  map: {
    overflow: 'hidden',
    borderRadius: 20,
  },
  shapeBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    overflow: 'hidden',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 12,
    fontSize: 11,
    fontWeight: '700',
    color: Palette.ink,
    backgroundColor: '#FFFFFF',
  },
  titleBox: {
    gap: 6,
  },
  chips: {
    flexDirection: 'row',
    gap: 6,
  },
  levelChip: {
    overflow: 'hidden',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 7,
    fontSize: 12,
    fontWeight: '700',
    color: '#2F6B1E',
    backgroundColor: '#D8EFCD',
  },
  ratingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 7,
    backgroundColor: '#ECEEF1',
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#3A3F4A',
  },
  name: {
    fontSize: 24,
    fontWeight: '900',
    color: Palette.ink,
  },
  place: {
    fontSize: 13,
    color: Palette.muted,
  },
  stats: {
    flexDirection: 'row',
    gap: 8,
  },
  stat: {
    flex: 1,
    gap: 4,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: '#FFFFFF',
  },
  statTitle: {
    fontSize: 12,
    color: Palette.muted,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '900',
    color: Palette.ink,
  },
  statUnit: {
    fontSize: 12,
    fontWeight: '500',
    color: Palette.muted,
  },
  box: {
    gap: 12,
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  boxTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  features: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  feature: {
    overflow: 'hidden',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Palette.border,
    fontSize: 13,
    fontWeight: '500',
    color: '#3A3F4A',
    backgroundColor: '#FFFFFF',
  },
  tip: {
    overflow: 'hidden',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    fontSize: 12,
    fontWeight: '500',
    color: Palette.ink,
    backgroundColor: '#F3FFB0',
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  friendText: {
    flex: 1,
    fontSize: 13,
    color: Palette.hint,
  },
  compareButton: {
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: Palette.ink,
  },
  compareLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  reviewBox: {
    gap: 4,
    paddingBottom: 8,
  },
  reviewHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 4,
  },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  moreText: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.muted,
  },
  noReview: {
    paddingVertical: 12,
    fontSize: 13,
    color: Palette.hint,
  },
  review: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 12,
  },
  reviewLine: {
    borderTopWidth: 1,
    borderTopColor: '#ECEEF1',
  },
  avatar: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  reviewBody: {
    flex: 1,
    gap: 4,
  },
  reviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  reviewName: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
  },
  stars: {
    flexDirection: 'row',
    gap: 1,
  },
  reviewText: {
    fontSize: 13,
    lineHeight: 16,
    color: '#3A3F4A',
  },
  cta: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    backgroundColor: '#FFFFFF',
  },
  ctaButton: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 16,
  },
  ctaDark: {
    paddingHorizontal: 18,
    backgroundColor: Palette.ink,
  },
  ctaDarkLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  ctaMain: {
    flex: 1,
    gap: 8,
    backgroundColor: Palette.accent,
  },
  ctaMainLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
});
