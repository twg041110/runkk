/**
 * 코스 추천 (탭) — 서버와 연결돼 있어요 (lib/course-tab.ts)
 *
 * 서버에 있는 코스를 보여 줘요. 러닝 시작 > 코스 정하기와 같은 코스예요.
 * - 난이도(전체 / 초급 / 중급 / 상급)와 "저장한 코스만"으로 목록을 걸러요
 * - 맨 위 "추천 코스": 걸러진 코스 중 후기 별점이 가장 높은 코스. 별점이 같으면 후기가 많은 코스, 이번 주에 많이 달린 코스 순서예요
 * - 상세 시트의 [이 코스로 달리기]는 러닝 코스 상세(app/run/course-detail.tsx)로, [자세히 보기]는 전체 화면 코스 상세(app/saved-courses/[id].tsx)로 가요 (지도 경로가 있는 코스만)
 * - 코스를 누르면 상세 시트가 열려서 지도에 코스 길(경로가 있는 코스만)을 노란 선으로 보여 주고, 저장, 후기 쓰기(별점 1~5 + 내용), 내 후기 지우기를 할 수 있어요
 * - 후기는 한 코스에 한 번만 쓸 수 있어요 (서버 규칙). 지우면 다시 쓸 수 있어요
 *
 * - 오른쪽 위 "코스 등록": 이름 · 출발하는 곳 · 거리 · 난이도 · 길 모양 · 코스 형태를 적어 서버에 올려요.
 *   맨 위 "내가 뛴 코스에서 고르기"(components/course/my-run-picker.tsx)에서 러닝 기록을 고르면
 *   거리 · 출발하는 곳 · 코스 형태가 채워지고, 달린 길이 코스의 지도 경로로 같이 저장돼요
 *   내가 등록한 코스는 상세 시트 맨 아래 "코스 지우기"로 지울 수 있어요
 *   (경로 없이 등록한 코스는 러닝 시작 > 코스 정하기에는 안 보여요)
 *
 * 코스 목록 · 후기 보기는 계정 없이도 돼요. 저장 · 후기 쓰기 · 코스 등록은 로그인이 필요해요.
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTabBarSpace } from '@/components/common/tab-bar-space';
import { useLoginGate } from '@/components/common/login-sheet';
import { AiPicks } from '@/components/course/ai-picks';
import { MyRunPicker, type MyRun } from '@/components/course/my-run-picker';
import { RunMap } from '@/components/run/run-map';
import { Toast } from '@/components/common/toast';
import { Choice, EmptyState, Field, FormSheet, PrimaryButton, SectionHeader, SmallButton, TabHeader } from '@/components/form/form-parts';
import { Palette } from '@/constants/theme';
import { useServerData } from '@/hooks/use-server-data';
import { errorMessage } from '@/lib/api';
import { CONTENT_REPORT_REASONS, sendReport } from '@/lib/report';
import {
  addCourse,
  addCourseReview,
  DIFFICULTY_LABEL,
  fetchCourseExtra,
  fetchCourseItems,
  removeCourse,
  removeCourseReview,
  setCourseSaved,
  type CourseExtra,
  type CourseItem,
  type Difficulty,
} from '@/lib/course-tab';
import { distanceBetween } from '@/utils/geo';
import { formatAgo } from '@/utils/when';

type Filter = 'ALL' | Difficulty;

const FILTER_OPTIONS: { value: Filter; label: string }[] = [
  { value: 'ALL', label: '전체' },
  { value: 'BEGINNER', label: '초급' },
  { value: 'INTERMEDIATE', label: '중급' },
  { value: 'ADVANCED', label: '상급' },
];

const DIFFICULTY_OPTIONS = FILTER_OPTIONS.filter((o): o is { value: Difficulty; label: string } => o.value !== 'ALL');
const TERRAIN_OPTIONS = ['평지', '언덕', '계단', '트랙', '산길'].map((t) => ({ value: t, label: t }));
const SHAPE_OPTIONS: { value: 'LOOP' | 'ROUND'; label: string }[] = [
  { value: 'LOOP', label: '순환' },
  { value: 'ROUND', label: '왕복' },
];

// 달리기 시작한 곳과 끝난 곳이 이만큼(m) 안이면 한 바퀴 도는 순환 코스로 봐요
const LOOP_GAP_M = 150;

// 서버에 예상 시간이 없는 코스는 1km에 6분으로 계산해요 (러닝 시작 > 코스 정하기와 같은 기준)
const EASY_PACE_MIN_PER_KM = 6;

export default function CourseScreen() {
  const tabSpace = useTabBarSpace(); // 떠 있는 하단 탭 바에 가려지지 않게 아래에 비워 둘 높이
  const gate = useLoginGate();
  const { data, loading, error, reload } = useServerData(fetchCourseItems);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [savedOnly, setSavedOnly] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null); // 상세 시트를 연 코스
  const [addOpen, setAddOpen] = useState(false); // 코스 등록 시트
  const [toast, setToast] = useState('');

  const courses = data ?? [];
  const shown = courses.filter((c) => (filter === 'ALL' || c.difficulty === filter) && (!savedOnly || c.saved));
  const pick = recommend(shown);
  const rest = shown.filter((c) => c.courseId !== pick?.courseId);
  const opened = courses.find((c) => c.courseId === openId) ?? null; // 저장 · 후기 뒤에 바뀐 값으로 보이게 번호로 찾아요

  return (
    <View style={styles.screen}>
      {/* 코스 등록은 로그인해야 돼요 */}
      <TabHeader title="코스 추천" actionLabel="코스 등록" onAction={() => gate.check() && setAddOpen(true)} />

      <FlatList
        data={rest}
        keyExtractor={(c) => String(c.courseId)}
        contentContainerStyle={[styles.content, { paddingBottom: 40 + tabSpace }]}
        ListHeaderComponent={
          courses.length > 0 ? (
            <View style={styles.headerBlock}>
              <AiPicks onOpen={setOpenId} />
              <Choice options={FILTER_OPTIONS} value={filter} onChange={setFilter} />
              <Pressable
                style={styles.savedToggle}
                // 저장한 코스는 로그인해야 있어요
                onPress={() => (savedOnly || gate.check()) && setSavedOnly((v) => !v)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: savedOnly }}>
                <View style={[styles.checkbox, savedOnly && styles.checkboxOn]} />
                <Text style={styles.savedToggleText}>저장한 코스만 보기</Text>
              </Pressable>

              {pick ? (
                <RecommendCard course={pick} onPress={() => setOpenId(pick.courseId)} />
              ) : (
                <Text style={styles.muted}>
                  {savedOnly ? '저장한 코스가 없어요. 코스를 눌러 저장해 보세요.' : '조건에 맞는 코스가 없어요. 다른 난이도를 골라 보세요.'}
                </Text>
              )}
              {rest.length > 0 ? <SectionHeader title={`다른 코스 ${rest.length}개`} /> : null}
            </View>
          ) : loading ? (
            <ActivityIndicator style={styles.loading} color={Palette.muted} />
          ) : error ? (
            <EmptyState title="코스를 불러오지 못했어요" text={error} actionLabel="다시 시도" onAction={reload} />
          ) : (
            <EmptyState
              title="아직 등록된 코스가 없어요"
              text="자주 달리는 길을 첫 코스로 등록해 보세요."
              actionLabel="코스 등록"
              onAction={() => gate.check() && setAddOpen(true)}
            />
          )
        }
        renderItem={({ item }) => <CourseRow course={item} onPress={() => setOpenId(item.courseId)} />}
      />

      <CourseDetailSheet
        course={opened}
        onClose={() => setOpenId(null)}
        onToast={setToast}
        onChanged={reload}
        needLogin={gate.check}
      />
      <AddCourseSheet
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        onAdded={(name) => {
          setToast(`"${name}" 코스를 등록했어요`);
          reload();
        }}
      />

      {/* 안내가 떠 있는 탭 바 위에 보이게 그만큼 올려요 */}
      <Toast message={toast} onHide={() => setToast('')} bottom={12 + tabSpace} />
      {gate.sheet}
    </View>
  );
}

