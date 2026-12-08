/**
 * 친구 상세 보기 — 친구 탭에서 친구 줄을 누르면 열려요 (주소: /friend/회원번호)
 *
 * 내 정보 화면과 비슷한 모양이에요.
 * - 프로필(사진 · 닉네임 · 레벨 · 지역 · 소개). 친구 코드는 보여 주지 않아요 (친구 코드는 본인만 봐요)
 * - 이 친구의 누적 기록: 총 거리 · 러닝 횟수 · 평균 페이스
 * - 이 친구 알림 끄기(스위치), 신고하기, 친구 끊기, 친구 차단하기
 *
 * 서버 요청은 lib/friend-profile.ts. 친구가 아니면 서버가 보여 주지 않아요.
 */
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/common/bottom-sheet';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { ScreenHeader } from '@/components/common/screen-header';
import { Toast } from '@/components/common/toast';
import { Palette } from '@/constants/theme';
import { errorMessage } from '@/lib/api';
import {
  blockMember,
  fetchFriendProfile,
  paceText,
  reportMember,
  setFriendMuted,
  setFriendNotice,
  type FriendProfile,
} from '@/lib/friend-profile';
import { removeFriendship } from '@/lib/friends';
import { LEVEL_LABEL } from '@/lib/me';
import { serverPhotoUrl } from '@/lib/photos';

const REPORT_REASONS = ['스팸 · 광고', '욕설 · 비방', '불쾌한 프로필', '다른 사람인 척', '기타'];

