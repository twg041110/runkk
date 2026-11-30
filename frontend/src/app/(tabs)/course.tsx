/**
 * 코스 추천 (탭)
 *
 * 처음에는 코스가 하나도 없는 빈 화면이에요. "코스 등록"으로 직접 입력한 코스만 보여요.
 * (러닝 시작 > 코스 정하기에 있는 예시 코스 3개(constants/courses.ts)는 여기서 쓰지 않아요)
 *
 * - 난이도(전체 / 초급 / 중급 / 상급)와 "저장한 코스만"으로 목록을 걸러요
 * - 맨 위 "추천 코스": 걸러진 코스 중 후기 별점이 가장 높은 코스. 후기가 하나도 없으면 가장 최근에 등록한 코스예요
 * - 코스를 누르면 상세 시트가 열려서 저장, 후기 쓰기(별점 1~5 + 내용), 후기 · 코스 지우기를 할 수 있어요
 *
 * 데이터는 hooks/use-local-data.tsx에 있어요.
 */
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Toast } from '@/components/common/toast';
import {
  Choice,
  EmptyState,
  Field,
  FormSheet,
  PrimaryButton,
  SectionHeader,
  SmallButton,
  TabHeader,
} from '@/components/form/form-parts';
import { Palette } from '@/constants/theme';
import {
  averageRating,
  DIFFICULTY_LABEL,
  useLocalData,
  type CourseItem,
  type Difficulty,
} from '@/hooks/use-local-data';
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
const SHAPE_OPTIONS: { value: CourseItem['shape']; label: string }[] = [
  { value: '순환', label: '순환 (한 바퀴)' },
  { value: '왕복', label: '왕복 (갔다 오기)' },
];

// 1km에 6분으로 달렸을 때 걸리는 시간 (러닝 시작 > 코스 정하기와 같은 기준)
const EASY_PACE_MIN_PER_KM = 6;

export default function CourseScreen() {
  const { courses } = useLocalData();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [savedOnly, setSavedOnly] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null); // 상세 시트를 연 코스
  const [toast, setToast] = useState('');

  const shown = courses.filter((c) => (filter === 'ALL' || c.difficulty === filter) && (!savedOnly || c.saved));
  const pick = recommend(shown);
  const rest = shown.filter((c) => c.id !== pick?.id).sort((a, b) => b.createdAt - a.createdAt);
  const opened = courses.find((c) => c.id === openId) ?? null; // 후기를 쓰면 바로 바뀐 값으로 보이게 id로 찾아요

  return (
    <View style={styles.screen}>
      <TabHeader title="코스 추천" actionLabel={courses.length > 0 ? '코스 등록' : undefined} onAction={() => setAddOpen(true)} />

      <FlatList
        data={courses.length > 0 ? rest : []}
        keyExtractor={(c) => c.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          courses.length > 0 ? (
            <View style={styles.headerBlock}>
              <Choice options={FILTER_OPTIONS} value={filter} onChange={setFilter} />
              <Pressable
                style={styles.savedToggle}
                onPress={() => setSavedOnly((v) => !v)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: savedOnly }}>
                <View style={[styles.checkbox, savedOnly && styles.checkboxOn]} />
                <Text style={styles.savedToggleText}>저장한 코스만 보기</Text>
              </Pressable>

              {pick ? (
                <RecommendCard course={pick} onPress={() => setOpenId(pick.id)} />
              ) : (
                <Text style={styles.muted}>조건에 맞는 코스가 없어요. 다른 난이도를 골라 보세요.</Text>
              )}
              {rest.length > 0 ? <SectionHeader title={`다른 코스 ${rest.length}개`} /> : null}
            </View>
          ) : (
            <EmptyState
              title="아직 등록된 코스가 없어요"
              text={'자주 달리는 길을 코스로 등록해 보세요.\n별점이 쌓이면 평이 좋은 코스부터 추천해요.'}
              actionLabel="첫 코스 등록하기"
              onAction={() => setAddOpen(true)}
            />
          )
        }
        renderItem={({ item }) => <CourseRow course={item} onPress={() => setOpenId(item.id)} />}
      />

      <AddCourseSheet visible={addOpen} onClose={() => setAddOpen(false)} onAdded={(name) => setToast(`"${name}" 코스를 등록했어요`)} />
      <CourseDetailSheet
        course={opened}
        onClose={() => setOpenId(null)}
        onToast={setToast}
      />

      <Toast message={toast} onHide={() => setToast('')} />
    </View>
  );
}

