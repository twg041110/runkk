/**
 * 러닝 결과 (Figma: 러닝 결과, 러닝 결과 - 이번 주 목표 달성)
 *
 * - 지나온 경로, 날짜, 거리 · 시간 · 페이스 · 칼로리를 보여줘요.
 * - 공유하기: 공유 시트(components/run/share-sheet.tsx)를 열어요. 기록 카드 그림을 앨범에 저장하거나 공유 창으로 보내요.
 *   카드의 지도는 이 화면 지도를 사진으로 찍어서 넣어요 (RunMap의 snapshot).
 * - 완료: 러닝 화면 전체가 흐려지며 홈으로 가요 (run-close.tsx의 fadeOut). 기록은 다 흐려진 뒤에 비워요.
 * - 이번 러닝으로 이번 주 목표를 넘기면 "이번 주 목표 달성!" 팝업이 떠요.
 *   화면이 열릴 때 서버의 이번 주 요약(GET /api/runs/weekly)을 받아요. 아직 저장 전이라 이번 러닝은 빠져 있어서,
 *   "이번 러닝 전 < 주간 목표 ≤ 이번 러닝 후"일 때만 띄워요. 계정 없이 들어왔거나 주간 목표가 없으면 안 띄워요.
 * - 이번 러닝으로 처음 주간 최고기록을 넘으면 (lib/best-week.ts의 bestAfterRun)
 *   목표 달성 팝업 안에 "주간 최고기록 15.2km 갱신" 칩을 넣고, 목표 달성이 아니면 "주간 최고기록 갱신!" 팝업을 따로 띄워요.
 *   계정 없이 시작했어도 폰 기록으로 계산해서 띄워요.
 * - 목표 러닝이면 (Figma: 목표 정하고 달리기 - 러닝 결과 성공/실패/중간 종료)
 *   "목표 달성 / 목표 미달성" 배지, 결과 제목(예: "5km 30분 도전 성공!"), 큰 기록 옆에 달성률이나
 *   "12초 빨라요 / 14초 늦었어요"를 보여 줘요. 계산은 utils/run-goal.ts에 있어요.
 *
 * - 코스 러닝이면 (Figma: 코스 정하기 - 러닝 결과 성공/실패/중간 종료) 지도에 코스를 그리고,
 *   "여의도 한바퀴 완주!" 또는 "코스 미완주"와 몇 % 완주했는지 보여 줘요. (utils/run-goal.ts의 getCourseResult)
 *
 * - 1km 미만(MIN_RUN_KM)이면 기록을 저장하지 않아요. 완료 버튼 위에 안내를 띄우고, 완료를 누르면 저장 없이 홈으로 가요.
 *   이 러닝은 저장되지 않아서 목표 달성 · 최고기록 팝업도 띄우지 않아요. (그 전에 저장된 1km 미만 기록은 그대로 보여요)
 * - 완료를 누르면 기록(경로 포함)을 서버에 저장해요 (POST /api/runs). 저장에 실패하면 안내를 띄우고 이 화면에 남아서
 *   다시 누를 수 있어요. 페이스 · 칼로리 · 달성률은 서버가 계산해요.
 *   코스 러닝이면 서버 코스 번호(courseId)도 같이 보내요.
 * - 코스를 완주했고 로그인했으면 "이 코스 평가하기" 버튼이 보여요 (Figma: 러닝 결과(성공) - 코스 평가)
 *   누르면 별점 시트(components/run/course-rating.tsx) → "별점만 남기기"는 바로 서버에, "후기 쓰기"는 후기 쓰기 화면(run/review.tsx)으로.
 *   한 코스에 후기는 한 번만 쓸 수 있어서, 이미 썼으면 "평가 완료"로 바뀌고 눌리지 않아요 (서버의 reviewed)
 * - 계정 없이 시작한 사람(토큰 없음)은 폰에 저장해요 (utils/runStorage.ts). 홈 화면도 이 기록을 읽어요.
 *   나중에 회원가입 · 로그인하면 "내 계정으로 옮길까요?"를 물어보고 서버로 옮겨요 (lib/guest-runs.ts).
 */
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckIcon, ShareIcon, StarIcon, TrophyIcon } from '@/components/common/icons';
import { Toast } from '@/components/common/toast';
import { CourseRatingSheet } from '@/components/run/course-rating';
import { useRunClose } from '@/components/run/run-close';
import { RunMap } from '@/components/run/run-map';
import { RunStats } from '@/components/run/run-stats';
import { ShareSheet } from '@/components/run/share-sheet';
import { Palette } from '@/constants/theme';
import { useRunSession, type RunGoal } from '@/hooks/use-run-session';
import { useSettings } from '@/hooks/use-settings';
import { api, errorMessage, hasToken, type WeeklySummary } from '@/lib/api';
import { bestAfterRun, bestWeekOf, MIN_RUN_KM, type BestWeek } from '@/lib/best-week';
import { fetchCourseReviewed, sendCourseReview } from '@/lib/courses';
import { fetchMyRuns } from '@/lib/runs';
import { estimateCalories, formatDistance, formatDuration, formatGoalLabel, formatPace, toServerTime } from '@/utils/run-format';
import { getCourseResult, getGoalResult } from '@/utils/run-goal';
import { saveRunRecord } from '@/utils/runStorage';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 2026년 10월 2일 (금) 오전 7:12 */
function formatRunDate(date: Date) {
  const h = date.getHours();
  const ampm = h < 12 ? '오전' : '오후';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일 (${WEEKDAYS[date.getDay()]}) ${ampm} ${h12}:${mm}`;
}

/** 목표를 서버 모양으로: 거리 목표는 km, 시간 목표는 분. 둘 다 있으면 DISTANCE_TIME(값은 km) */
function toServerGoal(goal: RunGoal | null) {
  const km = goal?.distanceM ? goal.distanceM / 1000 : null;
  const minutes = goal?.timeSec ? goal.timeSec / 60 : null;
  if (km && minutes) return { goalType: 'DISTANCE_TIME' as const, goalValue: km };
  if (km) return { goalType: 'DISTANCE' as const, goalValue: km };
  if (minutes) return { goalType: 'TIME' as const, goalValue: minutes };
  return { goalType: 'NONE' as const, goalValue: null };
}

export default function RunResultScreen() {
  const insets = useSafeAreaInsets();
  const { startedAt, elapsedSec, distanceM, points, goal, goalReachedSec, course, courseDoneM, reset } = useRunSession();
  // 목표 · 코스 러닝 결과 (바로 러닝이면 null). badge: 제목 위 작은 배지 글자 (없으면 안 보여요)
  const run = { distanceM, elapsedSec, goalReachedSec };
  const goalResult = !goal
    ? null
    : course
      ? getCourseResult(course.name, goal, run, courseDoneM)
      : { ...getGoalResult(goal, run), badge: null as string | null };
  const badge = goalResult && (course ? goalResult.badge : goalResult.success ? '목표 달성' : '목표 미달성');
  const { settings } = useSettings();
  const [notice, setNotice] = useState('');

  // 이번 주 목표: 이번 러닝 전에는 못 넘었는데, 이번 러닝으로 넘었으면 팝업을 띄워요
  const [week, setWeek] = useState<WeeklySummary | null>(null); // 이번 러닝 전 이번 주 요약 (서버)
  useEffect(() => {
    if (!hasToken()) return; // 계정 없이 시작했으면 서버 기록이 없어요
    api<WeeklySummary>('GET', '/api/runs/weekly')
      .then(setWeek)
      .catch(() => {}); // 못 받으면 팝업 없이 넘어가요
  }, []);
  const beforeKm = Number(week?.totalKm ?? 0);
  const goalKm = week?.weeklyGoalKm ? Number(week.weeklyGoalKm) : null;
  const weekKm = beforeKm + distanceM / 1000; // 이번 러닝까지 더한 이번 주 거리
  const tooShort = distanceM < MIN_RUN_KM * 1000; // 1km 미만이면 저장하지 않아요
  const reachedNow = !tooShort && goalKm !== null && beforeKm < goalKm && weekKm >= goalKm;
  const [goalClosed, setGoalClosed] = useState(false); // 팝업을 닫았는지
  const showGoal = reachedNow && !goalClosed;

  // 주간 최고기록: 이번 러닝 전 기록으로 계산해 두고, 이번 러닝을 더하면 처음 넘는지 봐요
  const [best, setBest] = useState<BestWeek | null>(null);
  useEffect(() => {
    fetchMyRuns()
      .then((runs) => setBest(bestWeekOf(runs)))
      .catch(() => {}); // 못 받으면 최고기록 안내 없이 넘어가요
  }, []);
  const bestRun = best ? bestAfterRun(best, distanceM / 1000) : null;
  const bestChip = bestRun?.renewed ? `주간 최고기록 ${bestRun.weekKm.toFixed(1)}km 갱신` : null;
  const showBest = bestRun !== null && bestRun.renewed && !reachedNow && !goalClosed; // 목표 달성 팝업이 없을 때만 따로

  // 안드로이드 뒤로 가기로 러닝 중 화면에 돌아가지 않게 막아요
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  const { fadeOut } = useRunClose();
  const [saving, setSaving] = useState(false); // 서버에 저장하는 중
  const done = async () => {
    if (saving) return;
    // 계정으로 로그인했으면 서버에, 계정 없이 시작했으면 폰에 저장하고 나서 홈으로 가요 (실패하면 이 화면에 남아요)
    // 1km 미만이면 저장하지 않고 바로 홈으로 가요
    if (startedAt && !tooShort) {
      setSaving(true);
      const runType = course ? ('COURSE' as const) : goal ? ('GOAL' as const) : ('FREE' as const);
      const serverGoal = toServerGoal(goal);
      const distanceKm = Number((distanceM / 1000).toFixed(2));
      const durationSec = Math.max(1, Math.round(elapsedSec)); // 서버는 1초 이상만 받아요
      // 코스 러닝은 달성률을 코스를 따라 달린 만큼으로 보내요 (서버가 달린 거리 대신 이 값을 써요)
      const completionRate = course ? Number(Math.min(100, (courseDoneM / course.distanceM) * 100).toFixed(1)) : undefined;
      try {
        if (hasToken()) {
          await api('POST', '/api/runs', {
            runType,
            ...serverGoal,
            distanceKm,
            durationSec,
            startedAt: toServerTime(startedAt),
            courseId: course?.id, // 코스 러닝이면 서버 코스 번호 (아니면 보내지 않아요)
            completionRate,
            routePoints: points.map((p) => ({ lat: p.lat, lng: p.lng, recordedAt: toServerTime(new Date(p.at)) })),
          });
        } else {
          // 폰 저장 모양은 팀원이 만든 utils/runStorage.ts의 RunRecord (홈 화면이 읽어요)
          await saveRunRecord({
            id: String(startedAt.getTime()),
            date: startedAt.toISOString(), // 달리기 시작한 시각
            distanceKm,
            durationSec,
            paceSecPerKm: distanceKm > 0 ? Math.round(durationSec / distanceKm) : 0,
            calories: estimateCalories(distanceM),
            route: points.map((p) => ({ latitude: p.lat, longitude: p.lng })),
            runType,
            ...serverGoal,
            courseId: course?.id,
            completionRate,
          });
        }
      } catch (e) {
        setNotice(`기록을 저장하지 못했어요. ${errorMessage(e)}`);
        setSaving(false);
        return;
      }
    }
    // 먼저 비우면 흐려지는 동안 숫자가 0으로 바뀌어 보여서, 다 흐려진 뒤에 비우고 홈으로 가요
    fadeOut(() => {
      reset();
      router.dismissTo('/'); // 러닝 화면들을 모두 닫고 홈으로
    });
  };

  // 코스 평가: 코스를 완주했고(코스 거리에 도착) 로그인했을 때만
  const canRate = course !== null && goalReachedSec !== null && hasToken();
  const [reviewed, setReviewed] = useState<boolean | null>(null); // 이 코스에 후기를 썼는지 (받기 전에는 null)
  const [ratingOpen, setRatingOpen] = useState(false);
  const [rateSending, setRateSending] = useState(false);
  const wentToReview = useRef(false); // 후기 쓰기 화면에 다녀왔는지 (돌아오면 "후기를 남겼어요")
  // 화면이 보일 때마다 (처음 + 후기 쓰기에서 돌아왔을 때) 후기를 썼는지 서버에 물어봐요
  useFocusEffect(
    useCallback(() => {
      if (!canRate || !course) return;
      let cancelled = false;
      fetchCourseReviewed(course.id)
        .then((done) => {
          if (cancelled) return;
          setReviewed(done);
          if (wentToReview.current && done) setNotice('후기를 남겼어요');
          wentToReview.current = false;
        })
        .catch(() => !cancelled && setReviewed(false)); // 못 받으면 일단 평가할 수 있게 (이미 썼으면 서버가 알려 줘요)
      return () => {
        cancelled = true;
      };
    }, [canRate, course]),
  );
  const rateOnly = async (rating: number) => {
    if (!course) return;
    setRateSending(true);
    try {
      await sendCourseReview(course.id, { rating });
      setReviewed(true);
      setRatingOpen(false);
      setNotice('별점을 남겼어요');
    } catch (e) {
      setRatingOpen(false);
      setNotice(errorMessage(e));
    } finally {
      setRateSending(false);
    }
  };
  const writeReview = (rating: number) => {
    if (!course) return;
    setRatingOpen(false);
    wentToReview.current = true;
    const unit = settings.distanceUnit;
    router.push({
      pathname: '/run/review',
      params: {
        courseId: String(course.id),
        name: course.name,
        // "4.80km · 28:41 · 오늘 완주" (시간은 코스 거리에 도착한 순간의 기록)
        summary: `${formatDistance(distanceM, unit)}${unit} · ${formatDuration(goalReachedSec ?? elapsedSec)} · 오늘 완주`,
        rating: String(rating),
      },
    });
  };

  // 공유하기: 먼저 지도를 사진으로 찍고(폰만) 공유 시트를 열어요. 사진을 못 찍으면 카드에 경로 선만 그려요
  const takeMapPhoto = useRef<(() => Promise<string>) | null>(null);
  const [mapPhoto, setMapPhoto] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const openShare = async () => {
    let photo: string | null = null;
    try {
      if (takeMapPhoto.current) photo = await takeMapPhoto.current();
    } catch {
      photo = null;
    }
    setMapPhoto(photo);
    setShareOpen(true);
  };
  const unit = settings.distanceUnit;
  const shareInfo = {
    title: goalResult ? goalResult.title : '오늘의 러닝 완료!',
    date: startedAt,
    distance: `${formatDistance(distanceM, unit)}${unit}`,
    time: formatDuration(elapsedSec),
    pace: formatPace(distanceM, elapsedSec, unit),
    route: course ? course.route : points,
    textMessage: `런크크로 ${formatDistance(distanceM, unit)}${unit}를 ${formatDuration(elapsedSec)} 동안 달렸어요!`,
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12 }]}>
      <View style={styles.header}>
        <View style={styles.statusRow}>
          <View style={styles.statusDot} />
          <Text style={styles.statusText}>러닝 결과</Text>
        </View>
        <Text style={styles.mode}>
          {course
            ? `${course.name}${goal?.timeSec ? ` · 목표 ${formatDuration(goal.timeSec)}` : ''}`
            : goal
              ? formatGoalLabel(goal)
              : '바로 러닝'}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <RunMap
          points={points}
          live={false}
          course={course ? { route: course.route, doneM: courseDoneM } : undefined}
          snapshot={takeMapPhoto}
        />

        <View style={styles.titleBox}>
          {goalResult && badge && (
            <View style={[styles.badge, goalResult.success ? styles.badgeOk : styles.badgeFail]}>
              {goalResult.success && <CheckIcon color={Palette.ink} size={13} />}
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          )}
          <Text style={styles.title}>{goalResult ? goalResult.title : '오늘의 러닝 완료!'}</Text>
          {startedAt && <Text style={styles.date}>{formatRunDate(startedAt)}</Text>}
        </View>

        {goalResult ? (
          <RunStats
            distanceM={distanceM}
            elapsedSec={elapsedSec}
            label={goalResult.label}
            primary={goalResult.primary}
            bigTimeSec={goalResult.bigTimeSec}
            aside={
              <View style={styles.aside}>
                {goalResult.asideSmall && <Text style={styles.asideSmall}>{goalResult.asideSmall}</Text>}
                {goalResult.asideMain && (
                  <Text style={[styles.asideMain, goalResult.asideAlert && styles.asideAlert]}>{goalResult.asideMain}</Text>
                )}
              </View>
            }
          />
        ) : (
          <RunStats distanceM={distanceM} elapsedSec={elapsedSec} label="달린 거리" />
        )}

        {canRate && (
          <Pressable
            style={[styles.rateButton, reviewed !== false && styles.rateButtonDone]}
            onPress={() => setRatingOpen(true)}
            disabled={reviewed !== false}
            accessibilityRole="button"
            accessibilityLabel={reviewed ? '평가 완료' : '이 코스 평가하기'}
            accessibilityState={{ disabled: reviewed !== false }}>
            <StarIcon color={Palette.ink} fill={reviewed ? Palette.accent : 'none'} size={18} />
            <Text style={styles.rateLabel}>{reviewed ? '평가 완료' : '이 코스 평가하기'}</Text>
          </Pressable>
        )}
      </ScrollView>

      {tooShort && <Text style={styles.shortNotice}>1km 미만 기록은 저장되지 않아요</Text>}
      <View style={[styles.buttons, { paddingBottom: insets.bottom + 20 }]}>
        <Pressable style={[styles.button, styles.outline]} onPress={openShare} accessibilityRole="button">
          <ShareIcon color={Palette.ink} size={18} />
          <Text style={styles.outlineLabel}>공유하기</Text>
        </Pressable>
        <Pressable
          style={[styles.button, styles.solid]}
          onPress={done}
          accessibilityRole="button"
          accessibilityLabel="완료"
          accessibilityState={{ busy: saving }}>
          {saving ? (
            <ActivityIndicator color={Palette.surface} />
          ) : (
            <>
              <CheckIcon color={Palette.surface} size={18} />
              <Text style={styles.solidLabel}>완료</Text>
            </>
          )}
        </Pressable>
      </View>

      <GoalModal
        visible={showGoal}
        title="이번 주 목표 달성!"
        message={`${weekKm.toFixed(1)} / ${goalKm ?? 0}km · 이번 주 ${(week?.runCount ?? 0) + 1}번 달렸어요`}
        chip={bestChip}
        onClose={() => setGoalClosed(true)}
        onWeekly={() => {
          setGoalClosed(true);
          setNotice('주간 러닝 화면은 곧 만들 예정이에요');
        }}
      />
      {best?.prevBestKm != null && bestRun && (
        <GoalModal
          visible={showBest}
          title="주간 최고기록 갱신!"
          message={`이전 최고기록 ${best.prevBestKm.toFixed(1)}km보다 ${(bestRun.weekKm - best.prevBestKm).toFixed(1)}km 더 달렸어요`}
          chip={null}
          onClose={() => setGoalClosed(true)}
        />
      )}
      {course && (
        <CourseRatingSheet
          visible={ratingOpen}
          courseName={course.name}
          sending={rateSending}
          onClose={() => setRatingOpen(false)}
          onRateOnly={rateOnly}
          onWrite={writeReview}
        />
      )}
      <ShareSheet visible={shareOpen} info={shareInfo} mapPhoto={mapPhoto} onClose={() => setShareOpen(false)} onNotice={setNotice} />
      <Toast message={notice} onHide={() => setNotice('')} />
    </View>
  );
}

/** 이번 주 목표 달성 · 주간 최고기록 갱신 팝업 (같은 모양) */
function GoalModal({
  visible,
  title,
  message,
  chip,
  onClose,
  onWeekly,
}: {
  visible: boolean;
  title: string;
  message: string;
  chip: string | null; // "주간 최고기록 15.2km 갱신" (목표 달성 팝업 안, Figma)
  onClose: () => void;
  onWeekly?: () => void; // 있으면 "주간 러닝 보기" 버튼
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.dim} onPress={onClose}>
        <Pressable style={styles.modal} onPress={() => {}}>
          <View style={styles.trophy}>
            <TrophyIcon color={Palette.ink} size={30} />
          </View>
          <Text style={styles.modalTitle}>{title}</Text>
          <Text style={styles.modalMessage}>{message}</Text>
          {chip && (
            <View style={styles.bestChip}>
              <View style={styles.bestBadge}>
                <Text style={styles.bestBadgeLabel}>최고기록</Text>
              </View>
              <Text style={styles.bestChipLabel}>{chip}</Text>
            </View>
          )}
          <View style={styles.modalButtons}>
            {onWeekly && (
              <Pressable style={[styles.modalButton, styles.modalCancel]} onPress={onWeekly} accessibilityRole="button">
                <Text style={styles.modalCancelLabel}>주간 러닝 보기</Text>
              </Pressable>
            )}
            <Pressable style={[styles.modalButton, styles.solid]} onPress={onClose} accessibilityRole="button">
              <Text style={styles.solidLabel}>확인</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Palette.ink,
  },
  statusText: {
    fontSize: 18,
    fontWeight: '700',
    color: Palette.ink,
  },
  mode: {
    fontSize: 14,
    fontWeight: '500',
    color: Palette.muted,
  },
  content: {
    gap: 20,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  titleBox: {
    gap: 4,
  },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  badgeOk: {
    backgroundColor: Palette.accent,
  },
  badgeFail: {
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.ink,
  },
  aside: {
    alignItems: 'flex-end',
    gap: 2,
    marginBottom: 12,
  },
  asideSmall: {
    fontSize: 12,
    color: Palette.hint,
  },
  asideMain: {
    fontSize: 18,
    fontWeight: '700',
    color: Palette.ink,
  },
  asideAlert: {
    color: Palette.alert,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: Palette.ink,
  },
  date: {
    fontSize: 13,
    color: Palette.muted,
  },
  rateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 52,
    marginTop: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  rateButtonDone: {
    opacity: 0.6,
  },
  rateLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  shortNotice: {
    paddingTop: 12,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '500',
    color: Palette.muted,
  },
  buttons: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  button: {
    flex: 1,
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 999,
  },
  outline: {
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  outlineLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  solid: {
    backgroundColor: Palette.ink,
  },
  solidLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.surface,
  },
  dim: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  modal: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 8,
    padding: 24,
    borderRadius: 24,
    backgroundColor: Palette.surface,
  },
  trophy: {
    width: 64,
    height: 64,
    marginBottom: 8,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.accent,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: Palette.ink,
  },
  modalMessage: {
    fontSize: 14,
    color: Palette.muted,
  },
  bestChip: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: Palette.background,
  },
  bestBadge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: Palette.ink,
  },
  bestBadgeLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.accent,
  },
  bestChipLabel: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
  },
  modalButtons: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  modalButton: {
    flex: 1,
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancel: {
    backgroundColor: '#E6E8EE',
  },
  modalCancelLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
});
