import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  Pressable,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import {
  getRunRecords,
  calculateRunStats,
  getWeeklyGoal,
  setWeeklyGoalStorage,
  clearAllRunRecords,
  RunRecord,
} from '../utils/runStorage';
import {
  getSavedCourses,
  getMyPosts,
  clearSavedCourses,
  clearMyPosts,
} from '../utils/userContentStorage';

const Palette = {
  background: '#F4F5F7',
  ink: '#212124',
  muted: '#767676',
  subText: '#8E9299',
  surface: '#FFFFFF',
  border: '#E5E5E5',
  divider: '#F0F0F2',
  accent: '#D9FA4B',
  beginnerBg: '#DFF3DF',
  beginnerText: '#2B8A3E',
  interBg: '#F6E8CC',
  interText: '#B7791F',
  advBg: '#F9D6D2',
  advText: '#C92A2A',
};

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    saved?: string;
    updatedNickname?: string;
    updatedBio?: string;
    updatedGoal?: string;
    toastMessage?: string;
  }>();

  const [nickname, setNickname] = useState('진환');
  const [bio, setBio] = useState('주 3회 달리는 러너');
  const [weeklyGoal, setWeeklyGoal] = useState(15);
  const [records, setRecords] = useState<RunRecord[]>([]);
  const [savedCourseCount, setSavedCourseCount] = useState(0);
  const [myPostCount, setMyPostCount] = useState(0);
  const [isLevelModalVisible, setIsLevelModalVisible] = useState(false);

  const [toastText, setToastText] = useState<string | null>(null);
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadStoredData = async () => {
    const savedRuns = await getRunRecords();
    setRecords(savedRuns);

    const savedGoal = await getWeeklyGoal();
    setWeeklyGoal(savedGoal);

    const courses = await getSavedCourses();
    setSavedCourseCount(courses.length);

    const posts = await getMyPosts();
    setMyPostCount(posts.length);
  };

  useFocusEffect(
    useCallback(() => {
      loadStoredData();
    }, [])
  );

  const triggerToast = (message: string, clearRouterParams = false) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);

    setToastText(message);
    toastOpacity.setValue(0);
    Animated.timing(toastOpacity, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();

    toastTimerRef.current = setTimeout(() => {
      Animated.timing(toastOpacity, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }).start(() => {
        setToastText(null);
        if (clearRouterParams) {
          router.setParams({ saved: undefined, toastMessage: undefined });
        }
      });
    }, 2500);
  };

  useEffect(() => {
    if (params.updatedNickname) setNickname(params.updatedNickname);
    if (params.updatedBio) setBio(params.updatedBio);
    if (params.updatedGoal) {
      const nextGoal = Number(params.updatedGoal) || 15;
      setWeeklyGoal(nextGoal);
      setWeeklyGoalStorage(nextGoal);
    }

    if (params.toastMessage) {
      triggerToast(params.toastMessage, true);
    } else if (params.saved === 'true') {
      triggerToast('프로필을 저장했어요', true);
    }

    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [
    params.saved,
    params.updatedNickname,
    params.updatedBio,
    params.updatedGoal,
    params.toastMessage,
  ]);

  const stats = calculateRunStats(records);

  const handleCopyCode = () => {
    triggerToast('친구 코드를 복사했어요');
  };

  const handleResetAll = () => {
    Alert.alert(
      '테스트 데이터 전체 초기화',
      '러닝 기록, 저장한 코스, 내가 쓴 글을 모두 0으로 초기화할까요?',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '초기화',
          style: 'destructive',
          onPress: async () => {
            await clearAllRunRecords();
            await clearSavedCourses();
            await clearMyPosts();
            setRecords([]);
            setSavedCourseCount(0);
            setMyPostCount(0);
            triggerToast('모든 기록을 초기 상태로 비웠어요');
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="chevron-left" size={28} color={Palette.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>내 정보</Text>
        <TouchableOpacity style={styles.resetHeaderBtn} onPress={handleResetAll}>
          <Text style={styles.resetHeaderText}>초기화</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.profileCard}>
          <View style={styles.profileTop}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{nickname.trim().charAt(0) || '진'}</Text>
            </View>

            <View style={styles.profileInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.userName}>{nickname}</Text>
                <TouchableOpacity
                  style={styles.levelBadge}
                  activeOpacity={0.7}
                  onPress={() => setIsLevelModalVisible(true)}
                >
                  <Text style={styles.levelText}>{stats.level}</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.userBio}>{bio}</Text>
            </View>

            <TouchableOpacity
              style={styles.editBtn}
              activeOpacity={0.7}
              onPress={() =>
                router.push({
                  pathname: '/profile-edit' as any,
                  params: { currentNickname: nickname, currentBio: bio },
                })
              }
            >
              <Text style={styles.editBtnText}>프로필 수정</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.codeBar} activeOpacity={0.8} onPress={handleCopyCode}>
            <View style={styles.codeLeft}>
              <Text style={styles.codeLabel}>내 친구 코드</Text>
              <Text style={styles.codeValue}>RKK-4821</Text>
            </View>
            <Text style={styles.copyText}>복사</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.statsCard}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>총 거리</Text>
            <Text style={styles.statValue}>
              {stats.totalDistanceText} <Text style={styles.statUnit}>km</Text>
            </Text>
          </View>

          <View style={styles.statBox}>
            <Text style={styles.statLabel}>러닝 횟수</Text>
            <Text style={styles.statValue}>
              {stats.count} <Text style={styles.statUnit}>회</Text>
            </Text>
          </View>

          <View style={styles.statBox}>
            <Text style={styles.statLabel}>평균 페이스</Text>
            <Text style={styles.statValue}>{stats.avgPaceText}</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.goalCard}
          activeOpacity={0.8}
          onPress={() =>
            router.push({
              pathname: '/goal-edit' as any,
              params: { currentGoal: String(weeklyGoal), from: 'profile' },
            })
          }
        >
          <View style={styles.goalLeft}>
            <Text style={styles.goalTitle}>주간 목표</Text>
            <Text style={styles.goalSub}>매주 달릴 거리를 정해요</Text>
          </View>
          <View style={styles.goalRight}>
            <Text style={styles.goalValue}>
              {weeklyGoal} <Text style={styles.goalUnit}>km</Text>
            </Text>
            <Feather name="chevron-right" size={20} color="#A0A5B1" />
          </View>
        </TouchableOpacity>

        <View style={styles.menuCard}>
          <TouchableOpacity
            style={[styles.menuRow, styles.rowBorder]}
            activeOpacity={0.7}
            onPress={() => router.push('/my-records' as any)}
          >
            <Text style={styles.menuTitle}>내 러닝 기록</Text>
            <View style={styles.menuRight}>
              <Text style={styles.menuCount}>{stats.count}개</Text>
              <Feather name="chevron-right" size={20} color="#A0A5B1" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuRow, styles.rowBorder]}
            activeOpacity={0.7}
            onPress={() => router.push('/record-stats' as any)}
          >
            <Text style={styles.menuTitle}>기록 통계</Text>
            <View style={styles.menuRight}>
              <Text style={styles.menuCount}>주간 · 월간</Text>
              <Feather name="chevron-right" size={20} color="#A0A5B1" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuRow, styles.rowBorder]}
            activeOpacity={0.7}
            onPress={() => router.push('/saved-courses' as any)}
          >
            <Text style={styles.menuTitle}>저장한 코스</Text>
            <View style={styles.menuRight}>
              <Text style={styles.menuCount}>{savedCourseCount}개</Text>
              <Feather name="chevron-right" size={20} color="#A0A5B1" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuRow, styles.rowBorder]}
            activeOpacity={0.7}
            onPress={() => router.push('/schedule' as any)}
          >
            <Text style={styles.menuTitle}>일정</Text>
            <View style={styles.menuRight}>
              <Feather name="chevron-right" size={20} color="#A0A5B1" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuRow, styles.rowBorder]}
            activeOpacity={0.7}
            onPress={() =>
              router.push({
                pathname: '/community' as any,
                params: { initialFilter: 'mine' },
              })
            }
          >
            <Text style={styles.menuTitle}>내가 쓴 글</Text>
            <View style={styles.menuRight}>
              <Text style={styles.menuCount}>{myPostCount}개</Text>
              <Feather name="chevron-right" size={20} color="#A0A5B1" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            activeOpacity={0.7}
            onPress={() => Alert.alert('설정', '앱 환경설정 메뉴입니다.')}
          >
            <Text style={styles.menuTitle}>설정</Text>
            <View style={styles.menuRight}>
              <Feather name="chevron-right" size={20} color="#A0A5B1" />
            </View>
          </TouchableOpacity>
        </View>

        <View style={{ height: 90 }} />
      </ScrollView>

      {toastText && (
        <Animated.View
          style={[
            styles.toastContainer,
            { bottom: Math.max(insets.bottom, 20), opacity: toastOpacity },
          ]}
        >
          <Feather name="check" size={18} color={Palette.accent} />
          <Text style={styles.toastText}>{toastText}</Text>
        </Animated.View>
      )}

      <Modal
        visible={isLevelModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsLevelModalVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setIsLevelModalVisible(false)}>
          <Pressable
            style={[styles.sheetContainer, { paddingBottom: Math.max(insets.bottom, 24) }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>내 레벨은 기록으로 정해져요</Text>
            <Text style={styles.sheetSub}>최근 4주 동안 한 번에 달린 평균 거리로 정해요</Text>

            <View style={styles.levelDarkCard}>
              <View style={styles.levelDarkTop}>
                <Text style={styles.levelDarkTitle}>{stats.level}</Text>
                <Text style={styles.levelDarkAvg}>1회 평균 {stats.avgDistanceText}km</Text>
              </View>
              <View style={styles.levelTrack}>
                <View style={[styles.levelTrackFill, { width: `${stats.levelProgressPercent}%` }]} />
              </View>
              <Text style={styles.levelDarkHint}>{stats.levelHint}</Text>
            </View>

            <View style={styles.tierBox}>
              <View style={styles.tierRow}>
                <View style={styles.tierLeft}>
                  <View style={[styles.tierPill, { backgroundColor: Palette.beginnerBg }]}>
                    <Text style={[styles.tierPillText, { color: Palette.beginnerText }]}>초급</Text>
                  </View>
                  <Text style={styles.tierRule}>1회 평균 5km 미만</Text>
                </View>
                {stats.level === '초급' && <Text style={styles.tierNow}>지금</Text>}
              </View>

              <View style={styles.tierRow}>
                <View style={styles.tierLeft}>
                  <View style={[styles.tierPill, { backgroundColor: Palette.interBg }]}>
                    <Text style={[styles.tierPillText, { color: Palette.interText }]}>중급</Text>
                  </View>
                  <Text style={styles.tierRule}>1회 평균 5~10km</Text>
                </View>
                {stats.level === '중급' && <Text style={styles.tierNow}>지금</Text>}
              </View>

              <View style={styles.tierRow}>
                <View style={styles.tierLeft}>
                  <View style={[styles.tierPill, { backgroundColor: Palette.advBg }]}>
                    <Text style={[styles.tierPillText, { color: Palette.advText }]}>숙련자</Text>
                  </View>
                  <Text style={styles.tierRule}>1회 평균 10km 이상</Text>
                </View>
                {stats.level === '숙련자' && <Text style={styles.tierNow}>지금</Text>}
              </View>
            </View>

            <Text style={styles.recalcNote}>매주 월요일, 최근 4주 기록으로 다시 계산해요</Text>

            <TouchableOpacity
              style={styles.confirmBtn}
              activeOpacity={0.85}
              onPress={() => setIsLevelModalVisible(false)}
            >
              <Text style={styles.confirmBtnText}>확인</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 52 },
  backBtn: { width: 52, height: 40, justifyContent: 'center' },
  resetHeaderBtn: { width: 52, height: 40, alignItems: 'flex-end', justifyContent: 'center' },
  resetHeaderText: { fontSize: 13, fontWeight: '700', color: Palette.subText },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: Palette.ink },
  content: { paddingHorizontal: 20, paddingTop: 8 },
  profileCard: { backgroundColor: Palette.surface, borderRadius: 22, padding: 20, borderWidth: 1, borderColor: Palette.border, marginBottom: 14 },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18 },
  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: Palette.ink, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 24, fontWeight: '900', color: Palette.accent },
  profileInfo: { flex: 1, gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  userName: { fontSize: 20, fontWeight: '900', color: Palette.ink },
  levelBadge: { backgroundColor: Palette.beginnerBg, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  levelText: { fontSize: 11, fontWeight: '700', color: Palette.beginnerText },
  userBio: { fontSize: 13, color: Palette.muted },
  editBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: Palette.border, backgroundColor: Palette.surface },
  editBtnText: { fontSize: 12, fontWeight: '700', color: Palette.ink },
  codeBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: Palette.background, borderRadius: 12, paddingVertical: 13, paddingHorizontal: 16 },
  codeLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  codeLabel: { fontSize: 13, color: Palette.subText, fontWeight: '500' },
  codeValue: { fontSize: 14, fontWeight: '800', color: Palette.ink, letterSpacing: 0.3 },
  copyText: { fontSize: 13, fontWeight: '600', color: Palette.muted },
  statsCard: { backgroundColor: Palette.ink, borderRadius: 22, paddingVertical: 22, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  statBox: { flex: 1, alignItems: 'center', gap: 6 },
  statLabel: { fontSize: 12, color: '#A0A0A0', fontWeight: '500' },
  statValue: { fontSize: 22, fontWeight: '900', color: Palette.surface },
  statUnit: { fontSize: 13, fontWeight: '600', color: Palette.surface },
  goalCard: { backgroundColor: Palette.surface, borderRadius: 20, paddingVertical: 18, paddingHorizontal: 20, borderWidth: 1, borderColor: Palette.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  goalLeft: { gap: 4 },
  goalTitle: { fontSize: 16, fontWeight: '800', color: Palette.ink },
  goalSub: { fontSize: 13, color: Palette.subText },
  goalRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  goalValue: { fontSize: 22, fontWeight: '900', color: Palette.ink },
  goalUnit: { fontSize: 14, fontWeight: '700', color: Palette.ink },
  menuCard: { backgroundColor: Palette.surface, borderRadius: 20, borderWidth: 1, borderColor: Palette.border, overflow: 'hidden' },
  menuRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 18, paddingHorizontal: 20 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: Palette.divider },
  menuTitle: { fontSize: 16, fontWeight: '700', color: Palette.ink },
  menuRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  menuCount: { fontSize: 14, fontWeight: '500', color: Palette.subText },
  toastContainer: { position: 'absolute', left: 20, right: 20, height: 54, borderRadius: 16, backgroundColor: Palette.ink, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 12 },
  toastText: { fontSize: 15, fontWeight: '700', color: Palette.surface },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.45)', justifyContent: 'flex-end' },
  sheetContainer: { backgroundColor: Palette.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 12 },
  sheetHandle: { width: 44, height: 4, borderRadius: 2, backgroundColor: '#D1D5DB', alignSelf: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 22, fontWeight: '900', color: Palette.ink, marginBottom: 6 },
  sheetSub: { fontSize: 14, color: Palette.muted, marginBottom: 20 },
  levelDarkCard: { backgroundColor: Palette.ink, borderRadius: 20, padding: 20, marginBottom: 14 },
  levelDarkTop: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginBottom: 14 },
  levelDarkTitle: { fontSize: 26, fontWeight: '900', color: Palette.surface },
  levelDarkAvg: { fontSize: 14, fontWeight: '600', color: '#D1D5DB' },
  levelTrack: { height: 8, borderRadius: 999, backgroundColor: '#3A3D45', overflow: 'hidden', marginBottom: 14 },
  levelTrackFill: { height: '100%', borderRadius: 999, backgroundColor: Palette.accent },
  levelDarkHint: { fontSize: 13, color: '#D1D5DB' },
  tierBox: { backgroundColor: Palette.background, borderRadius: 18, paddingVertical: 16, paddingHorizontal: 18, gap: 14, marginBottom: 14 },
  tierRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tierLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tierPill: { width: 52, paddingVertical: 4, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  tierPillText: { fontSize: 12, fontWeight: '800' },
  tierRule: { fontSize: 15, fontWeight: '700', color: Palette.ink },
  tierNow: { fontSize: 13, fontWeight: '600', color: Palette.muted },
  recalcNote: { fontSize: 12, color: Palette.subText, marginBottom: 20 },
  confirmBtn: { backgroundColor: Palette.ink, borderRadius: 16, paddingVertical: 17, alignItems: 'center', justifyContent: 'center' },
  confirmBtnText: { fontSize: 16, fontWeight: '700', color: Palette.surface },
});