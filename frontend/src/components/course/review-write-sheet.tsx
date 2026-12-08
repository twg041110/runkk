/**
 * 코스 후기 쓰기 시트 (코스 상세 화면의 "후기 쓰기")
 *
 * 별점(1~5)을 고르고 글(없어도 돼요)을 적어 올려요. 한 코스에 한 번만 쓸 수 있어요 (서버 규칙).
 * 예전에는 코스 추천 탭의 상세 시트 안에 있던 칸이에요. 코스 상세를 한 화면으로 합치면서 옮겼어요.
 * 서버: POST /api/courses/{id}/reviews
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Field, FormSheet, PrimaryButton } from '@/components/form/form-parts';
import { Palette } from '@/constants/theme';
import { errorMessage } from '@/lib/api';
import { addCourseReview } from '@/lib/course-tab';

type Props = {
  visible: boolean;
  courseId: number;
  courseName: string;
  onClose: () => void;
  onDone: () => void; // 올린 뒤 (화면이 후기를 다시 받아요)
};

export function ReviewWriteSheet({ visible, courseId, courseName, onClose, onDone }: Props) {
  const [rating, setRating] = useState(0); // 0이면 아직 안 고름
  const [content, setContent] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (rating === 0 || sending) return;
    setSending(true);
    setError('');
    try {
      await addCourseReview(courseId, rating, content.trim());
      setRating(0);
      setContent('');
      onClose();
      onDone();
    } catch (e) {
      setError(errorMessage(e));
    }
    setSending(false);
  };

  return (
    <FormSheet visible={visible} onClose={onClose} title="후기 쓰기" subtitle={courseName}>
      <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel="별점">
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setRating(n)} hitSlop={4} accessibilityRole="radio" accessibilityLabel={`${n}점`} accessibilityState={{ selected: rating === n }}>
            <Text style={[styles.star, n <= rating && styles.starOn]}>★</Text>
          </Pressable>
        ))}
        <Text style={styles.hint}>{rating === 0 ? '별을 눌러 점수를 골라요' : `${rating}점`}</Text>
      </View>
      <Field label="내용" optional multiline value={content} onChangeText={setContent} placeholder="길 상태, 사람 많은 시간, 좋았던 점을 적어 주세요" maxLength={200} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <PrimaryButton label={sending ? '올리는 중' : '후기 올리기'} disabled={rating === 0 || sending} onPress={submit} />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  stars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  star: {
    fontSize: 32,
    color: Palette.border,
  },
  starOn: {
    color: Palette.ink,
  },
  hint: {
    marginLeft: 8,
    fontSize: 13,
    color: Palette.muted,
  },
  error: {
    fontSize: 13,
    color: Palette.alert,
  },
});
