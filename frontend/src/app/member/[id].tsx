/**
 * 회원 프로필 — 크루 멤버 · 모임 참석자 · 친구 요청 줄 · 글쓴이를 누르면 열려요 (주소: /member/회원번호)
 *
 * 아직 친구가 아닌 사람의 프로필이에요.
 * - 사진 · 닉네임 · 레벨 · 지역 · 소개만 보여요. 친구 코드와 러닝 기록은 친구가 돼야 보여요 (서버가 주지 않아요)
 * - 친구 요청 보내기, 신고하기, 차단하기 (차단하면 이 화면에 남아 "차단했어요" 안내와 푸는 곳을 알려 줘요)
 * - 이미 친구면 친구 상세(app/friend/[id].tsx)로 바꿔 열고, 나 자신이면 버튼 없이 프로필만 보여요
 *
 * 서버 요청은 lib/member-profile.ts
 */
import { Image } from 'expo-image';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/common/bottom-sheet';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { ScreenHeader } from '@/components/common/screen-header';
import { Toast } from '@/components/common/toast';
import { Palette } from '@/constants/theme';
import { errorMessage } from '@/lib/api';
import { blockMember, reportMember } from '@/lib/friend-profile';
import { sendFriendRequest } from '@/lib/friends';
import { LEVEL_LABEL } from '@/lib/me';
import { fetchMemberView, type MemberView } from '@/lib/member-profile';
import { serverPhotoUrl } from '@/lib/photos';

const REPORT_REASONS = ['스팸 · 광고', '욕설 · 비방', '불쾌한 프로필', '다른 사람인 척', '기타'];

export default function MemberProfileScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const memberId = Number(id);

  const [view, setView] = useState<MemberView | null>(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [requested, setRequested] = useState(false); // 이 화면에서 친구 요청을 보냈는지
  const [busy, setBusy] = useState(false); // 요청 · 차단을 보내는 중 (두 번 눌리지 않게)
  const [reportOpen, setReportOpen] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [blocked, setBlocked] = useState(false); // 이 화면에서 차단했는지 (차단하면 버튼들을 숨겨요)

  useEffect(() => {
    let alive = true; // 화면을 떠난 뒤에 도착한 결과는 버려요
    fetchMemberView(memberId)
      .then((v) => {
        if (!alive) return;
        // 이미 친구면 기록까지 보이는 친구 상세로 바꿔 열어요 (뒤로 가면 이 화면을 거치지 않아요)
        if (v.relation === 'friend') router.replace(`/friend/${memberId}` as Href);
        else setView(v);
      })
      .catch((e) => alive && setError(errorMessage(e)));
    return () => {
      alive = false;
    };
  }, [memberId]);

  const request = async () => {
    if (busy || requested) return;
    setBusy(true);
    try {
      await sendFriendRequest({ memberId });
      setRequested(true);
      setToast('친구 요청을 보냈어요');
    } catch (e) {
      setToast(errorMessage(e)); // 이미 요청을 주고받았으면 서버가 알려 줘요
    } finally {
      setBusy(false);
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

  const block = async () => {
    setConfirmBlock(false);
    if (busy) return;
    setBusy(true);
    try {
      await blockMember(memberId);
      // 이 화면에 남아서 차단됐다고 알려 줘요 (들어온 곳이 여러 군데라, 돌아간 화면에서 안내를 띄우기 어려워요)
      setBlocked(true);
      setToast(`${view?.profile.nickname ?? ''} 님을 차단했어요`);
    } catch (e) {
      setToast(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const profile = view?.profile;

  return (
    <View style={styles.screen}>
      <ScreenHeader title="프로필" />

      {view && profile ? (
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

          {blocked ? (
            <Text style={styles.hint}>차단한 회원이에요. 설정 &gt; 계정 관리 &gt; 차단한 친구에서 풀 수 있어요.</Text>
          ) : view.relation === 'other' ? (
            <>
              <Text style={styles.hint}>러닝 기록은 친구가 되면 볼 수 있어요.</Text>
              <Pressable
                style={[styles.request, requested && styles.requestDone]}
                onPress={request}
                disabled={requested}
                accessibilityRole="button"
                accessibilityState={{ disabled: requested }}>
                <Text style={[styles.requestText, requested && styles.requestTextDone]}>
                  {requested ? '친구 요청을 보냈어요' : '친구 요청 보내기'}
                </Text>
              </Pressable>

              <View style={styles.menu}>
                <Pressable style={styles.row} onPress={() => setReportOpen(true)} accessibilityRole="button">
                  <Text style={styles.rowTitle}>신고하기</Text>
                </Pressable>
                <View style={styles.line} />
                <Pressable style={styles.row} onPress={() => setConfirmBlock(true)} accessibilityRole="button">
                  <Text style={[styles.rowTitle, styles.danger]}>차단하기</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <Text style={styles.hint}>
              {view.relation === 'me' ? '내 프로필이에요. 다른 사람에게는 이렇게 보여요.' : '로그인하면 친구 요청을 보낼 수 있어요.'}
            </Text>
          )}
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
        visible={confirmBlock}
        title={`${profile?.nickname ?? ''} 님을 차단할까요?`}
        message="서로 친구 요청을 보낼 수 없어요. 설정 > 계정 관리 > 차단한 친구에서 풀 수 있어요."
        confirmLabel="차단하기"
        danger
        onConfirm={block}
        onCancel={() => setConfirmBlock(false)}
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
    fontSize: 14,
    color: Palette.muted,
  },
  bio: {
    fontSize: 15,
    lineHeight: 22,
    color: Palette.ink,
  },
  hint: {
    paddingHorizontal: 4,
    fontSize: 13,
    lineHeight: 19,
    color: Palette.muted,
  },
  request: {
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: 14,
    backgroundColor: Palette.ink,
  },
  requestDone: {
    backgroundColor: Palette.border,
  },
  requestText: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.surface,
  },
  requestTextDone: {
    color: Palette.muted,
  },
  menu: {
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: Palette.surface,
  },
  row: {
    paddingVertical: 18,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Palette.ink,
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