/** 추천 코스 고르기: 별점 평균 → 후기 수 → 이번 주 달린 사람 수 순으로 비교해요 */
function recommend(list: CourseItem[]) {
  if (list.length === 0) return null;
  return [...list].sort((a, b) => {
    if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
    if (b.reviewCount !== a.reviewCount) return b.reviewCount - a.reviewCount;
    return b.weeklyRunners - a.weeklyRunners;
  })[0];
}

function minutesOf(c: { distanceKm: number; expectedMinutes?: number | null }) {
  return c.expectedMinutes ?? Math.round(c.distanceKm * EASY_PACE_MIN_PER_KM);
}

function courseMeta(c: CourseItem) {
  // 출발하는 곳 · 난이도 · 코스 특징 두 개까지 · 순환 여부
  const features = c.features.slice(0, 2).map((f) => f.name);
  return [c.startPlace || c.region, DIFFICULTY_LABEL[c.difficulty], ...features, c.loop ? '순환' : null].filter(Boolean).join(' · ');
}

function ratingLabel(c: CourseItem) {
  return c.reviewCount === 0 ? '후기 없음' : `★ ${c.avgRating.toFixed(1)} (${c.reviewCount})`;
}

// ───────────────────────── 추천 코스 (검정 칸) ─────────────────────────

