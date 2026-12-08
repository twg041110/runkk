import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Palette } from '@/constants/theme';
import {
  clearAllRunRecords,
  formatDuration,
  formatPace,
  getRunRecords,
  STORAGE_KEYS,
} from '@/utils/runStorage';

const SAVED_COURSES_KEY = '@runkk_saved_courses';
const MY_POSTS_KEY = '@runkk_my_posts';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const [totalKm, setTotalKm] = useState(0);
  const [totalRuns, setTotalRuns] = useState(0);
  const [totalDurationSec, setTotalDurationSec] = useState(0);
  const [avgPaceSec, setAvgPaceSec] = useState(0);
  const [goalKm, setGoalKm] = useState(15);
  const [bestWeekKm, setBestWeekKm] = useState(0);
  const [savedCourseCount, setSavedCourseCount] = useState(0);
  const [myPostCount, setMyPostCount] = useState(0);

  const loadProfileData = useCallback(async () => {
    try {
      const [records, goalRaw, bestRaw, coursesRaw, postsRaw] = await Promise.all([
        getRunRecords(),
        AsyncStorage.getItem(STORAGE_KEYS.GOAL_KM),
        AsyncStorage.getItem(STORAGE_KEYS.BEST_WEEK_KM),
        AsyncStorage.getItem(SAVED_COURSES_KEY),
        AsyncStorage.getItem(MY_POSTS_KEY),
      ]);

      let distanceSum = 0;
      let durationSum = 0;

      for (const rec of records) {
        distanceSum += Number(rec.distanceKm) || 0;
        durationSum += Number(rec.durationSec) || 0;
      }

      setTotalKm(distanceSum);
      setTotalRuns(records.length);
      setTotalDurationSec(durationSum);
      setAvgPaceSec(distanceSum > 0 ? durationSum / distanceSum : 0);
      setGoalKm(goalRaw ? Number(goalRaw) : 15);
      setBestWeekKm(bestRaw ? Number(bestRaw) : 0);

      const courses = coursesRaw ? JSON.parse(coursesRaw) : [];
      const posts = postsRaw ? JSON.parse(postsRaw) : [];
      setSavedCourseCount(Array.isArray(courses) ? courses.length : 0);
      setMyPostCount(Array.isArray(posts) ? posts.length : 0);
    } catch (e) {
      console.warn('내 정보 데이터 로드 실패:', e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfileData();
    }, [loadProfileData])
  );

  const handleResetRecords = () => {
    Alert.alert(
      '러닝 기록 초기화',
      '저장된 모든 러닝 기록과 주간 최고기록을 0으로 초기화할까요?',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '초기화',
          style: 'destructive',
          onPress: async () => {
            await clearAllRunRecords();
            await loadProfileData();
          },
        },
      ]
    );
  };

  const handleClearUserContent = async () => {
    await AsyncStorage.multiSet([
      [SAVED_COURSES_KEY, JSON.stringify([])],
      [MY_POSTS_KEY, JSON.stringify([])],
    ]);
    setSavedCourseCount(0);
    setMyPostCount(0);
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="뒤로 가기">
          <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
            <Path
              d="M15 18L9 12L15 6"
              stroke={Palette.ink}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Pressable>
        <Text style={styles.headerTitle}>내 정보</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>나</Text>
          </View>
          <View style={styles.profileMeta}>
            <Text style={styles.nickname}>런크크 러너</Text>
            <Text style={styles.subMeta}>
              주간 목표 {goalKm} km · 주간 최고 {bestWeekKm.toFixed(1)} km
            </Text>
          </View>
        </View>

        <View style={styles.statsGrid}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>총 누적 거리</Text>
            <Text style={styles.statValue}>{totalKm.toFixed(1)} km</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>총 러닝 횟수</Text>
            <Text style={styles.statValue}>{totalRuns}회</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>총 러닝 시간</Text>
            <Text style={styles.statValue}>{formatDuration(totalDurationSec)}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>평균 페이스</Text>
            <Text style={styles.statValue}>{formatPace(avgPaceSec)}</Text>
          </View>
        </View>

        <View style={styles.menuCard}>
          <Pressable
            style={styles.menuRow}
            onPress={() => router.push('/record-stats' as any)}
            accessibilityRole="button">
            <Text style={styles.menuTitle}>기록 통계 보기</Text>
            <Text style={styles.menuArrow}>›</Text>
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            style={styles.menuRow}
            onPress={() => router.push('/my-records' as any)}
            accessibilityRole="button">
            <Text style={styles.menuTitle}>내 러닝 기록</Text>
            <Text style={styles.menuSub}>{totalRuns}개 ›</Text>
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            style={styles.menuRow}
            onPress={() => router.push('/settings/notifications')}
            accessibilityRole="button">
            <Text style={styles.menuTitle}>알림 설정</Text>
            <Text style={styles.menuArrow}>›</Text>
          </Pressable>
        </View>

        <View style={styles.menuCard}>
          <View style={styles.menuRow}>
            <Text style={styles.menuTitle}>저장한 코스 / 내 게시글</Text>
            <Text style={styles.menuSub}>
              {savedCourseCount}개 / {myPostCount}개
            </Text>
          </View>
          <View style={styles.divider} />
          <Pressable
            style={styles.menuRow}
            onPress={handleClearUserContent}
            accessibilityRole="button">
            <Text style={styles.menuTitle}>저장한 코스 · 게시글 비우기</Text>
            <Text style={styles.menuArrow}>›</Text>
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            style={styles.menuRow}
            onPress={handleResetRecords}
            accessibilityRole="button">
            <Text style={styles.dangerText}>러닝 기록 전체 초기화</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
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
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backButton: {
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
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 32,
    gap: 14,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 20,
    borderRadius: 20,
    backgroundColor: Palette.ink,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: Palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '900',
    color: Palette.ink,
  },
  profileMeta: {
    gap: 4,
    flex: 1,
  },
  nickname: {
    fontSize: 19,
    fontWeight: '800',
    color: Palette.surface,
  },
  subMeta: {
    fontSize: 13,
    color: '#C9CBD1',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statBox: {
    width: '48.5%',
    padding: 16,
    borderRadius: 18,
    backgroundColor: Palette.surface,
    gap: 6,
  },
  statLabel: {
    fontSize: 12,
    color: Palette.muted,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    color: Palette.ink,
  },
  menuCard: {
    borderRadius: 20,
    backgroundColor: Palette.surface,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Palette.ink,
  },
  menuSub: {
    fontSize: 13,
    color: Palette.muted,
  },
  menuArrow: {
    fontSize: 20,
    color: Palette.muted,
  },
  divider: {
    height: 1,
    backgroundColor: '#F0F1F4',
  },
  dangerText: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.alert,
  },
});