/**
 * 내 정보 (Figma: 내 정보, 내 정보 - 친구 코드 복사 · 프로필 저장 완료 · 주간 목표 저장 완료)
 * 들어오는 곳: 홈 오른쪽 위 내 정보 버튼
 *
 * - 프로필 카드: 사진(닉네임 첫 글자) · 닉네임 · 레벨 · 소개 · 프로필 수정(profile-edit.tsx) · 내 친구 코드(누르면 복사)
 * - 검은 카드: 지금까지 달린 총 거리 · 러닝 횟수 · 평균 페이스 (lib/runs.ts의 fetchMyRuns)
 * - 주간 목표: 누르면 주간 목표 화면(weekly-goal.tsx)
 * - 메뉴: 내 러닝 기록 · 기록 통계 · 저장한 코스 · 일정 · 내가 쓴 글 · 설정
 *   저장한 코스는 saved-courses/로 가요. 일정 화면은 아직 없어서 "아직 준비 중인 화면이에요" 안내만 떠요 (저장한 코스 수는 서버 값)
 * - 계정 없이 들어왔으면: 프로필 자리에 "로그인하지 않았어요" + 로그인하기, 기록은 폰 기록으로 세요.
 *   주간 목표 · 저장한 코스 · 일정 · 내가 쓴 글은 "로그인이 필요해요" 시트가 떠요
 * 화면이 보일 때마다 새로 받아요 (프로필 수정 · 주간 목표 저장 · 기록 삭제 뒤 돌아오면 바로 맞게)
 */
import * as Clipboard from 'expo-clipboard';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChevronRightIcon } from '@/components/common/icons';
import { useLoginGate } from '@/components/common/login-sheet';
import { ScreenHeader } from '@/components/common/screen-header';
import { Toast } from '@/components/common/toast';
import { Palette } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { api, hasToken } from '@/lib/api';
import { fetchMe, LEVEL_LABEL, takeProfileNotice, type Me } from '@/lib/me';
import type { Page } from '@/lib/posts';
import { fetchMyRuns, type RunItem } from '@/lib/runs';
import { formatPace } from '@/utils/run-format';

const CARD_LABEL = '#C9CBD1'; // 검은 카드의 작은 글자 (Figma)
const LEVEL_BG = '#D8EFCD'; // 레벨 칩 (Figma)
const LEVEL_TEXT = '#2F6B1E';

/** 목록의 전체 개수만 알면 돼서 1개만 받아요 (totalElements) */
async function countOf(path: string) {
  const res = await api<Page<unknown>>('GET', `${path}?page=0&size=1`);
  return res.totalElements;
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { signOut } = useAuth();
  const gate = useLoginGate();
  const member = hasToken(); // 계정으로 로그인했는지 (계정 없이 시작했으면 false)
  const [me, setMe] = useState<Me | null>(null);
  const [runs, setRuns] = useState<RunItem[]>([]);
  const [savedCount, setSavedCount] = useState<number | null>(null);
  const [postCount, setPostCount] = useState<number | null>(null);
  const [notice, setNotice] = useState('');

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      fetchMyRuns()
        .then((list) => !cancelled && setRuns(list))
        .catch(() => {}); // 서버에 연결되지 않으면 0으로 보여요
      if (hasToken()) {
        fetchMe()
          .then((m) => !cancelled && setMe(m))
          .catch(() => {});
        countOf('/api/courses/saved')
          .then((n) => !cancelled && setSavedCount(n))
          .catch(() => {});
        countOf('/api/posts/me')
          .then((n) => !cancelled && setPostCount(n))
          .catch(() => {});
      }
      const message = takeProfileNotice();
      if (message) setNotice(message);
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const totalKm = runs.reduce((s, r) => s + r.distanceKm, 0);
  const totalSec = runs.reduce((s, r) => s + r.durationSec, 0);
  const goalKm = me?.weeklyGoalKm == null ? null : Number(me.weeklyGoalKm);

  // 계정이 있어야 하는 메뉴: 계정 없이 들어왔으면 로그인 시트를 띄워요
  const memberOnly = (go: () => void) => () => gate.check() && go();
  const comingSoon = () => setNotice('아직 준비 중인 화면이에요');

  const copyCode = async () => {
    if (!me) return;
    await Clipboard.setStringAsync(me.friendCode);
    setNotice('친구 코드를 복사했어요');
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title="내 정보" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {/* 프로필 카드 */}
        <View style={[styles.card, styles.profileCard]}>
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{member ? (me?.nickname.slice(0, 1) ?? '') : '?'}</Text>
            </View>
            <View style={styles.nameBox}>
              <View style={styles.nameRow}>
                <Text style={styles.nickname}>{member ? (me?.nickname ?? '') : '로그인하지\n않았어요'}</Text>
                {me?.level && (
                  <View style={styles.levelChip}>
                    <Text style={styles.levelText}>{LEVEL_LABEL[me.level]}</Text>
                  </View>
                )}
              </View>
              {!!me?.bio && <Text style={styles.bio}>{me.bio}</Text>}
            </View>
            {/* signOut: "계정 없이" 상태를 끝내면 로그인 화면이 열려요 */}
            <Pressable
              style={styles.editButton}
              onPress={member ? () => router.push('/profile-edit') : signOut}
              accessibilityRole="button">
              <Text style={styles.editLabel}>{member ? '프로필 수정' : '로그인하기'}</Text>
            </Pressable>
          </View>
          {member && (
            <Pressable style={styles.codeRow} onPress={copyCode} accessibilityRole="button" accessibilityLabel="내 친구 코드 복사">
              <Text style={styles.codeLabel}>내 친구 코드</Text>
              <Text style={styles.code}>{me?.friendCode ?? ''}</Text>
              <Text style={styles.copy}>복사</Text>
            </Pressable>
          )}
        </View>

        {/* 누적 기록 */}
        <View style={styles.total}>
          <Total label="총 거리" value={totalKm.toFixed(1)} unit="km" />
          <Total label="러닝 횟수" value={String(runs.length)} unit="회" />
          <Total label="평균 페이스" value={formatPace(totalKm * 1000, totalSec, 'km')} />
        </View>

        {/* 주간 목표 */}
        <Pressable
          style={[styles.card, styles.goalRow]}
          onPress={memberOnly(() => router.push({ pathname: '/weekly-goal', params: { km: String(goalKm ?? '') } }))}
          accessibilityRole="button">
          <View style={styles.goalText}>
            <Text style={styles.goalTitle}>주간 목표</Text>
            <Text style={styles.goalCaption}>매주 달릴 거리를 정해요</Text>
          </View>
          {goalKm !== null && (
            <View style={styles.valueRow}>
              <Text style={styles.goalValue}>{goalKm}</Text>
              <Text style={styles.goalUnit}>km</Text>
            </View>
          )}
          <ChevronRightIcon color={Palette.hint} size={18} />
        </Pressable>

        {/* 메뉴 */}
        <View style={styles.card}>
          <MenuRow first title="내 러닝 기록" value={`${runs.length}개`} onPress={() => router.push('/my-records')} />
          <MenuRow title="기록 통계" value="주간 · 월간" onPress={() => router.push('/record-stats')} />
          <MenuRow title="저장한 코스" value={savedCount === null ? '' : `${savedCount}개`} onPress={memberOnly(() => router.push('/saved-courses'))} />
          <MenuRow title="일정" onPress={memberOnly(comingSoon)} />
          <MenuRow
            title="내가 쓴 글"
            value={postCount === null ? '' : `${postCount}개`}
            onPress={memberOnly(() => router.push('/community/mine'))}
          />
          <MenuRow title="설정" onPress={() => router.push('/settings')} />
        </View>
      </ScrollView>
      <Toast message={notice} onHide={() => setNotice('')} />
      {gate.sheet}
    </View>
  );
}