function RecommendCard({ course, onPress }: { course: CourseItem; onPress: () => void }) {
  const reason =
    course.reviewCount > 0
      ? `후기 ${course.reviewCount}개, 평균 별점 ${course.avgRating.toFixed(1)}점`
      : course.weeklyRunners > 0
        ? `이번 주에 ${course.weeklyRunners}명이 달렸어요`
        : '아직 후기가 없어요. 달리고 첫 후기를 남겨 보세요';
  return (
    <Pressable style={({ pressed }) => [styles.recommend, pressed && styles.pressed]} onPress={onPress} accessibilityRole="button">
      <Text style={styles.recommendLabel}>추천 코스</Text>
      <Text style={styles.recommendName}>{course.name}</Text>
      <View style={styles.recommendNumbers}>
        <Text style={styles.recommendKm}>{course.distanceKm}</Text>
        <Text style={styles.recommendUnit}>km</Text>
        <Text style={styles.recommendTime}>약 {minutesOf(course)}분</Text>
      </View>
      <Text style={styles.recommendMeta}>{courseMeta(course)}</Text>
      <Text style={styles.recommendReason}>{reason}</Text>
    </Pressable>
  );
}

// ───────────────────────── 코스 한 줄 ─────────────────────────

function CourseRow({ course, onPress }: { course: CourseItem; onPress: () => void }) {
  return (
    <Pressable style={({ pressed }) => [styles.row, pressed && styles.pressed]} onPress={onPress} accessibilityRole="button">
      <View style={styles.rowDistance}>
        <Text style={styles.rowKm}>{course.distanceKm}</Text>
        <Text style={styles.rowUnit}>km</Text>
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowName} numberOfLines={1}>
          {course.name}
          {course.saved ? <Text style={styles.savedMark}>  저장됨</Text> : null}
        </Text>
        <Text style={styles.rowMeta} numberOfLines={1}>
          {courseMeta(course)}
        </Text>
        <Text style={styles.rowRating}>{ratingLabel(course)}</Text>
      </View>
    </Pressable>
  );
}

// ───────────────────────── 코스 등록 시트 ─────────────────────────

function AddCourseSheet({ visible, onClose, onAdded }: { visible: boolean; onClose: () => void; onAdded: (name: string) => void }) {
  return (
    <FormSheet visible={visible} onClose={onClose} title="코스 등록" subtitle="자주 달리는 길을 다른 사람도 달릴 수 있게 알려 주세요">
      {visible ? (
        <AddCourseForm
          onDone={(name) => {
            onAdded(name);
            onClose();
          }}
        />
      ) : null}
    </FormSheet>
  );
}

