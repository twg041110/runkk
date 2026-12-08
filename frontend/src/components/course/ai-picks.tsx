/**
 * 코스 추천 탭 맨 위 "AI 맞춤 추천" 카드 (lib/ai-picks.ts)
 *
 * - 로그인했으면: 내 기록에 맞는 코스 3개 + 이유 한 줄. 누르면 그 코스 상세 화면이 열려요 (onOpen)
 * - 고르는 동안(10초쯤)은 "AI가 코스를 고르고 있어요"
 * - AI가 바빠서 기본 추천이 오면 "지금은 AI가 바빠서 내 기록으로 골랐어요" 한 줄을 붙여요
 * - 계정 없이 들어오면: 안내 + "로그인하기"(로그인 시트)
 */
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { useLoginGate } from '@/components/common/login-sheet';
import { Palette } from '@/constants/theme';
import { useServerData } from '@/hooks/use-server-data';
import { fetchAiPicks } from '@/lib/ai-picks';
import { hasToken } from '@/lib/api';
import { DIFFICULTY_LABEL } from '@/lib/course-tab';

export function AiPicks({ onOpen }: { onOpen: (courseId: number) => void }) {
  const loggedIn = hasToken();
  const gate = useLoginGate();
  const { data, loading, error, reload } = useServerData(fetchAiPicks, loggedIn);

  return (
    <View style={styles.card}>
      <View style={styles.titleRow}>
        <Text style={styles.badge}>AI</Text>
        <Text style={styles.title}>나에게 맞는 코스</Text>
      </View>

      {!loggedIn ? (
        <>
          <Text style={styles.muted}>로그인하면 내 러닝 기록에 맞는 코스 3개를 AI가 골라 줘요.</Text>
          <Pressable style={styles.button} onPress={() => gate.check()} accessibilityRole="button">
            <Text style={styles.buttonLabel}>로그인하기</Text>
          </Pressable>
        </>
      ) : loading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator color={Palette.muted} />
          <Text style={styles.muted}>AI가 코스를 고르고 있어요</Text>
        </View>
      ) : error && !data ? (
        <>
          <Text style={styles.muted}>추천을 불러오지 못했어요. {error}</Text>
          <Pressable style={styles.button} onPress={reload} accessibilityRole="button">
            <Text style={styles.buttonLabel}>다시 시도</Text>
          </Pressable>
        </>
      ) : data && data.picks.length > 0 ? (
        <>
          {data.picks.map((p, i) => (
            <Pressable
              key={p.course.courseId}
              style={({ pressed }) => [styles.pick, i > 0 && styles.pickLine, pressed && styles.pressed]}
              onPress={() => onOpen(p.course.courseId)}
              accessibilityRole="button"
              accessibilityLabel={`${p.course.name}, ${p.reason}`}>
              <Text style={styles.rank}>{i + 1}</Text>
              <View style={styles.pickBody}>
                <Text style={styles.name} numberOfLines={1}>
                  {p.course.name}
                </Text>
                <Text style={styles.meta}>
                  {p.course.distanceKm}km{p.course.difficulty ? ` · ${DIFFICULTY_LABEL[p.course.difficulty]}` : ''}
                </Text>
                {/* 한국어 줄바꿈: 아이폰은 낱말 단위로, 안드로이드는 줄 길이를 고르게 맞춰서 마지막 글자 "요"만 다음 줄로 떨어지지 않게 */}
                <Text style={styles.reason} lineBreakStrategyIOS="hangul-word" textBreakStrategy="balanced">
                  {p.reason}
                </Text>
              </View>
            </Pressable>
          ))}
          {data.source === 'BASIC' && <Text style={styles.note}>지금은 AI가 바빠서 내 기록으로 골랐어요</Text>}
        </>
      ) : (
        <Text style={styles.muted}>추천할 코스가 아직 없어요.</Text>
      )}
      {gate.sheet}
    </View>
  );
}

// 코스 추천 탭 카드와 같은 크기 · 색
const styles = StyleSheet.create({
  card: {
    gap: 10,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    overflow: 'hidden',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: '900',
    color: Palette.ink,
    backgroundColor: Palette.accent,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: Palette.ink,
  },
  muted: {
    flexShrink: 1,
    fontSize: 14,
    lineHeight: 20,
    color: Palette.muted,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  button: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: Palette.ink,
  },
  buttonLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  pick: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 10,
  },
  pickLine: {
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  pressed: {
    opacity: 0.75,
  },
  rank: {
    width: 24,
    height: 24,
    overflow: 'hidden',
    borderRadius: 12,
    textAlign: 'center',
    lineHeight: 24,
    fontSize: 13,
    fontWeight: '800',
    color: Palette.accent,
    backgroundColor: Palette.ink,
  },
  pickBody: {
    flex: 1,
    gap: 2,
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
  reason: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 19,
    color: Palette.ink,
  },
  note: {
    fontSize: 12,
    color: Palette.hint,
  },
});