function Total({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <View style={styles.totalItem}>
      <Text style={styles.totalLabel}>{label}</Text>
      <View style={styles.valueRow}>
        <Text style={styles.totalValue}>{value}</Text>
        {unit && <Text style={styles.totalUnit}>{unit}</Text>}
      </View>
    </View>
  );
}

/** 메뉴 한 줄: 이름 · (오른쪽 값) · > . 첫 줄이 아니면 위에 구분선 */
function MenuRow({ title, value, first, onPress }: { title: string; value?: string; first?: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.menuRow, !first && styles.menuLine]} onPress={onPress} accessibilityRole="button" accessibilityLabel={title}>
      <Text style={styles.menuTitle}>{title}</Text>
      {!!value && <Text style={styles.menuValue}>{value}</Text>}
      <ChevronRightIcon color={Palette.hint} size={18} />
    </Pressable>
  );
}

// Figma 크기 · 색 그대로
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    gap: 12,
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  card: {
    overflow: 'hidden',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  profileCard: {
    gap: 14,
    padding: 18,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.ink,
  },
  avatarText: {
    fontSize: 24,
    fontWeight: '900',
    color: Palette.accent,
  },
  nameBox: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nickname: {
    flexShrink: 1,
    fontSize: 20,
    fontWeight: '700',
    color: Palette.ink,
  },
  levelChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 7,
    backgroundColor: LEVEL_BG,
  },
  levelText: {
    fontSize: 11,
    fontWeight: '700',
    color: LEVEL_TEXT,
  },
  bio: {
    fontSize: 13,
    color: Palette.muted,
  },
  editButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: '#FFFFFF',
  },
  editLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.ink,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Palette.background,
  },
  codeLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: Palette.hint,
  },
  code: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  copy: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.muted,
  },
  total: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 18,
    borderRadius: 16,
    backgroundColor: Palette.ink,
  },
  totalItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  totalLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: CARD_LABEL,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
  },
  totalValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  totalUnit: {
    paddingBottom: 3,
    fontSize: 12,
    fontWeight: '700',
    color: CARD_LABEL,
  },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 18,
    paddingRight: 14,
    paddingVertical: 16,
  },
  goalText: {
    flex: 1,
    gap: 2,
  },
  goalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  goalCaption: {
    fontSize: 13,
    color: Palette.muted,
  },
  goalValue: {
    fontSize: 22,
    fontWeight: '900',
    color: Palette.ink,
  },
  goalUnit: {
    paddingBottom: 3,
    fontSize: 13,
    fontWeight: '700',
    color: Palette.muted,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 18,
    paddingRight: 14,
    paddingVertical: 16,
  },
  menuLine: {
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  menuTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: Palette.ink,
  },
  menuValue: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.hint,
  },
});
