import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';

const Palette = {
  background: '#F4F5F7',
  ink: '#212124',
  muted: '#767676',
  surface: '#FFFFFF',
  border: '#E5E5E5',
  accent: '#D9FA4B',
};

const OPTIONS = [5, 10, 15, 20, 30];

export default function GoalEditScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    currentGoal?: string;
    from?: string;
  }>();

  const initialGoal = params.currentGoal ? Number(params.currentGoal) || 15 : 15;
  const [goal, setGoal] = useState(initialGoal);

  const handleSave = () => {
    const returnPath = params.from === 'weekly-record' ? '/weekly-record' : '/profile';

    if (router.canDismiss()) {
      router.dismissAll();
    }
    router.replace({
      pathname: returnPath as any,
      params: {
        updatedGoal: String(goal),
        toastMessage: `주간 목표를 ${goal}km로 저장했어요`,
      },
    });
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Feather name="chevron-left" size={28} color={Palette.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>주간 목표</Text>
        <View style={styles.backButton} />
      </View>

      <View style={styles.content}>
        <Text style={styles.mainTitle}>
          일주일에 몇 km를{'\n'}달려볼까요?
        </Text>
        <Text style={styles.subTitle}>목표는 이번 주부터 바로 적용돼요</Text>

        {/* 증감 컨트롤러 */}
        <View style={styles.counterBox}>
          <TouchableOpacity
            style={styles.circleBtn}
            onPress={() => setGoal((prev) => Math.max(1, prev - 1))}
          >
            <Feather name="minus" size={24} color={Palette.ink} />
          </TouchableOpacity>
          <Text style={styles.goalText}>
            {goal} <Text style={styles.goalUnit}>km</Text>
          </Text>
          <TouchableOpacity
            style={styles.circleBtn}
            onPress={() => setGoal((prev) => prev + 1)}
          >
            <Feather name="plus" size={24} color={Palette.ink} />
          </TouchableOpacity>
        </View>

        {/* 칩 선택기 */}
        <View style={styles.chipRow}>
          {OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt}
              style={[styles.chip, goal === opt && styles.chipActive]}
              onPress={() => setGoal(opt)}
            >
              <Text style={[styles.chipText, goal === opt && styles.chipTextActive]}>
                {opt}km
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* 추천 배너 */}
        <View style={styles.recommendBanner}>
          <View style={styles.recommendBadge}>
            <Text style={styles.badgeText}>추천</Text>
          </View>
          <View>
            <Text style={styles.recommendTitle}>10km는 어때요?</Text>
            <Text style={styles.recommendSub}>최근 4주 동안 평균 8.7km를 달렸어요</Text>
          </View>
        </View>
      </View>

      {/* 하단 고정 버튼 */}
      <View style={styles.bottomArea}>
        <TouchableOpacity style={styles.saveButton} activeOpacity={0.85} onPress={handleSave}>
          <Text style={styles.saveButtonText}>저장하기</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 56,
  },
  backButton: { width: 40, height: 40, justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: Palette.ink },
  content: { flex: 1, paddingHorizontal: 24, paddingTop: 30 },
  mainTitle: { fontSize: 28, fontWeight: '900', color: Palette.ink, lineHeight: 38 },
  subTitle: { fontSize: 14, color: Palette.muted, marginTop: 12 },
  counterBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 50,
    marginBottom: 40,
    gap: 30,
  },
  circleBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalText: { fontSize: 60, fontWeight: '900', color: Palette.ink },
  goalUnit: { fontSize: 24, fontWeight: '600' },
  chipRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 30 },
  chip: {
    flex: 1,
    paddingVertical: 12,
    marginHorizontal: 4,
    borderRadius: 999,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
  },
  chipActive: { backgroundColor: Palette.ink, borderColor: Palette.ink },
  chipText: { fontSize: 14, fontWeight: '600', color: Palette.muted },
  chipTextActive: { color: Palette.surface },
  recommendBanner: {
    backgroundColor: Palette.ink,
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  recommendBadge: {
    backgroundColor: Palette.accent,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: { fontSize: 12, fontWeight: 'bold', color: Palette.ink },
  recommendTitle: { fontSize: 15, fontWeight: 'bold', color: Palette.surface, marginBottom: 4 },
  recommendSub: { fontSize: 12, color: '#A0A0A0' },
  bottomArea: { paddingHorizontal: 24, paddingBottom: 30, paddingTop: 10 },
  saveButton: {
    backgroundColor: Palette.ink,
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: 'center',
  },
  saveButtonText: { color: Palette.surface, fontSize: 16, fontWeight: 'bold' },
});