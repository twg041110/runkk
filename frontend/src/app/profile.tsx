import { fetchPostPage } from '@/lib/posts';
import { fetchSavedCourses } from '@/lib/courses';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useLoginGate } from '@/components/common/login-sheet';
import { hasToken } from '@/lib/api';
import { Toast } from '@/components/common/toast';
import { fetchMe, takeProfileNotice } from '@/lib/me';
import { photoUrl } from '@/lib/photos';
import { fetchMyRuns, type RunItem } from '@/lib/runs';
import { formatPace } from '@/utils/run-format';
import { STORAGE_KEYS } from '@/utils/runStorage';

const COLORS = {
  background: '#F4F5F7',
  surface: '#FFFFFF',
  ink: '#17191C',
  muted: '#8A8F99',
  subInk: '#4B5058',
  border: '#ECEEF1',
  accent: '#E6F500',
  badgeBg: '#E6F7E8',
  badgeText: '#2E9E44',
  chipBg: '#F4F5F7',
};

const SAVED_COURSES_KEY = '@runkk_saved_courses';
const MY_POSTS_KEY = '@runkk_my_posts';

function getRunnerLevel(totalKm: number): string {
  if (totalKm >= 100) return '상급';
  if (totalKm >= 30) return '중급';
  return '초급';
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  // 계정 없이 들어온 사람이 계정이 있어야 하는 메뉴(주간 목표 · 저장한 코스 · 일정 · 내가 쓴 글)를 누르면 로그인 안내 시트를 띄워요
  const gate = useLoginGate();
  const [totalKm, setTotalKm] = useState(0);
  const [totalRuns, setTotalRuns] = useState(0);
  const [totalSec, setTotalSec] = useState(0);
  const [goalKm, setGoalKm] = useState(10);
  const [nickname, setNickname] = useState("");
  const [bio, setBio] = useState("");
  const [photo, setPhoto] = useState<string | null>(null); // 프로필 사진 (없으면 닉네임 첫 글자)
  // 내 친구 코드: 서버 내 정보(GET /api/members/me)에서 받아요. 계정 없이 들어왔으면 빈 값이라 코드 칸을 숨겨요
  const [friendCode, setFriendCode] = useState("");
  const [savedCourseCount, setSavedCourseCount] = useState(0);
  const [myPostCount, setMyPostCount] = useState(0);
  const [copied, setCopied] = useState(false);

  const loadProfileData = useCallback(async () => {
    try {
      const meData = hasToken() ? await fetchMe().catch(() => null) : null;
      if (meData) {
        setNickname(meData.nickname || "");
        setBio(meData.bio ?? "");
        setPhoto(meData.profileImageUrl);
        setFriendCode(meData.friendCode ?? "");
      }
      const [runs, goal, coursesRaw, postsRaw] = await Promise.all([
        fetchMyRuns().catch(() => [] as RunItem[]),
        (meData
          ? Promise.resolve(meData.weeklyGoalKm == null ? 10 : Number(meData.weeklyGoalKm))
          : AsyncStorage.getItem(STORAGE_KEYS.GOAL_KM).then((v) => (v ? Number(v) : 10))
        ).catch(() => 10),
        (hasToken() ? fetchSavedCourses().catch(() => []) : Promise.resolve([])),
        (hasToken() ? fetchPostPage('/api/posts/me', 0, 1).then((res) => res.totalElements).catch(() => 0) : Promise.resolve(0)),
      ]);

      const distanceSum = runs.reduce((sum, r) => sum + (Number(r.distanceKm) || 0), 0);
      const durationSum = runs.reduce((sum, r) => sum + (Number(r.durationSec) || 0), 0);

      setTotalKm(distanceSum);
      setTotalRuns(runs.length);
      setTotalSec(durationSum);
      setGoalKm(goal);

      const courses = Array.isArray(coursesRaw) ? coursesRaw : [];
      setSavedCourseCount(Array.isArray(courses) ? courses.length : 0);
      setMyPostCount(typeof postsRaw === 'number' ? postsRaw : 0);
    } catch (e) {
      console.warn('내 정보 데이터 로드 실패:', e);
    }
  }, []);

  // 프로필 수정 · 주간 목표에서 저장하고 돌아오면 아래에 잠깐 뜨는 안내 ("프로필을 저장했어요")
  const [notice, setNotice] = useState('');

  useFocusEffect(
    useCallback(() => {
      const message = takeProfileNotice();
      if (message) setNotice(message);
      loadProfileData();
    }, [loadProfileData])
  );

  const handleCopyCode = async () => {
    try {
      await Clipboard.setStringAsync(friendCode);
    } catch {
      // 클립보드 미지원 환경 대비
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleEditGoal = () => {
    if (!gate.check()) return;
    router.push({ pathname: '/weekly-goal', params: { km: String(goalKm) } });
  };

  const avgPaceText =
    totalKm > 0 && totalSec > 0 ? formatPace(totalKm * 1000, totalSec, 'km') : `0'00"`;

  return (
    <View style={styles.screen}>
      {/* 상단 헤더 */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="뒤로 가기">
          <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
            <Path
              d="M15 18L9 12L15 6"
              stroke={COLORS.ink}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Pressable>
        <Text style={styles.headerTitle}>내 정보</Text>
        <View style={styles.backButton} />
      </View>

      {/* 아래는 폰의 내비게이션 바(안드로이드 뒤로 · 홈 버튼 줄)만큼 더 띄워서 마지막 메뉴가 가려지지 않게 해요 */}
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 36 + insets.bottom }]} showsVerticalScrollIndicator={false}>
        {/* 1. 흰색 프로필 카드 */}
        <View style={styles.profileCard}>
          <View style={styles.profileTopRow}>
            <View style={styles.avatar}>
              {photo ? (
                <Image source={photoUrl(photo)} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel="프로필 사진" />
              ) : (
                <Text style={styles.avatarText}>{(nickname.trim().charAt(0) || "러")}</Text>
              )}
            </View>

            <View style={styles.profileInfo}>
              <View style={styles.nameRow}>
                {/* 닉네임은 한 줄로: 배지를 아래로 보내고도 길면 글자를 조금 줄이고(75%까지, 폰만), 그래도 길면 끝을 … 로 */}
                <Text style={styles.nickname} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{nickname || "러너"}</Text>
                <View style={styles.levelBadge}>
                  <Text style={styles.levelBadgeText}>{getRunnerLevel(totalKm)}</Text>
                </View>
              </View>
              <Text style={styles.bioText}>{bio || "한 줄 소개를 입력해 보세요"}</Text>
            </View>

            <Pressable
              style={styles.editButton}
              onPress={() => gate.check() && router.push('/profile-edit' as any)}
              accessibilityRole="button">
              <Text style={styles.editButtonText}>프로필 수정</Text>
            </Pressable>
          </View>

          {friendCode ? (
          <View style={styles.friendCodeBox}>
            <Text style={styles.friendCodeLabel}>내 친구 코드</Text>
            <Text style={styles.friendCodeValue}>{friendCode}</Text>
            <Pressable onPress={handleCopyCode} hitSlop={8}>
              <Text style={styles.copyText}>{copied ? '복사됨' : '복사'}</Text>
            </Pressable>
          </View>
          ) : null}
        </View>

        {/* 2. 검정 3단 요약 카드 (전체 누적 러닝 데이터 연동) */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>총 거리</Text>
            <View style={styles.summaryValueRow}>
              <Text style={styles.summaryValue}>{totalKm.toFixed(1)}</Text>
              <Text style={styles.summaryUnit}> km</Text>
            </View>
          </View>

          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>러닝 횟수</Text>
            <View style={styles.summaryValueRow}>
              <Text style={styles.summaryValue}>{totalRuns}</Text>
              <Text style={styles.summaryUnit}> 회</Text>
            </View>
          </View>

          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>평균 페이스</Text>
            <View style={styles.summaryValueRow}>
              <Text style={styles.summaryValue}>{avgPaceText}</Text>
            </View>
          </View>
        </View>

        {/* 3. 주간 목표 카드 */}
        <Pressable
          style={styles.goalCard}
          onPress={handleEditGoal}
          accessibilityRole="button">
          <View style={styles.goalTextWrap}>
            <Text style={styles.goalTitle}>주간 목표</Text>
            <Text style={styles.goalSub}>매주 달릴 거리를 정해요</Text>
          </View>
          <View style={styles.goalRight}>
            <Text style={styles.goalValue}>
              {goalKm}
              <Text style={styles.goalUnit}> km</Text>
            </Text>
            <ChevronRight />
          </View>
        </Pressable>

        {/* 4. 6개 메뉴 리스트 카드 */}
        <View style={styles.menuCard}>
          <Pressable
            style={styles.menuRow}
            onPress={() => router.push('/my-records' as any)}
            accessibilityRole="button">
            <Text style={styles.menuTitle}>내 러닝 기록</Text>
            <View style={styles.menuRight}>
              <Text style={styles.menuSub}>{totalRuns}개</Text>
              <ChevronRight />
            </View>
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            style={styles.menuRow}
            onPress={() => router.push('/record-stats' as any)}
            accessibilityRole="button">
            <Text style={styles.menuTitle}>기록 통계</Text>
            <View style={styles.menuRight}>
              <Text style={styles.menuSub}>주간 · 월간</Text>
              <ChevronRight />
            </View>
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            style={styles.menuRow}
            onPress={() => gate.check() && router.push('/saved-courses' as any)}
            accessibilityRole="button">
            <Text style={styles.menuTitle}>저장한 코스</Text>
            <View style={styles.menuRight}>
              <Text style={styles.menuSub}>{savedCourseCount}개</Text>
              <ChevronRight />
            </View>
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            style={styles.menuRow}
            onPress={() => gate.check() && router.push('/schedule' as any)}
            accessibilityRole="button">
            <Text style={styles.menuTitle}>일정</Text>
            <View style={styles.menuRight}>
              <ChevronRight />
            </View>
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            style={styles.menuRow}
            onPress={() => gate.check() && router.push('/my-posts' as any)}
            accessibilityRole="button">
            <Text style={styles.menuTitle}>내가 쓴 글</Text>
            <View style={styles.menuRight}>
              <Text style={styles.menuSub}>{myPostCount}개</Text>
              <ChevronRight />
            </View>
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            style={styles.menuRow}
            onPress={() => router.push('/settings' as any)}
            accessibilityRole="button">
            <Text style={styles.menuTitle}>설정</Text>
            <View style={styles.menuRight}>
              <ChevronRight />
            </View>
          </Pressable>
        </View>
      </ScrollView>
      {notice !== '' && <Toast message={notice} onHide={() => setNotice('')} bottom={insets.bottom + 24} />}
      {gate.sheet}
    </View>
  );
}

function ChevronRight() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 18L15 12L9 6"
        stroke="#A0A5B1"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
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
    color: COLORS.ink,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 36,
    gap: 12,
  },
  profileCard: {
    padding: 18,
    borderRadius: 22,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 16,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.accent,
  },
  profileInfo: {
    flex: 1,
    gap: 4,
  },
  nameRow: {
    flexDirection: 'row',
    flexWrap: 'wrap', // 닉네임이 길면 초급 배지가 다음 줄로 내려가서, 닉네임이 한 줄을 다 써요
    alignItems: 'center',
    columnGap: 6,
    rowGap: 2,
  },
  nickname: {
    flexShrink: 1,
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.ink,
  },
  levelBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: COLORS.badgeBg,
  },
  levelBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.badgeText,
  },
  bioText: {
    fontSize: 13,
    color: COLORS.muted,
  },
  editButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E1E4E8',
    backgroundColor: COLORS.surface,
  },
  editButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.subInk,
  },
  friendCodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: COLORS.chipBg,
    gap: 10,
  },
  friendCodeLabel: {
    fontSize: 12,
    color: COLORS.muted,
  },
  friendCodeValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.ink,
    letterSpacing: 0.4,
  },
  copyText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.subInk,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: COLORS.ink,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#A1A5AE',
  },
  summaryValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  summaryValue: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.surface,
  },
  summaryUnit: {
    fontSize: 13,
    fontWeight: '600',
    color: '#C9CBD1',
  },
  goalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 18,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  goalTextWrap: {
    gap: 3,
  },
  goalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.ink,
  },
  goalSub: {
    fontSize: 12,
    color: COLORS.muted,
  },
  goalRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  goalValue: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.ink,
  },
  goalUnit: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.subInk,
  },
  menuCard: {
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.ink,
  },
  menuRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  menuSub: {
    fontSize: 13,
    color: COLORS.muted,
  },
  divider: {
    height: 1,
    backgroundColor: '#F2F3F5',
    marginHorizontal: 16,
  },
});