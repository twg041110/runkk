/**
 * 코스 후기 (Figma: 코스 추천 - 코스 후기)
 * 들어오는 곳: 저장한 코스 상세 → "후기 더보기". 주소: /course-reviews/코스번호
 *
 * - 위: 뒤로 · "코스 후기"
 * - 요약 카드: 별점 평균 · 별 5개 · "후기 N개" + 별점별(5~1점) 막대와 개수
 * - 정렬: 최신순 · 별점 높은순 · 별점 낮은순 (별점이 같으면 최근 후기 먼저)
 * - 후기 목록: 첫 글자 동그라미 · 닉네임 · 별점 · "4일 전" · 글. 남의 후기는 오른쪽 "신고"(이유 고르기, 로그인한 사람만), 내 후기는 "지우기"
 *   별점만 남긴 후기(글 없음)는 평균 · 막대 · 개수에는 넣고, 목록에는 안 보여요 (코스 상세와 같은 기준)
 *   Figma의 레벨 배지(초급 러너 등)는 서버가 후기에 레벨을 주지 않고, 거의 모두 초급이라 뺐어요
 * - 아래: [친구와 함께] · [이 코스로 달리기] (components/course/course-cta.tsx)
 *
 * 서버는 후기를 최신순으로만 주고 별점별 개수도 주지 않아서, 후기를 전부 받아 앱에서 세고 줄 세워요
 * 서버: GET /api/courses/{id}, GET /api/courses/{id}/reviews (50개씩 이어 받기)
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChevronLeftIcon, StarIcon } from '@/components/common/icons';
import { LoadState } from '@/components/common/load-state';
import { useLoginGate } from '@/components/common/login-sheet';
import { useReport } from '@/components/common/report-sheet';
import { Toast } from '@/components/common/toast';
import { Chips } from '@/components/community/parts';
import { CourseCta } from '@/components/course/course-cta';
import { avatarColor } from '@/constants/community';
import { Palette } from '@/constants/theme';
import { useCourseInfo } from '@/hooks/use-courses';
import { errorMessage } from '@/lib/api';
import { removeCourseReview } from '@/lib/course-tab';
import { fetchAllCourseReviews, type CourseReview } from '@/lib/courses';

type Sort = 'latest' | 'high' | 'low';
const SORTS: { key: Sort; label: string }[] = [
  { key: 'latest', label: '최신순' },
  { key: 'high', label: '별점 높은순' },
  { key: 'low', label: '별점 낮은순' },
];

/** "방금" · "10분 전" · "3시간 전" · "4일 전" · "2주 전" · 5주가 넘으면 "11월 2일" (Figma 후기 시간 모양) */
function ago(iso: string, now = Date.now()) {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}시간 전`;
  const days = Math.floor(minutes / (24 * 60));
  if (days < 7) return `${days}일 전`;
  if (days < 35) return `${Math.floor(days / 7)}주 전`;
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

/** 별 5개 (점수만큼 노랗게) */
function Stars({ rating, size }: { rating: number; size: number }) {
  return (
    <View style={styles.stars}>
      {[1, 2, 3, 4, 5].map((n) => (
        <StarIcon key={n} color={Palette.ink} fill={n <= Math.round(rating) ? Palette.accent : 'none'} size={size} />
      ))}
    </View>
  );
}

export default function CourseReviewsScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const course = useCourseInfo(id).data ?? null; // 아래 버튼 2개에만 써요
  const [reviews, setReviews] = useState<CourseReview[] | null>(null); // null = 받는 중
  const [error, setError] = useState('');
  const [tries, setTries] = useState(0);
  const [sort, setSort] = useState<Sort>('latest');
  const [notice, setNotice] = useState(''); // 아래 안내 (신고 결과)
  const gate = useLoginGate();
  const report = useReport(setNotice); // 후기 신고 (이유 고르기 시트)

  useEffect(() => {
    let cancelled = false;
    fetchAllCourseReviews(Number(id))
      .then((list) => !cancelled && setReviews(list))
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [id, tries]);

  const list = reviews ?? [];
  const count = list.length;
  const average = count === 0 ? 0 : list.reduce((sum, r) => sum + r.rating, 0) / count;
  const perStar = [5, 4, 3, 2, 1].map((star) => ({ star, n: list.filter((r) => r.rating === star).length }));
  const most = Math.max(1, ...perStar.map((p) => p.n)); // 막대 길이 기준 (가장 많은 별점이 꽉 찬 막대)
  // 서버가 최신순으로 주니까, 별점이 같으면 원래 순서(최근 후기 먼저)가 그대로 남아요
  const shown = list
    .filter((r) => r.content || r.mine) // 내 후기는 별점만 남겼어도 보여 줘요 (지울 수 있게)
    .sort((a, b) => (sort === 'high' ? b.rating - a.rating : sort === 'low' ? a.rating - b.rating : 0));

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="뒤로가기">
          <ChevronLeftIcon color={Palette.ink} size={22} />
        </Pressable>
        <Text style={styles.topTitle}>코스 후기</Text>
        <View style={styles.backButton} />
      </View>

      {reviews === null ? (
        <LoadState
          error={error}
          onRetry={() => {
            setError('');
            setTries((t) => t + 1);
          }}
        />
      ) : (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]}>
          {/* 요약: 평균 · 별 · 개수 + 별점별 막대 */}
          <View style={styles.summary}>
            <View style={styles.average}>
              <Text style={styles.averageValue}>{average.toFixed(1)}</Text>
              <Stars rating={average} size={16} />
              <Text style={styles.count}>후기 {count}개</Text>
            </View>
            <View style={styles.bars}>
              {perStar.map(({ star, n }) => (
                <View key={star} style={styles.barRow} accessibilityLabel={`${star}점 ${n}개`}>
                  <Text style={styles.barStar}>{star}</Text>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${(n / most) * 100}%` }]} />
                  </View>
                  <Text style={styles.barCount}>{n}</Text>
                </View>
              ))}
            </View>
          </View>

          <Chips options={SORTS} value={sort} onChange={setSort} />

          {shown.length === 0 ? (
            <Text style={styles.empty}>{count === 0 ? '아직 후기가 없어요' : '아직 글로 남긴 후기가 없어요'}</Text>
          ) : (
            <View style={styles.listBox}>
              {shown.map((r, i) => (
                <View key={r.reviewId} style={[styles.review, i > 0 && styles.reviewLine]}>
                  <View style={[styles.avatar, { backgroundColor: avatarColor(r.member.nickname) }]}>
                    <Text style={styles.avatarText}>{r.member.nickname.slice(0, 1)}</Text>
                  </View>
                  <View style={styles.reviewBody}>
                    <View style={styles.reviewTop}>
                      <Text style={styles.reviewName}>{r.member.nickname}</Text>
                      <Stars rating={r.rating} size={11} />
                      <Text style={styles.reviewAgo}>{ago(r.createdAt)}</Text>
                      {r.mine ? (
                        <Pressable
                          style={styles.reportButton}
                          onPress={async () => {
                            // 내 후기 지우기: 지우면 이 코스에 다시 쓸 수 있어요
                            try {
                              await removeCourseReview(r.reviewId);
                              setNotice('후기를 지웠어요');
                              setTries((t) => t + 1);
                            } catch (e) {
                              setNotice(errorMessage(e));
                            }
                          }}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel="내 후기 지우기">
                          <Text style={styles.reportText}>지우기</Text>
                        </Pressable>
                      ) : (
                        <Pressable
                          style={styles.reportButton}
                          onPress={() => gate.check() && report.open('COURSE_REVIEW', r.reviewId)}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel={`${r.member.nickname}님 후기 신고`}>
                          <Text style={styles.reportText}>신고</Text>
                        </Pressable>
                      )}
                    </View>
                    <Text style={styles.reviewText}>{r.content || '별점만 남겼어요'}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      {course && <CourseCta course={course} />}
      {report.sheet}
      {gate.sheet}
      <Toast message={notice} onHide={() => setNotice('')} bottom={insets.bottom + 100} />
    </View>
  );
}

// Figma 크기 · 색 그대로 (후기 줄은 저장한 코스 상세의 후기 줄과 같은 모양)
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
  backButton: {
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
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  average: {
    alignItems: 'center',
    gap: 6,
  },
  averageValue: {
    fontSize: 40,
    fontWeight: '900',
    color: Palette.ink,
  },
  count: {
    fontSize: 12,
    color: Palette.muted,
  },
  stars: {
    flexDirection: 'row',
    gap: 1,
  },
  bars: {
    flex: 1,
    gap: 6,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  barStar: {
    width: 10,
    fontSize: 12,
    color: '#3A3F4A',
  },
  barTrack: {
    flex: 1,
    height: 6,
    overflow: 'hidden',
    borderRadius: 3,
    backgroundColor: '#ECEEF1',
  },
  barFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Palette.ink,
  },
  barCount: {
    minWidth: 24,
    textAlign: 'right',
    fontSize: 11,
    color: Palette.hint,
  },
  empty: {
    paddingVertical: 40,
    textAlign: 'center',
    fontSize: 14,
    color: Palette.hint,
  },
  listBox: {
    paddingHorizontal: 18,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  review: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 14,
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
  reviewAgo: {
    fontSize: 11,
    color: Palette.hint,
  },
  reportButton: {
    marginLeft: 'auto',
  },
  reportText: {
    fontSize: 11,
    fontWeight: '600',
    color: Palette.hint,
  },
  reviewText: {
    fontSize: 13,
    lineHeight: 18,
    color: '#3A3F4A',
  },
});