/** 추천 코스 고르기: 별점 평균 → 후기 수 → 최근 등록 순으로 비교해요 */
function recommend(list: CourseItem[]) {
  if (list.length === 0) return null;
  return [...list].sort((a, b) => {
    const ra = averageRating(a) ?? 0;
    const rb = averageRating(b) ?? 0;
    if (rb !== ra) return rb - ra;
    if (b.reviews.length !== a.reviews.length) return b.reviews.length - a.reviews.length;
    return b.createdAt - a.createdAt;
  })[0];
}

function minutesOf(km: number) {
  return Math.round(km * EASY_PACE_MIN_PER_KM);
}

function courseMeta(c: CourseItem) {
  return `${c.region} · ${DIFFICULTY_LABEL[c.difficulty]} · ${c.terrain} · ${c.shape}`;
}

function ratingLabel(c: CourseItem) {
  const avg = averageRating(c);
  return avg === null ? '후기 없음' : `★ ${avg.toFixed(1)} (${c.reviews.length})`;
}

// ───────────────────────── 추천 코스 (검정 칸) ─────────────────────────

function RecommendCard({ course, onPress }: { course: CourseItem; onPress: () => void }) {
  const avg = averageRating(course);
  const reason = avg === null ? '아직 후기가 없어서 가장 최근에 등록한 코스를 보여 줘요' : `후기 ${course.reviews.length}개, 평균 별점 ${avg.toFixed(1)}점`;
  return (
    <Pressable style={({ pressed }) => [styles.recommend, pressed && styles.pressed]} onPress={onPress} accessibilityRole="button">
      <Text style={styles.recommendLabel}>추천 코스</Text>
      <Text style={styles.recommendName}>{course.name}</Text>
      <View style={styles.recommendNumbers}>
        <Text style={styles.recommendKm}>{course.distanceKm}</Text>
        <Text style={styles.recommendUnit}>km</Text>
        <Text style={styles.recommendTime}>약 {minutesOf(course.distanceKm)}분</Text>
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
  const { addCourse } = useLocalData();
  const [name, setName] = useState('');
  const [region, setRegion] = useState('');
  const [km, setKm] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('BEGINNER');
  const [terrain, setTerrain] = useState('평지');
  const [shape, setShape] = useState<CourseItem['shape']>('순환');
  const [tip, setTip] = useState('');
  const [tried, setTried] = useState(false);

  // "5,5"처럼 쉼표로 써도 소수점으로 읽어요
  const distanceKm = Number(km.replace(',', '.'));
  const errors = {
    name: name.trim().length < 2 ? '코스 이름을 2자 이상 입력해 주세요' : '',
    region: region.trim().length === 0 ? '출발하는 곳을 입력해 주세요' : '',
    km: !km.trim() || !Number.isFinite(distanceKm) || distanceKm < 0.5 || distanceKm > 100 ? '거리는 0.5 ~ 100km 사이 숫자로 입력해 주세요' : '',
  };

  const submit = () => {
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    addCourse({
      name: name.trim(),
      region: region.trim(),
      distanceKm: Math.round(distanceKm * 10) / 10, // 소수 첫째 자리까지
      difficulty,
      terrain,
      shape,
      tip: tip.trim(),
    });
    onDone(name.trim());
  };

  return (
    <>
      <Field label="코스 이름" value={name} onChangeText={setName} placeholder="예: 석촌호수 한 바퀴" maxLength={30} error={tried ? errors.name : ''} />
      <Field label="출발하는 곳" value={region} onChangeText={setRegion} placeholder="예: 석촌호수 서호 입구" maxLength={30} error={tried ? errors.region : ''} />
      <Field
        label="거리 (km)"
        value={km}
        onChangeText={setKm}
        placeholder="예: 2.5"
        keyboardType="decimal-pad"
        maxLength={5}
        error={tried ? errors.km : ''}
        hint={distanceKm > 0 && !errors.km ? `1km 6분으로 달리면 약 ${minutesOf(distanceKm)}분 걸려요` : undefined}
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
      <PrimaryButton label="등록" onPress={submit} />
    </>
  );
}

// ───────────────────────── 코스 상세 시트 ─────────────────────────

function CourseDetailSheet({ course, onClose, onToast }: { course: CourseItem | null; onClose: () => void; onToast: (msg: string) => void }) {
  return (
    <FormSheet visible={course !== null} onClose={onClose} title={course?.name ?? ''} subtitle={course ? courseMeta(course) : undefined}>
      {course ? <CourseDetail key={course.id} course={course} onClose={onClose} onToast={onToast} /> : null}
    </FormSheet>
  );
}

function CourseDetail({ course, onClose, onToast }: { course: CourseItem; onClose: () => void; onToast: (msg: string) => void }) {
  const { toggleSaved, addReview, removeReview, removeCourse } = useLocalData();
  const [rating, setRating] = useState(0); // 0이면 아직 안 고름
  const [content, setContent] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <>
      <View style={styles.detailNumbers}>
        <View>
          <Text style={styles.detailValue}>{course.distanceKm}km</Text>
          <Text style={styles.detailLabel}>거리</Text>
        </View>
        <View>
          <Text style={styles.detailValue}>약 {minutesOf(course.distanceKm)}분</Text>
          <Text style={styles.detailLabel}>1km 6분 기준</Text>
        </View>
        <View>
          <Text style={styles.detailValue}>{averageRating(course)?.toFixed(1) ?? '-'}</Text>
          <Text style={styles.detailLabel}>별점 ({course.reviews.length})</Text>
        </View>
      </View>

      {course.tip ? (
        <View style={styles.tip}>
          <Text style={styles.tipLabel}>처음 달리는 사람에게</Text>
          <Text style={styles.tipText}>{course.tip}</Text>
        </View>
      ) : null}

      <PrimaryButton
        label={course.saved ? '저장 취소' : '코스 저장'}
        onPress={() => {
          toggleSaved(course.id);
          onToast(course.saved ? '저장을 취소했어요' : '코스를 저장했어요');
        }}
      />

      {/* 후기 쓰기 */}
      <View style={styles.reviewForm}>
        <Text style={styles.reviewTitle}>후기 쓰기</Text>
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
        <Field label="내용" multiline value={content} onChangeText={setContent} placeholder="길 상태, 사람 많은 시간, 좋았던 점을 적어 주세요" maxLength={200} />
        <PrimaryButton
          label="후기 올리기"
          disabled={rating === 0 || content.trim().length === 0}
          onPress={() => {
            addReview(course.id, rating, content.trim());
            setRating(0);
            setContent('');
            onToast('후기를 올렸어요');
          }}
        />
      </View>

      {/* 후기 목록 */}
      <Text style={styles.reviewTitle}>후기 {course.reviews.length}개</Text>
      {course.reviews.length === 0 ? (
        <Text style={styles.muted}>첫 후기를 남겨 주세요. 별점이 쌓이면 추천 순서가 바뀌어요.</Text>
      ) : (
        course.reviews.map((r) => (
          <View key={r.id} style={styles.review}>
            <View style={styles.reviewHead}>
              <Text style={styles.reviewStars}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</Text>
              <Text style={styles.reviewDate}>{formatAgo(r.createdAt)}</Text>
            </View>
            <Text style={styles.reviewText}>{r.content}</Text>
            <Pressable onPress={() => removeReview(course.id, r.id)} hitSlop={8} style={styles.reviewDelete} accessibilityRole="button" accessibilityLabel="후기 지우기">
              <Text style={styles.deleteText}>지우기</Text>
            </Pressable>
          </View>
        ))
      )}

      {/* 코스 지우기: 한 번 더 확인해요 */}
      <View style={styles.dangerArea}>
        {confirmDelete ? (
          <>
            <Text style={styles.muted}>코스를 지우면 후기도 모두 사라져요.</Text>
            <View style={styles.dangerButtons}>
              <SmallButton label="그대로 두기" onPress={() => setConfirmDelete(false)} />
              <SmallButton
                label="코스 지우기"
                tone="danger"
                onPress={() => {
                  removeCourse(course.id);
                  onToast('코스를 지웠어요');
                  onClose();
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
  deleteText: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.hint,
  },
  dangerArea: {
    gap: 10,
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