function AddCourseForm({ onDone }: { onDone: (name: string) => void }) {
  const [name, setName] = useState('');
  const [startPlace, setStartPlace] = useState('');
  const [km, setKm] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('BEGINNER');
  const [terrain, setTerrain] = useState('평지');
  const [shape, setShape] = useState<'LOOP' | 'ROUND'>('LOOP');
  const [tip, setTip] = useState('');
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false); // 서버에 올리는 중 (두 번 눌러 두 개 등록되지 않게)
  const [serverError, setServerError] = useState(''); // 서버가 거절한 이유 (예: 같은 이름의 코스가 이미 있어요)
  const [picked, setPicked] = useState<MyRun | null>(null); // 고른 내 러닝 기록 (없으면 직접 적어요)

  /** 내가 뛴 코스를 고르면 거리 · 출발하는 곳 · 코스 형태를 그 기록으로 채워요. 채운 뒤에 고쳐 써도 돼요 */
  const pickRun = (run: MyRun | null) => {
    setPicked(run);
    if (!run) return;
    setKm(String(Math.round(run.distanceKm * 10) / 10));
    if (run.place) setStartPlace(run.place.slice(0, 30));
    const gap = distanceBetween(run.route[0], run.route[run.route.length - 1]);
    setShape(gap <= LOOP_GAP_M ? 'LOOP' : 'ROUND');
  };

  // "5,5"처럼 쉼표로 써도 소수점으로 읽어요
  const distanceKm = Number(km.replace(',', '.'));
  const errors = {
    name: name.trim().length < 2 ? '코스 이름을 2자 이상 입력해 주세요' : '',
    startPlace: startPlace.trim().length === 0 ? '출발하는 곳을 입력해 주세요' : '',
    km: !km.trim() || !Number.isFinite(distanceKm) || distanceKm < 0.5 || distanceKm > 100 ? '거리는 0.5 ~ 100km 사이 숫자로 입력해 주세요' : '',
  };

  const submit = async () => {
    setTried(true);
    if (sending || Object.values(errors).some(Boolean)) return;
    setSending(true);
    setServerError('');
    try {
      await addCourse({
        name: name.trim(),
        startPlace: startPlace.trim(),
        distanceKm: Math.round(distanceKm * 10) / 10, // 소수 첫째 자리까지
        difficulty,
        terrain,
        loop: shape === 'LOOP',
        tip: tip.trim(),
        route: picked?.route,
        region: picked?.place,
      });
      onDone(name.trim());
    } catch (e) {
      setServerError(errorMessage(e));
      setSending(false);
    }
  };

  return (
    <>
      <MyRunPicker selectedId={picked?.id ?? null} onSelect={pickRun} />
      <Field label="코스 이름" value={name} onChangeText={setName} placeholder="예: 석촌호수 한 바퀴" maxLength={30} error={tried ? errors.name : ''} />
      <Field
        label="출발하는 곳"
        value={startPlace}
        onChangeText={setStartPlace}
        placeholder="예: 석촌호수 서호 입구"
        maxLength={30}
        error={tried ? errors.startPlace : ''}
      />
      <Field
        label="거리 (km)"
        value={km}
        onChangeText={setKm}
        placeholder="예: 2.5"
        keyboardType="decimal-pad"
        maxLength={5}
        error={tried ? errors.km : ''}
        hint={distanceKm > 0 && !errors.km ? `1km 6분으로 달리면 약 ${minutesOf({ distanceKm })}분 걸려요` : undefined}
      />
      <Choice label="난이도" options={DIFFICULTY_OPTIONS} value={difficulty} onChange={setDifficulty} />
      <Choice label="길 모양" options={TERRAIN_OPTIONS} value={terrain} onChange={setTerrain} />
      <Choice label="코스 형태" options={SHAPE_OPTIONS} value={shape} onChange={setShape} />
      <Field
        label="처음 달리는 사람에게 한마디"
        optional
        multiline
        value={tip}
        onChangeText={setTip}
        placeholder="예: 화장실은 출발점 옆에 있어요. 저녁엔 자전거가 많아요"
        maxLength={150}
      />
      {serverError ? <Text style={styles.errorText}>{serverError}</Text> : null}
      <PrimaryButton label={sending ? '등록하는 중' : '등록'} disabled={sending} onPress={submit} />
    </>
  );
}

// ───────────────────────── 코스 상세 시트 ─────────────────────────

type DetailProps = {
  course: CourseItem;
  onToast: (msg: string) => void;
  onChanged: () => void; // 저장 · 후기가 바뀌면 목록(별점 · 저장됨)을 다시 받아요
  needLogin: () => boolean; // 로그인했으면 true, 아니면 로그인 안내를 띄우고 false
  onClose: () => void; // 코스를 지우면 시트를 닫아요
};

function CourseDetailSheet({ course, onClose, ...rest }: Omit<DetailProps, 'course'> & { course: CourseItem | null; onClose: () => void }) {
  return (
    <FormSheet visible={course !== null} onClose={onClose} title={course?.name ?? ''} subtitle={course ? courseMeta(course) : undefined}>
      {course ? <CourseDetail key={course.courseId} course={course} onClose={onClose} {...rest} /> : null}
    </FormSheet>
  );
}

