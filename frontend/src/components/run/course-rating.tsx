/**
 * 코스 평가 (Figma: 러닝 결과(성공) - 코스 평가 · 오버레이)
 *
 * - RatingStars: 별 5개. 누른 별까지 노랗게 채워지고, 아래에 "좋았어요" 같은 설명이 붙어요 (후기 쓰기 화면도 같이 써요)
 * - CourseRatingSheet: 결과 화면의 "코스 평가하기"를 누르면 아래에서 올라오는 시트
 *     "여의도 한바퀴 어땠나요?" → 별 고르기 → [후기 쓰기] 또는 [별점만 남기기]
 *     별을 고르기 전에는 두 버튼이 눌리지 않아요.
 */
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/common/bottom-sheet';
import { StarIcon } from '@/components/common/icons';
import { Palette } from '@/constants/theme';
import { RATING_LABELS } from '@/lib/courses';

const EMPTY_STAR = '#E6E8EE'; // 안 고른 별 (연회색)
const EMPTY_STAR_LINE = '#C9CBD1';

export function RatingStars({ value, onChange, size = 40 }: { value: number; onChange: (rating: number) => void; size?: number }) {
  return (
    <View style={styles.starsBox}>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((n) => {
          const on = n <= value;
          return (
            <Pressable
              key={n}
              onPress={() => onChange(n)}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={`별 ${n}개`}
              accessibilityState={{ selected: n === value }}>
              <StarIcon size={size} color={on ? Palette.ink : EMPTY_STAR_LINE} fill={on ? Palette.accent : EMPTY_STAR} />
            </Pressable>
          );
        })}
      </View>
      {/* 고르기 전에는 빈 줄로 높이만 맞춰 둬요 */}
      <Text style={styles.starLabel}>{RATING_LABELS[value] || ' '}</Text>
    </View>
  );
}

export function CourseRatingSheet({
  visible,
  courseName,
  sending,
  onClose,
  onRateOnly,
  onWrite,
}: {
  visible: boolean;
  courseName: string;
  sending: boolean; // 별점만 남기기를 서버에 보내는 중
  onClose: () => void;
  onRateOnly: (rating: number) => void;
  onWrite: (rating: number) => void;
}) {
  const [rating, setRating] = useState(0);
  const ready = rating > 0 && !sending;

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text style={styles.title}>{courseName} 어땠나요?</Text>
      <Text style={styles.caption}>남긴 후기는 다른 러너들에게 큰 도움이 돼요</Text>
      <RatingStars value={rating} onChange={setRating} />
      <Pressable
        style={[styles.primary, !ready && styles.off]}
        onPress={() => onWrite(rating)}
        disabled={!ready}
        accessibilityRole="button"
        accessibilityState={{ disabled: !ready }}>
        <Text style={styles.primaryLabel}>후기 쓰기</Text>
      </Pressable>
      <Pressable
        style={styles.textButton}
        onPress={() => onRateOnly(rating)}
        disabled={!ready}
        accessibilityRole="button"
        accessibilityLabel="별점만 남기기"
        accessibilityState={{ disabled: !ready, busy: sending }}>
        {sending ? <ActivityIndicator color={Palette.ink} /> : <Text style={[styles.textLabel, !ready && styles.textOff]}>별점만 남기기</Text>}
      </Pressable>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: {
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
    color: Palette.ink,
  },
  caption: {
    marginTop: 6,
    textAlign: 'center',
    fontSize: 13,
    color: Palette.muted,
  },
  starsBox: {
    alignItems: 'center',
    gap: 10,
    marginVertical: 20,
  },
  stars: {
    flexDirection: 'row',
    gap: 8,
  },
  starLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  primary: {
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.ink,
  },
  off: {
    opacity: 0.35,
  },
  primaryLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.background,
  },
  textButton: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: Palette.muted,
  },
  textOff: {
    opacity: 0.5,
  },
});