export default function FriendDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const memberId = Number(id);

  const [profile, setProfile] = useState<FriendProfile | null>(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [confirm, setConfirm] = useState<'remove' | 'block' | null>(null); // 지금 떠 있는 확인 팝업
  const [busy, setBusy] = useState(false); // 끊기 · 차단을 보내는 중 (두 번 눌리지 않게)

  useEffect(() => {
    let alive = true; // 화면을 떠난 뒤에 도착한 결과는 버려요
    fetchFriendProfile(memberId)
      .then((p) => alive && setProfile(p))
      .catch((e) => alive && setError(errorMessage(e)));
    return () => {
      alive = false;
    };
  }, [memberId]);

  // 스위치는 먼저 바꿔 보여 주고, 서버가 거절하면 원래대로 돌려요
  const toggleMute = async (next: boolean) => {
    if (!profile) return;
    setProfile({ ...profile, muted: next });
    try {
      await setFriendMuted(memberId, next);
      setToast(next ? `${profile.nickname} 님 알림을 껐어요` : `${profile.nickname} 님 알림을 다시 받아요`);
    } catch (e) {
      setProfile({ ...profile, muted: !next });
      setToast(errorMessage(e));
    }
  };

  const report = async (reason: string) => {
    setReportOpen(false);
    try {
      await reportMember(memberId, reason);
      setToast('신고했어요. 확인 후 조치할게요');
    } catch (e) {
      setToast(errorMessage(e));
    }
  };

  // 친구 끊기 · 차단: 성공하면 친구 탭으로 돌아가서 안내를 띄워요
  const leave = async (kind: 'remove' | 'block') => {
    if (!profile || busy) return;
    setConfirm(null);
    setBusy(true);
    try {
      if (kind === 'remove') await removeFriendship(profile.friendshipId);
      else await blockMember(memberId);
      setFriendNotice(kind === 'remove' ? `${profile.nickname} 님과 친구를 끊었어요` : `${profile.nickname} 님을 차단했어요`);
      router.back();
    } catch (e) {
      setToast(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title="친구 프로필" />

      {profile ? (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}>
          {/* 프로필: 사진이 없으면 닉네임 첫 글자 */}
          <View style={styles.card}>
            <View style={styles.who}>
              <View style={styles.avatar}>
                {profile.profileImageUrl ? (
                  <Image source={serverPhotoUrl(profile.profileImageUrl)} style={StyleSheet.absoluteFill} contentFit="cover" />
                ) : (
                  <Text style={styles.avatarText}>{profile.nickname.slice(0, 1)}</Text>
                )}
              </View>
              <View style={styles.whoTexts}>
                <Text style={styles.name}>{profile.nickname}</Text>
                <Text style={styles.sub}>
                  {[profile.level ? LEVEL_LABEL[profile.level] : null, profile.region].filter(Boolean).join(' · ') || '러너'}
                </Text>
              </View>
            </View>
            {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
          </View>

          {/* 누적 기록 (내 정보 화면의 검은 카드와 같은 모양) */}
          <View style={styles.summary}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>총 거리</Text>
              <Text style={styles.summaryValue}>
                {Number(profile.totalDistanceKm).toFixed(1)}
                <Text style={styles.summaryUnit}> km</Text>
              </Text>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>러닝 횟수</Text>
              <Text style={styles.summaryValue}>
                {profile.runCount}
                <Text style={styles.summaryUnit}> 회</Text>
              </Text>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>평균 페이스</Text>
              <Text style={styles.summaryValue}>{paceText(profile.avgPaceSec)}</Text>
            </View>
          </View>

          <View style={styles.menu}>
            <View style={styles.row}>
              <View style={styles.rowTexts}>
                <Text style={styles.rowTitle}>이 친구 알림 끄기</Text>
                <Text style={styles.rowSub}>같이 달리기 신청 · 달리기 시작 알림을 받지 않아요</Text>
              </View>
              <Switch
                value={profile.muted}
                onValueChange={toggleMute}
                trackColor={{ false: Palette.border, true: Palette.ink }}
                thumbColor={Palette.surface}
              />
            </View>
            <View style={styles.line} />
            <Pressable style={styles.row} onPress={() => setReportOpen(true)} accessibilityRole="button">
              <Text style={styles.rowTitle}>신고하기</Text>
            </Pressable>
            <View style={styles.line} />
            <Pressable style={styles.row} onPress={() => setConfirm('remove')} accessibilityRole="button">
              <Text style={styles.rowTitle}>친구 끊기</Text>
            </Pressable>
            <View style={styles.line} />
            <Pressable style={styles.row} onPress={() => setConfirm('block')} accessibilityRole="button">
              <Text style={[styles.rowTitle, styles.danger]}>친구 차단하기</Text>
            </Pressable>
          </View>
        </ScrollView>
      ) : error ? (
        <Text style={styles.message}>{error}</Text>
      ) : (
        <ActivityIndicator style={styles.loading} color={Palette.muted} />
      )}

      <BottomSheet visible={reportOpen} onClose={() => setReportOpen(false)}>
        <Text style={styles.sheetTitle}>신고 이유를 골라 주세요</Text>
        {REPORT_REASONS.map((r) => (
          <Pressable key={r} style={styles.sheetRow} onPress={() => report(r)} accessibilityRole="button">
            <Text style={styles.rowTitle}>{r}</Text>
          </Pressable>
        ))}
      </BottomSheet>

      <ConfirmDialog
        visible={confirm !== null}
        title={confirm === 'block' ? `${profile?.nickname ?? ''} 님을 차단할까요?` : `${profile?.nickname ?? ''} 님과 친구를 끊을까요?`}
        message={
          confirm === 'block'
            ? '친구가 끊기고, 서로 친구 요청을 보낼 수 없어요. 설정 > 계정 관리 > 차단한 친구에서 풀 수 있어요.'
            : '다시 친구가 되려면 요청을 새로 보내야 해요.'
        }
        confirmLabel={confirm === 'block' ? '차단하기' : '친구 끊기'}
        danger
        onConfirm={() => confirm && leave(confirm)}
        onCancel={() => setConfirm(null)}
      />

      <Toast message={toast} onHide={() => setToast('')} bottom={24 + insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  loading: {
    marginTop: 80,
  },
  message: {
    marginTop: 80,
    paddingHorizontal: 32,
    textAlign: 'center',
    fontSize: 15,
    lineHeight: 22,
    color: Palette.muted,
  },
  card: {
    gap: 14,
    padding: 20,
    borderRadius: 20,
    backgroundColor: Palette.surface,
  },
  who: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: Palette.ink,
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
    color: Palette.accent,
  },
  whoTexts: {
    flex: 1,
    gap: 4,
  },
  name: {
    fontSize: 20,
    fontWeight: '800',
    color: Palette.ink,
  },
  sub: {
    fontSize: 13,
    color: Palette.muted,
  },
  bio: {
    fontSize: 14,
    lineHeight: 20,
    color: Palette.ink,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: Palette.ink,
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
  summaryValue: {
    fontSize: 22,
    fontWeight: '800',
    color: Palette.surface,
  },
  summaryUnit: {
    fontSize: 13,
    fontWeight: '600',
    color: '#C9CBD1',
  },
  menu: {
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: Palette.surface,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 58,
    paddingVertical: 14,
  },
  rowTexts: {
    flex: 1,
    gap: 3,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  rowSub: {
    fontSize: 12,
    color: Palette.hint,
  },
  danger: {
    color: Palette.alert,
  },
  line: {
    height: 1,
    backgroundColor: Palette.border,
  },
  sheetTitle: {
    marginBottom: 4,
    fontSize: 18,
    fontWeight: '700',
    color: Palette.ink,
  },
  sheetRow: {
    paddingVertical: 16,
  },
});
