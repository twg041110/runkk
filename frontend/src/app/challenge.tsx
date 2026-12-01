/**
 * 이번 주 챌린지 (Figma: 챌린지 상세)
 *
 * - 챌린지 카드: 제목, D-day, 참여 러너 수 · 평균 달성 거리, 평균 진행 막대
 * - 내 진행: 6.2 / 10 km, 목표까지 남은 거리
 * - 참여 러너 TOP 3
 * - 아래 "챌린지 참여하기" 버튼 (누르면 "참여 중"으로 바뀌어요)
 *
 * TODO(API): 챌린지는 서버에 아직 없어요. 지금은 constants/community.ts의 예시예요.
 */
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TopBar } from '@/components/community/parts';
import { CHALLENGE } from '@/constants/community';
import { Palette } from '@/constants/theme';

export default function ChallengeScreen() {
  const insets = useSafeAreaInsets();
  const [joined, setJoined] = useState(false);
  const c = CHALLENGE;
  const left = Math.max(c.goalKm - c.myKm, 0);

  return (
    <View style={styles.screen}>
      <TopBar title="챌린지" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <Text style={styles.heroLabel}>이번 주 챌린지</Text>
            <Text style={styles.dDay}>D-{c.dDay}</Text>
          </View>
          <Text style={styles.heroTitle}>{c.title}</Text>
          <Text style={styles.heroLabel}>
            참여 러너 {c.runners}명 · 평균 {c.averageKm} km 달성
          </Text>
          <Bar ratio={c.averageKm / c.goalKm} color={Palette.accent} track="#2E3137" />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>내 진행</Text>
          <Text style={styles.myKm}>
            {c.myKm}
            <Text style={styles.myGoal}> / {c.goalKm} km</Text>
          </Text>
          <Bar ratio={c.myKm / c.goalKm} color={Palette.ink} track="#E6E8EE" />
          <Text style={styles.caption}>{left > 0 ? `목표까지 ${left.toFixed(1)} km 남았어요` : '목표를 달성했어요!'}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>참여 러너 TOP 3</Text>
          {c.top.map((r, i) => (
            <View key={r.name} style={[styles.rankRow, i > 0 && styles.line]}>
              <Text style={[styles.rank, i === 0 && styles.rankFirst]}>{i + 1}</Text>
              <Text style={styles.rankName}>{r.name}</Text>
              <Text style={styles.rankKm}>{r.km} km</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable style={[styles.button, joined && styles.buttonJoined]} onPress={() => setJoined(!joined)} accessibilityRole="button">
          <Text style={[styles.buttonLabel, joined && styles.buttonLabelJoined]}>{joined ? '참여 중이에요' : '챌린지 참여하기'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** 진행 막대 (ratio: 0 ~ 1) */
function Bar({ ratio, color, track }: { ratio: number; color: string; track: string }) {
  return (
    <View style={[styles.track, { backgroundColor: track }]}>
      <View style={[styles.fill, { width: `${Math.min(ratio, 1) * 100}%`, backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    gap: 16,
    paddingTop: 8,
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  hero: {
    gap: 12,
    padding: 18,
    borderRadius: 24,
    backgroundColor: Palette.ink,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroLabel: {
    fontSize: 12,
    color: '#C9CBD1',
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: Palette.background,
  },
  dDay: {
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
    backgroundColor: Palette.accent,
  },
  track: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 4,
  },
  card: {
    gap: 10,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  myKm: {
    fontSize: 32,
    fontWeight: '700',
    color: Palette.ink,
  },
  myGoal: {
    fontSize: 15,
    fontWeight: '500',
    color: Palette.muted,
  },
  caption: {
    fontSize: 12,
    color: Palette.muted,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  line: {
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  rank: {
    width: 28,
    height: 28,
    lineHeight: 28,
    borderRadius: 14,
    overflow: 'hidden',
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
    backgroundColor: '#E6E8EE',
  },
  rankFirst: {
    backgroundColor: Palette.accent,
  },
  rankName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  rankKm: {
    fontSize: 14,
    color: Palette.muted,
  },
  bottom: {
    paddingTop: 12,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  button: {
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.ink,
  },
  buttonJoined: {
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  buttonLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.accent,
  },
  buttonLabelJoined: {
    color: Palette.ink,
  },
});
