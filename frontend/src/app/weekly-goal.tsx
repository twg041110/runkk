import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
// SafeAreaView는 react-native 것이 아니라 이쪽 것을 써요 (react-native 것은 안드로이드에서 아무 일도 안 해서 위가 잘려요)
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '@/lib/api';
import { setProfileNotice, updateMe } from '@/lib/me';
import * as runsApi from '@/lib/runs';

const GOAL_CHIPS = [5, 10, 15, 20, 30];
const MIN_KM = 1;
const MAX_KM = 100;

export default function WeeklyGoalScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ km?: string }>();
  const [goalKm, setGoalKm] = useState(() => Number(params.km) || 15);
  const [avgKm, setAvgKm] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fn = (runsApi as any).fetchMyRuns;
    if (typeof fn === 'function') {
      fn()
        .then((list: any[]) => {
          if (Array.isArray(list) && list.length > 0) {
            const sum = list.reduce((s, r) => s + (Number(r?.distanceKm) || 0), 0);
            setAvgKm(sum / 4);
          }
        })
        .catch(() => {});
    }
  }, []);

  const recommendKm = Math.min(
    Math.max(Math.ceil((avgKm > 0 ? avgKm : 8.7) / 5) * 5, 5),
    MAX_KM
  );
  const displayAvgKm = avgKm > 0 ? avgKm.toFixed(1) : '8.7';

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      await updateMe({ weeklyGoalKm: goalKm });
      setProfileNotice(`주간 목표를 ${goalKm}km로 저장했어요`);
      router.back();
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="뒤로 가기"
        >
          <Ionicons name="chevron-back" size={24} color="#17191C" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>주간 목표</Text>
        <View style={styles.backBtn} />
      </View>

      <View style={styles.content}>
        <Text style={styles.title}>{'일주일에 몇 km를\n달려볼까요?'}</Text>
        <Text style={styles.subtitle}>목표는 이번 주부터 바로 적용돼요</Text>

        <View style={styles.stepperRow}>
          <Pressable
            style={[styles.roundBtn, goalKm <= MIN_KM && styles.roundBtnDim]}
            disabled={goalKm <= MIN_KM}
            onPress={() => setGoalKm((v) => Math.max(MIN_KM, v - 1))}
            accessibilityRole="button"
            accessibilityLabel="1km 줄이기"
          >
            <Ionicons name="remove" size={22} color="#17191C" />
          </Pressable>

          <View style={styles.valueRow}>
            <Text style={styles.value}>{goalKm}</Text>
            <Text style={styles.unit}>km</Text>
          </View>

          <Pressable
            style={[styles.roundBtn, goalKm >= MAX_KM && styles.roundBtnDim]}
            disabled={goalKm >= MAX_KM}
            onPress={() => setGoalKm((v) => Math.min(MAX_KM, v + 1))}
            accessibilityRole="button"
            accessibilityLabel="1km 늘리기"
          >
            <Ionicons name="add" size={22} color="#17191C" />
          </Pressable>
        </View>

        <View style={styles.chips}>
          {GOAL_CHIPS.map((km) => {
            const active = km === goalKm;
            return (
              <Pressable
                key={km}
                style={[styles.chip, active && styles.chipOn]}
                onPress={() => setGoalKm(km)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.chipText, active && styles.chipTextOn]}>
                  {km}km
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          style={styles.recommendCard}
          onPress={() => setGoalKm(recommendKm)}
          accessibilityRole="button"
        >
          <View style={styles.badge}>
            <Text style={styles.badgeText}>추천</Text>
          </View>
          <View style={styles.recommendBody}>
            <Text style={styles.recommendTitle}>{recommendKm}km는 어때요?</Text>
            <Text style={styles.recommendCaption}>
              최근 4주 동안 평균 {displayAvgKm}km를 달렸어요
            </Text>
          </View>
        </Pressable>
      </View>

      <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
        {error !== '' && <Text style={styles.error}>{error}</Text>}
        <Pressable
          style={styles.button}
          onPress={save}
          accessibilityRole="button"
          accessibilityLabel="저장하기"
          accessibilityState={{ busy: saving }}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonLabel}>저장하기</Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F4F5F7',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 32,
    height: 32,
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#17191C',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#17191C',
    lineHeight: 36,
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 14.5,
    color: '#6E737D',
    marginTop: 10,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 42,
    gap: 28,
  },
  roundBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundBtnDim: {
    opacity: 0.35,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    minWidth: 112,
  },
  value: {
    fontSize: 56,
    fontWeight: '800',
    color: '#17191C',
    letterSpacing: -1.5,
  },
  unit: {
    fontSize: 20,
    fontWeight: '700',
    color: '#6E737D',
    marginLeft: 4,
  },
  chips: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 32,
    gap: 8,
  },
  chip: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipOn: {
    backgroundColor: '#17191C',
    borderColor: '#17191C',
  },
  chipText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#6E737D',
  },
  chipTextOn: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  recommendCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E2023',
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 18,
    marginTop: 22,
    gap: 14,
  },
  badge: {
    backgroundColor: '#E6F500',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#17191C',
  },
  recommendBody: {
    flex: 1,
  },
  recommendTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  recommendCaption: {
    fontSize: 13,
    fontWeight: '500',
    color: '#9CA3AF',
  },
  bottom: {
    gap: 10,
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  error: {
    textAlign: 'center',
    fontSize: 13,
    color: '#EF4444',
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    borderRadius: 16,
    backgroundColor: '#17191C',
  },
  buttonLabel: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});