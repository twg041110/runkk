/**
 * 후기 쓰기 (Figma: 러닝 결과(성공) - 코스 평가 - 후기 작성)
 *
 * 결과 화면 → 코스 평가 시트 → "후기 쓰기"로 들어와요.
 * 주소로 받는 값: courseId(서버 코스 번호), name(코스 이름), summary("4.80km · 28:41 · 오늘 완주"), rating(시트에서 고른 별점)
 *
 * - 별점은 여기서도 바꿀 수 있어요
 * - "어떤 점이 좋았나요?"는 별점이 4 ~ 5점일 때만 보여요 (여러 개 고르기). 서버에 따로 저장해요
 * - 후기 글은 300자까지 (안 써도 등록할 수 있어요)
 * - 후기 등록하기 → 서버에 저장하고 결과 화면으로 돌아가요 (결과 화면이 "후기를 남겼어요"를 띄워요)
 *   한 코스에 후기는 한 번만 쓸 수 있어서, 이미 썼으면 서버 안내("이미 이 코스에 후기를 남겼어요.")를 보여 줘요
 *
 * 서버 연결: POST /api/courses/{id}/reviews { rating, content, goodPoints }
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChevronLeftIcon } from '@/components/common/icons';
import { RatingStars } from '@/components/run/course-rating';
import { Palette } from '@/constants/theme';
import { errorMessage } from '@/lib/api';
import { GOOD_POINTS, sendCourseReview, type GoodPoint } from '@/lib/courses';

const MAX_LENGTH = 300;

export default function CourseReviewScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ courseId: string; name: string; summary: string; rating: string }>();
  const [rating, setRating] = useState(Number(params.rating) || 0);
  const [points, setPoints] = useState<GoodPoint[]>([]);
  const [content, setContent] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const showPoints = rating >= 4; // 좋았던 점은 4 ~ 5점일 때만

  // 안드로이드 뒤로 가기: 결과 화면이 뒤로 가기를 막아 두고 있어서, 여기서 먼저 받아 결과 화면으로 돌아가요
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      router.back();
      return true;
    });
    return () => sub.remove();
  }, []);

  const toggle = (key: GoodPoint) => setPoints((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]));

  const submit = async () => {
    if (rating === 0 || sending) return;
    setSending(true);
    setError('');
    try {
      await sendCourseReview(Number(params.courseId), {
        rating,
        content: content.trim() || undefined,
        // 별점을 3점 이하로 바꿨으면 골라 둔 좋았던 점은 보내지 않아요
        goodPoints: showPoints ? points : [],
      });
      router.back();
    } catch (e) {
      setError(errorMessage(e));
      setSending(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Pressable style={styles.back} onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="뒤로가기">
          <ChevronLeftIcon color={Palette.ink} size={22} />
        </Pressable>
        <Text style={styles.headerTitle}>후기 쓰기</Text>
        <View style={styles.back} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.courseCard}>
          <Text style={styles.courseName}>{params.name}</Text>
          <Text style={styles.courseMeta}>{params.summary}</Text>
        </View>

        <RatingStars value={rating} onChange={setRating} size={36} />

        {showPoints && (
          <View style={styles.points}>
            <Text style={styles.sectionTitle}>어떤 점이 좋았나요? (여러 개 선택)</Text>
            <View style={styles.chips}>
              {GOOD_POINTS.map((p) => {
                const on = points.includes(p.key);
                return (
                  <Pressable
                    key={p.key}
                    style={[styles.chip, on && styles.chipOn]}
                    onPress={() => toggle(p.key)}
                    accessibilityRole="checkbox"
                    aria-checked={on}>
                    <Text style={[styles.chipLabel, on && styles.chipLabelOn]}>{p.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        <View style={styles.inputBox}>
          <TextInput
            style={styles.input}
            value={content}
            onChangeText={setContent}
            placeholder="코스는 어땠나요? 다른 러너들에게 도움이 되는 이야기를 남겨 주세요"
            placeholderTextColor={Palette.hint}
            multiline
            textAlignVertical="top"
            maxLength={MAX_LENGTH}
          />
          <Text style={styles.count}>
            {content.length}/{MAX_LENGTH}
          </Text>
        </View>
        {error !== '' && <Text style={styles.error}>{error}</Text>}
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable
          style={[styles.submit, rating === 0 && styles.submitOff]}
          onPress={submit}
          disabled={rating === 0 || sending}
          accessibilityRole="button"
          accessibilityLabel="후기 등록하기"
          accessibilityState={{ disabled: rating === 0, busy: sending }}>
          {sending ? <ActivityIndicator color={Palette.background} /> : <Text style={styles.submitLabel}>후기 등록하기</Text>}
        </Pressable>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  back: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Palette.ink,
  },
  content: {
    gap: 4,
    paddingTop: 8,
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  courseCard: {
    gap: 4,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  courseName: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  courseMeta: {
    fontSize: 12,
    color: Palette.muted,
  },
  points: {
    gap: 12,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingVertical: 8,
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
    color: Palette.background,
  },
  inputBox: {
    minHeight: 140,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: Palette.ink,
    backgroundColor: Palette.surface,
  },
  input: {
    flex: 1,
    minHeight: 90,
    fontSize: 15,
    lineHeight: 22,
    color: Palette.ink,
  },
  count: {
    alignSelf: 'flex-end',
    fontSize: 12,
    color: Palette.hint,
  },
  error: {
    marginTop: 8,
    fontSize: 13,
    color: Palette.alert,
  },
  bottom: {
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  submit: {
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.ink,
  },
  submitOff: {
    opacity: 0.35,
  },
  submitLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: Palette.background,
  },
});