function CourseDetail({ course, onToast, onChanged, needLogin, onClose }: DetailProps) {
  const [extra, setExtra] = useState<CourseExtra | null>(null); // 설명 · 팁 · 후기 (시트를 열 때 받아요)
  const [loadError, setLoadError] = useState('');
  const [rating, setRating] = useState(0); // 0이면 아직 안 고름
  const [content, setContent] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false); // "코스 지우기"를 한 번 눌렀는지
  const [reportFor, setReportFor] = useState<number | null>(null); // 신고 이유를 고르는 중인 후기 번호

  // 후기 신고: 이유를 누르면 바로 보내요. 같은 후기를 또 신고하면 서버가 알려 줘요
  const reportReview = async (reviewId: number, reason: string) => {
    setReportFor(null);
    try {
      await sendReport('COURSE_REVIEW', reviewId, reason);
      onToast('신고했어요. 확인 후 조치할게요.');
    } catch (e) {
      onToast(errorMessage(e));
    }
  };

  const loadExtra = () =>
    fetchCourseExtra(course.courseId)
      .then((value) => {
        setExtra(value);
        setLoadError('');
      })
      .catch((e) => setLoadError(errorMessage(e)));

  useEffect(() => {
    loadExtra();
    // 시트를 열 때 한 번만 받아요 (코스가 바뀌면 key가 바뀌어서 이 부품이 새로 만들어져요)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 서버에 바꾸고 → 안내 → 이 시트와 목록을 다시 받아요 */
  const run = async (action: () => Promise<unknown>, done: string) => {
    if (!needLogin()) return false;
    try {
      await action();
      onToast(done);
      onChanged();
      await loadExtra();
      return true;
    } catch (e) {
      onToast(errorMessage(e));
      return false;
    }
  };

  return (
    <>
      <View style={styles.detailNumbers}>
        <View>
          <Text style={styles.detailValue}>{course.distanceKm}km</Text>
          <Text style={styles.detailLabel}>거리</Text>
        </View>
        <View>
          <Text style={styles.detailValue}>약 {minutesOf(course)}분</Text>
          <Text style={styles.detailLabel}>예상 시간</Text>
        </View>
        <View>
          <Text style={styles.detailValue}>{course.reviewCount > 0 ? course.avgRating.toFixed(1) : '-'}</Text>
          <Text style={styles.detailLabel}>별점 ({course.reviewCount})</Text>
        </View>
      </View>

      {/* 어디를 달리는 코스인지: 러닝 결과 화면처럼 길을 노란 선으로 그려요 (흰 점: 출발, 검은 점: 끝). 보기만 해요 */}
      {extra && extra.route.length >= 2 ? (
        // 지도가 손가락을 가져가면 시트를 위아래로 밀 수 없어서 막아 둬요
        <View pointerEvents="none">
          <RunMap points={extra.route.map((p) => ({ ...p, at: 0 }))} live={false} />
        </View>
      ) : null}

      {extra?.description ? <Text style={styles.tipText}>{extra.description}</Text> : null}
      {extra?.beginnerTip ? (
        <View style={styles.tip}>
          <Text style={styles.tipLabel}>처음 달리는 사람에게</Text>
          <Text style={styles.tipText}>{extra.beginnerTip}</Text>
        </View>
      ) : null}

      {/* 지도 경로가 있는 코스만: 바로 달리거나, 전체 화면 상세(고도 · 이 코스를 달린 친구 · 친구와 함께)로 가요.
          경로 없이 등록한 코스는 따라 달릴 길이 없어서 버튼을 숨겨요 */}
      {extra && extra.route.length >= 2 ? (
        <View style={styles.goRow}>
          <Pressable
            style={[styles.goButton, styles.goOutline]}
            onPress={() => {
              onClose();
              router.push({ pathname: '/saved-courses/[id]', params: { id: String(course.courseId) } });
            }}
            accessibilityRole="button">
            <Text style={styles.goOutlineText}>자세히 보기</Text>
          </Pressable>
          <Pressable
            style={[styles.goButton, styles.goMain]}
            onPress={() => {
              onClose();
              router.push({ pathname: '/run/course-detail', params: { id: String(course.courseId) } });
            }}
            accessibilityRole="button">
            <Text style={styles.goMainText}>이 코스로 달리기</Text>
          </Pressable>
        </View>
      ) : null}

      <PrimaryButton
        label={course.saved ? '저장 취소' : '코스 저장'}
        onPress={() => run(() => setCourseSaved(course.courseId, !course.saved), course.saved ? '저장을 취소했어요' : '코스를 저장했어요')}
      />

      {extra === null ? (
        loadError ? (
          <Text style={styles.muted}>후기를 불러오지 못했어요. {loadError}</Text>
        ) : (
          <ActivityIndicator color={Palette.muted} />
        )
      ) : (
        <>
          {/* 후기 쓰기: 한 코스에 한 번만 */}
          <View style={styles.reviewForm}>
            <Text style={styles.reviewTitle}>후기 쓰기</Text>
            {extra.reviewed ? (
              <Text style={styles.muted}>이미 이 코스에 후기를 남겼어요. 아래에서 내 후기를 지우면 다시 쓸 수 있어요.</Text>
            ) : (
              <>
                <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel="별점">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Pressable
                      key={n}
                      onPress={() => setRating(n)}
                      hitSlop={4}
                      accessibilityRole="radio"
                      accessibilityLabel={`${n}점`}
                      accessibilityState={{ selected: rating === n }}>
                      <Text style={[styles.star, n <= rating && styles.starOn]}>★</Text>
                    </Pressable>
                  ))}
                  <Text style={styles.starHint}>{rating === 0 ? '별을 눌러 점수를 골라요' : `${rating}점`}</Text>
                </View>
                <Field
                  label="내용"
                  optional
                  multiline
                  value={content}
                  onChangeText={setContent}
                  placeholder="길 상태, 사람 많은 시간, 좋았던 점을 적어 주세요"
                  maxLength={200}
                />
                <PrimaryButton
                  label="후기 올리기"
                  disabled={rating === 0}
                  onPress={async () => {
                    if (await run(() => addCourseReview(course.courseId, rating, content.trim()), '후기를 올렸어요')) {
                      setRating(0);
                      setContent('');
                    }
                  }}
                />
              </>
            )}
          </View>

          {/* 후기 목록 */}
          <Text style={styles.reviewTitle}>후기 {extra.reviews.length}개</Text>
          {extra.reviews.length === 0 ? (
            <Text style={styles.muted}>첫 후기를 남겨 주세요. 별점이 쌓이면 추천 순서가 바뀌어요.</Text>
          ) : (
            extra.reviews.map((r) => (
              <View key={r.reviewId} style={styles.review}>
                <View style={styles.reviewHead}>
                  <Text style={styles.reviewStars}>
                    {'★'.repeat(r.rating)}
                    {'☆'.repeat(5 - r.rating)}  {r.member?.nickname ?? ''}
                  </Text>
                  <Text style={styles.reviewDate}>{formatAgo(r.createdAt)}</Text>
                </View>
                {r.content ? <Text style={styles.reviewText}>{r.content}</Text> : null}
                {r.mine ? (
                  <Pressable
                    onPress={() => run(() => removeCourseReview(r.reviewId), '후기를 지웠어요')}
                    hitSlop={8}
                    style={styles.reviewDelete}
                    accessibilityRole="button"
                    accessibilityLabel="내 후기 지우기">
                    <Text style={styles.deleteText}>지우기</Text>
                  </Pressable>
                ) : reportFor === r.reviewId ? (
                  // 시트 안이라 창을 하나 더 띄우지 않고, 후기 바로 아래에 이유를 펼쳐요
                  <View style={styles.reportReasons}>
                    {CONTENT_REPORT_REASONS.map((reason) => (
                      <Pressable key={reason} onPress={() => reportReview(r.reviewId, reason)} hitSlop={4} accessibilityRole="button">
                        <Text style={styles.reportReason}>{reason}</Text>
                      </Pressable>
                    ))}
                    <Pressable onPress={() => setReportFor(null)} hitSlop={4} accessibilityRole="button">
                      <Text style={styles.deleteText}>취소</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    onPress={() => needLogin() && setReportFor(r.reviewId)}
                    hitSlop={8}
                    style={styles.reviewDelete}
                    accessibilityRole="button"
                    accessibilityLabel="후기 신고">
                    <Text style={styles.deleteText}>신고</Text>
                  </Pressable>
                )}
              </View>
            ))
          )}
        </>
      )}

      {/* 내가 등록한 코스만: 실수로 누르지 않게 한 번 더 확인해요 */}
      {course.mine ? (
        <View style={styles.dangerArea}>
          {confirmDelete ? (
            <>
              <Text style={styles.muted}>코스를 지우면 다른 사람이 남긴 후기와 저장도 함께 사라지고 되돌릴 수 없어요.</Text>
              <View style={styles.dangerButtons}>
                <SmallButton label="그대로 두기" onPress={() => setConfirmDelete(false)} />
                <SmallButton
                  label="지우기"
                  tone="danger"
                  onPress={async () => {
                    try {
                      await removeCourse(course.courseId);
                      onToast(`"${course.name}" 코스를 지웠어요`);
                      onClose();
                      onChanged();
                    } catch (e) {
                      onToast(errorMessage(e));
                    }
                  }}
                />
              </View>
            </>
          ) : (
            <Pressable onPress={() => setConfirmDelete(true)} hitSlop={8} accessibilityRole="button">
              <Text style={styles.dangerText}>코스 지우기</Text>
            </Pressable>
          )}
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    gap: 10,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  headerBlock: {
    gap: 12,
  },
  loading: {
    marginTop: 60,
  },
  muted: {
    fontSize: 14,
    lineHeight: 20,
    color: Palette.muted,
  },
  pressed: {
    opacity: 0.75,
  },
  savedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Palette.hint,
    backgroundColor: '#FFFFFF',
  },
  checkboxOn: {
    borderColor: Palette.ink,
    backgroundColor: Palette.ink,
  },
  savedToggleText: {
    fontSize: 14,
    fontWeight: '600',
    color: Palette.ink,
  },
  recommend: {
    gap: 6,
    padding: 18,
    borderRadius: 16,
    backgroundColor: Palette.ink,
  },
  recommendLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.accent,
  },
  recommendName: {
    fontSize: 22,
    fontWeight: '900',
    color: Palette.surface,
  },
  recommendNumbers: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginTop: 4,
  },
  recommendKm: {
    fontSize: 36,
    fontWeight: '800',
    color: Palette.surface,
  },
  recommendUnit: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.surface,
  },
  recommendTime: {
    marginLeft: 10,
    fontSize: 14,
    color: '#C9CBD1',
  },
  recommendMeta: {
    fontSize: 13,
    color: '#C9CBD1',
  },
  recommendReason: {
    marginTop: 4,
    fontSize: 12,
    color: '#9AA0AA',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  rowDistance: {
    width: 56,
    alignItems: 'center',
  },
  rowKm: {
    fontSize: 22,
    fontWeight: '800',
    color: Palette.ink,
  },
  rowUnit: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.muted,
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  rowName: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  savedMark: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.muted,
  },
  rowMeta: {
    fontSize: 13,
    color: Palette.muted,
  },
  rowRating: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.ink,
  },
  detailNumbers: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  detailValue: {
    fontSize: 20,
    fontWeight: '800',
    color: Palette.ink,
  },
  detailLabel: {
    fontSize: 12,
    color: Palette.hint,
  },
  tip: {
    gap: 4,
  },
  tipLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.muted,
  },
  tipText: {
    fontSize: 15,
    lineHeight: 22,
    color: Palette.ink,
  },
  reviewForm: {
    gap: 12,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  reviewTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Palette.ink,
  },
  stars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  star: {
    fontSize: 32,
    color: Palette.border,
  },
  starOn: {
    color: Palette.ink,
  },
  starHint: {
    marginLeft: 8,
    fontSize: 13,
    color: Palette.muted,
  },
  review: {
    gap: 6,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  reviewHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  reviewStars: {
    fontSize: 14,
    color: Palette.ink,
  },
  reviewDate: {
    fontSize: 12,
    color: Palette.hint,
  },
  reviewText: {
    fontSize: 14,
    lineHeight: 21,
    color: Palette.ink,
  },
  reviewDelete: {
    alignSelf: 'flex-end',
  },
  goRow: {
    flexDirection: 'row',
    gap: 10,
  },
  goButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 15,
    borderRadius: 14,
  },
  goOutline: {
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  goMain: {
    backgroundColor: Palette.accent,
  },
  goOutlineText: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  goMainText: {
    fontSize: 15,
    fontWeight: '800',
    color: Palette.ink,
  },
  deleteText: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.hint,
  },
  reportReasons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    columnGap: 14,
    rowGap: 8,
  },
  reportReason: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.ink,
    textDecorationLine: 'underline',
  },
  errorText: {
    fontSize: 13,
    color: Palette.alert,
  },
  dangerArea: {
    gap: 10,
    marginTop: 8,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  dangerButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  dangerText: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.alert,
  },
});
