/**
 * 코스 상세 (Figma: 저장한 코스 - 코스 상세). 코스 정보를 보는 화면은 이거 하나예요
 * 들어오는 곳: 코스 추천 탭의 코스 · 추천 코스 · AI 추천, 내 정보 → 저장한 코스, 일정 상세의 코스 칸. 주소: /saved-courses/코스번호
 * (예전에는 코스 추천 탭이 따로 상세 시트를 띄웠어요. 시트에 있던 후기 쓰기 · 내 코스 지우기를 이 화면으로 옮겼어요)
 *
 * - 경로 없이 등록한 코스: 지도 대신 안내가 보이고 [이 코스로 달리기]가 없어요
 * - 후기 쓰기: 한 코스에 한 번 (components/course/review-write-sheet.tsx). 내 후기 지우기는 코스 후기 화면에서
 * - 내가 등록한 코스면 맨 아래 "코스 지우기" (한 번 더 확인)
 * - 저장 · 후기 쓰기는 로그인이 필요해요 (계정 없이는 로그인 시트)
 *
 * - 위: 뒤로 · "코스 상세" · 북마크(저장 · 저장 취소)
 * - 지도(코스 경로), 난이도 · 별점(후기 수), 이름, 지역 · 출발하는 곳, 거리 · 예상 시간 · 고도
 * - 고도: 서버에 값이 없으면 앱이 Open-Meteo로 "올라가는 높이 합"을 계산해요 (lib/elevation.ts, 못 받으면 "-")
 * - 코스 특징 + 초보 팁, 이 코스를 달린 친구(친구별 횟수 · 최근 날짜 · 최고 기록), 코스 후기(글이 있는 최근 후기 2개)
 * - 후기 더보기 → 코스 후기 화면 (app/course-reviews/[id].tsx)
 * - 아래: [친구와 함께] · [이 코스로 달리기] (components/course/course-cta.tsx, 코스 후기 화면과 같이 써요)
 * - "이 코스를 달린 친구"는 서버 GET /api/courses/{id}/friend-runs로 받아요 (components/course/course-friends.tsx)
 * 서버: GET /api/courses/{id}, GET /api/courses/{id}/reviews, POST · DELETE /api/courses/{id}/save
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BookmarkIcon, ChevronLeftIcon, ChevronRightIcon, StarIcon } from '@/components/common/icons';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { LoadState } from '@/components/common/load-state';
import { useLoginGate } from '@/components/common/login-sheet';
import { Toast } from '@/components/common/toast';
import { CourseCta } from '@/components/course/course-cta';
import { CourseFriends } from '@/components/course/course-friends';
import { ReviewWriteSheet } from '@/components/course/review-write-sheet';
import { RunMap } from '@/components/run/run-map';
import { avatarColor } from '@/constants/community';
import { Palette } from '@/constants/theme';
import { useCourseInfo } from '@/hooks/use-courses';
import { errorMessage, hasToken } from '@/lib/api';
import { removeCourse } from '@/lib/course-tab';
import { fetchElevationGain } from '@/lib/elevation';
import { fetchCourseReviews, saveCourse, setCourseNotice, type CourseReview } from '@/lib/courses';

export default function SavedCourseDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loaded = useCourseInfo(id);
  const gate = useLoginGate();
  const course = loaded.data ?? null;
  const [saved, setSaved] = useState<boolean | null>(null); // null = 서버 값 그대로
  const [reviews, setReviews] = useState<CourseReview[]>([]);
  const [notice, setNotice] = useState('');
  const [gain, setGain] = useState<number | null>(null); // 앱이 계산한 고도 (서버 값이 없을 때)
  const [writeOpen, setWriteOpen] = useState(false); // 후기 쓰기 시트
  const [reviewTries, setReviewTries] = useState(0); // 후기를 쓰면 1 늘어서 후기를 다시 받아요
  const [wrote, setWrote] = useState(false); // 방금 후기를 썼는지 (서버 값을 다시 받기 전에도 "후기 쓰기"를 숨겨요)
  const [confirmDelete, setConfirmDelete] = useState(false); // 코스 지우기 확인 창

  // 고도: 서버에 없으면 경로로 계산해요 (못 받으면 "-" 그대로)
  useEffect(() => {
    if (!course || course.elevationM !== null || course.route.length < 2) return;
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
  }, [id, reviewTries]);

  const isSaved = saved ?? course?.saved ?? false;
  const toggleSave = async () => {
    if (!course || !gate.check()) return;
    try {
      await saveCourse(course.id, !isSaved);
      setSaved(!isSaved);
      setNotice(isSaved ? '저장한 코스에서 뺐어요' : '저장한 코스에 담았어요');
    } catch (e) {
      setNotice(errorMessage(e));
    }
  };

  // 내가 등록한 코스 지우기 → 이전 화면으로 돌아가요 (코스 추천 탭이 안내를 띄워요)
  const deleteCourse = async () => {
    setConfirmDelete(false);
    if (!course) return;
    try {
      await removeCourse(course.id);
      setCourseNotice(`"${course.name}" 코스를 지웠어요`);
      router.back();
    } catch (e) {
      setNotice(errorMessage(e));
    }
  };

  const hasRoute = (course?.route.length ?? 0) >= 2;
  const reviewed = wrote || (course?.reviewed ?? false);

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
        {hasRoute ? (
          <View style={styles.map}>
            <RunMap points={[]} live={false} course={{ route: course.route, doneM: 0 }} />
            {course.shape && <Text style={styles.shapeBadge}>{course.shape === '순환' ? '출발 · 도착 같은 순환 코스' : '같은 길로 돌아오는 왕복 코스'}</Text>}
          </View>
        ) : (
          <Text style={styles.noRoute}>지도 경로 없이 등록된 코스예요. 길을 따라 달리는 안내는 할 수 없어요.</Text>
        )}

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
          {course.description !== '' && <Text style={styles.description}>{course.description}</Text>}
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

        {/* 이 코스를 달린 친구: 내 친구가 이 코스로 달린 횟수 · 최근 날짜 · 최고 기록 (components/course/course-friends.tsx) */}
        <View style={styles.box}>
          <Text style={styles.boxTitle}>이 코스를 달린 친구</Text>
          <CourseFriends courseId={Number(id)} />
        </View>

        <View style={[styles.box, styles.reviewBox]}>
          <View style={styles.reviewHead}>
            <Text style={styles.boxTitle}>코스 후기 {course.reviewCount}</Text>
            <Pressable
              style={styles.more}
              onPress={() => router.push({ pathname: '/course-reviews/[id]', params: { id: String(course.id) } })}
              hitSlop={8}
              accessibilityRole="button">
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
          {/* 후기 쓰기: 한 코스에 한 번만. 이미 썼으면 지우는 곳을 알려 줘요 */}
          {reviewed ? (
            <Text style={styles.noReview}>이미 후기를 남겼어요. "후기 더보기"에서 내 후기를 지우면 다시 쓸 수 있어요.</Text>
          ) : (
            <Pressable style={styles.writeButton} onPress={() => gate.check() && setWriteOpen(true)} accessibilityRole="button">
              <Text style={styles.writeLabel}>후기 쓰기</Text>
            </Pressable>
          )}
        </View>

        {/* 내가 등록한 코스만 지울 수 있어요 */}
        {course.mine && hasToken() && (
          <Pressable style={styles.deleteLink} onPress={() => setConfirmDelete(true)} hitSlop={8} accessibilityRole="button">
            <Text style={styles.deleteText}>코스 지우기</Text>
          </Pressable>
        )}
      </ScrollView>

      <CourseCta course={course} />
      <ReviewWriteSheet
        visible={writeOpen}
        courseId={course.id}
        courseName={course.name}
        onClose={() => setWriteOpen(false)}
        onDone={() => {
          setWrote(true);
          setReviewTries((t) => t + 1);
          setNotice('후기를 올렸어요');
        }}
      />
      <ConfirmDialog
        visible={confirmDelete}
        title="코스를 지울까요?"
        message="다른 사람이 남긴 후기와 저장도 함께 사라지고 되돌릴 수 없어요."
        confirmLabel="지우기"
        danger
        onConfirm={deleteCourse}
        onCancel={() => setConfirmDelete(false)}
      />
      {gate.sheet}
      <Toast message={notice} onHide={() => setNotice('')} bottom={insets.bottom + 100} />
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
  noRoute: {
    padding: 16,
    borderRadius: 16,
    fontSize: 13,
    lineHeight: 19,
    color: Palette.muted,
    backgroundColor: '#ECEEF1',
  },
  description: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 21,
    color: '#3A3F4A',
  },
  writeButton: {
    alignItems: 'center',
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  writeLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  deleteLink: {
    alignSelf: 'center',
    paddingVertical: 8,
  },
  deleteText: {
    fontSize: 13,
    color: Palette.muted,
    textDecorationLine: 'underline',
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
});
