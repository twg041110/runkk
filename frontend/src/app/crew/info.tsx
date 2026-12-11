/**
 * 크루 상세 (주소: /crew/info)
 *
 * 파일 이름을 index.tsx로 하면 주소가 /crew가 돼서 크루 탭((tabs)/crew.tsx)과 겹쳐요. 그래서 info.tsx예요
 *
 * 두 군데에서 열려요.
 * 1. 내 크루: 크루 탭 맨 위 검은 크루 칸을 누르면 (주소에 번호 없음)
 * 2. 가입 전 크루: 크루 탭 "멤버를 모집하는 크루" 줄을 누르면 (/crew/info?id=크루번호). 아래에 가입 버튼이 붙어요
 *
 * - 검은 칸: 이름 · 인원 · 소개 · 태그
 * - 정보: 지역, 가입 방식, 크루장, 모이는 요일 · 시간 · 곳, 평균 페이스 (크루가 정해 둔 것만)
 * - 멤버 목록: 크루장이 맨 위. 줄을 누르면 그 사람 프로필(app/member/[id].tsx)
 * - 크루장에게만: 멤버 줄 오른쪽 "관리" → 크루장 넘기기 · 내보내기
 *
 * - 내 크루면 맨 아래: 크루 해체하기(크루장) / 크루 탈퇴하기(크루원). 한 번 더 물어본 뒤에 해요
 *
 * 정보 수정은 크루 탭에서 해요.
 */
import { Image } from 'expo-image';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/common/bottom-sheet';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { ScreenHeader } from '@/components/common/screen-header';
import { Toast } from '@/components/common/toast';
import { DetailState, InfoRow } from '@/components/crew/detail-parts';
import { Palette } from '@/constants/theme';
import { useServerData } from '@/hooks/use-server-data';
import { errorMessage } from '@/lib/api';
import {
  fetchCrewInfo,
  fetchCrewMembers,
  handOverLeader,
  kickMember,
  setCrewNotice,
  type CrewMemberItem,
} from '@/lib/crew-detail';
import { disbandCrew, joinCrew, leaveCrew } from '@/lib/crews';
import { photoUrl } from '@/lib/photos';

const SHEET_CLOSE_MS = 400; // 관리 시트가 다 내려간 뒤에 확인 창을 열어요

export default function CrewDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  // 주소에 번호가 있으면 그 크루(가입 전에 둘러보기), 없으면 내 크루
  const { data: detail, loading, error, reload } = useServerData(() => fetchCrewInfo(id ? Number(id) : undefined));
  const crewId = detail?.crew.crewId;

  // 멤버 목록은 크루 번호를 알고 난 뒤에 따로 받아요. null이면 아직 못 받은 것
  const [members, setMembers] = useState<CrewMemberItem[] | null>(null);
  const [membersTick, setMembersTick] = useState(0); // 내보내기 · 넘기기 뒤에 1씩 늘려서 다시 받아요
  useEffect(() => {
    if (crewId == null) return;
    let alive = true; // 화면을 떠난 뒤에 도착한 결과는 버려요
    fetchCrewMembers(crewId)
      .then((list) => alive && setMembers(list))
      .catch(() => alive && setMembers([]));
    return () => {
      alive = false;
    };
  }, [crewId, membersTick]);

  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false); // 가입 · 내보내기 · 넘기기를 보내는 중 (두 번 눌리지 않게)
  const [managing, setManaging] = useState<CrewMemberItem | null>(null); // "관리" 시트를 연 멤버
  const [confirm, setConfirm] = useState<{ kind: 'kick' | 'handOver'; target: CrewMemberItem } | null>(null);

  const [confirmLeave, setConfirmLeave] = useState(false); // 해체 · 탈퇴 확인 팝업을 띄웠는지

  if (!detail) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="크루 정보" />
        <DetailState loading={loading} error={error} missing="가입한 크루가 없어요." />
      </View>
    );
  }

  const crew = detail.crew;
  const pace = crew.avgPaceSec ? `${Math.floor(crew.avgPaceSec / 60)}'${String(crew.avgPaceSec % 60).padStart(2, '0')}"/km` : '';
  const when = [crew.meetingDays, crew.meetingTime?.slice(0, 5)].filter(Boolean).join(' ');

  // 아직 이 크루 사람이 아니면(가입도 신청도 안 함) 아래에 가입 버튼을 붙여요
  const outsider = detail.myStatus !== 'JOINED' && detail.myStatus !== 'PENDING';
  const full = crew.memberCount >= crew.maxMembers;
  const joinLabel = !crew.recruiting ? '지금은 모집하지 않아요' : full ? '정원이 다 찼어요' : crew.joinType === 'AUTO' ? '가입하기' : '가입 신청하기';
  const canJoin = crew.recruiting && !full;

  // 가입하기: 성공하면 크루 탭으로 돌아가서 안내를 띄워요. 조건(러닝 5번 등)이 안 맞으면 서버가 준 이유를 보여 줘요
  const join = async () => {
    if (busy || !canJoin) return;
    setBusy(true);
    try {
      await joinCrew(crew.crewId);
      setCrewNotice(crew.joinType === 'AUTO' ? `${crew.name}에 가입했어요` : `${crew.name}에 가입을 신청했어요`);
      router.back();
    } catch (e) {
      setToast(errorMessage(e));
      setBusy(false);
    }
  };

  // 크루장이 하는 일: 내보내기 · 크루장 넘기기. 끝나면 크루 정보와 멤버 목록을 다시 받아요
  const manage = async () => {
    if (!confirm || busy) return;
    const { kind, target } = confirm;
    setConfirm(null);
    setBusy(true);
    try {
      if (kind === 'kick') await kickMember(crew.crewId, target.crewMemberId);
      else await handOverLeader(crew.crewId, target.crewMemberId);
      setToast(kind === 'kick' ? `${target.member.nickname} 님을 내보냈어요` : `${target.member.nickname} 님이 크루장이 됐어요`);
      await reload();
      setMembersTick((n) => n + 1);
    } catch (e) {
      setToast(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  // 크루 해체(크루장) · 탈퇴(크루원): 끝나면 크루 탭으로 돌아가서 안내를 띄워요
  const leave = async () => {
    setConfirmLeave(false);
    if (busy) return;
    setBusy(true);
    try {
      if (detail.iAmLeader) await disbandCrew(crew.crewId);
      else await leaveCrew(crew.crewId);
      setCrewNotice(detail.iAmLeader ? '크루를 해체했어요' : '크루를 탈퇴했어요');
      router.back();
    } catch (e) {
      setToast(errorMessage(e));
      setBusy(false);
    }
  };

  // 시트를 닫고 확인 팝업을 띄워요
  const ask = (kind: 'kick' | 'handOver') => {
    if (!managing) return;
    const target = managing;
    setManaging(null);
    // 시트가 다 내려간 뒤에 확인 창을 열어요 (아이폰은 창 두 개가 겹치면 안 열려요)
    setTimeout(() => setConfirm({ kind, target }), SHEET_CLOSE_MS);
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title="크루 정보" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 32 + (outsider ? 0 : insets.bottom) }]}>
        <View style={styles.banner}>
          <Text style={styles.name}>{crew.name}</Text>
          <View style={styles.countRow}>
            <Text style={styles.count}>{crew.memberCount}</Text>
            <Text style={styles.capacity}>/ {crew.maxMembers}명</Text>
          </View>
          {crew.intro ? <Text style={styles.intro}>{crew.intro}</Text> : null}
          {crew.tags.length > 0 ? <Text style={styles.tags}>{crew.tags.map((t) => `#${t}`).join('  ')}</Text> : null}
        </View>

        <View style={styles.card}>
          {crew.region ? <InfoRow label="지역" value={crew.region} /> : null}
          <InfoRow label="가입 방식" value={crew.joinType === 'AUTO' ? '바로 가입' : '크루장 승인 후 가입'} />
          <InfoRow label="크루장" value={detail.iAmLeader ? '나' : (detail.leader?.nickname ?? '-')} />
          {when ? <InfoRow label="모이는 때" value={when} /> : null}
          {crew.meetingPlace ? <InfoRow label="모이는 곳" value={crew.meetingPlace} /> : null}
          {pace ? <InfoRow label="평균 페이스" value={pace} /> : null}
          <InfoRow label="모집" value={crew.recruiting ? '멤버를 모집하고 있어요' : '지금은 모집하지 않아요'} />
        </View>

        <Text style={styles.section}>멤버{members ? ` ${members.length}명` : ''}</Text>
        <View style={styles.card}>
          {members === null ? (
            <Text style={styles.muted}>멤버를 불러오는 중이에요</Text>
          ) : members.length === 0 ? (
            <Text style={styles.muted}>멤버 목록을 불러오지 못했어요</Text>
          ) : (
            members.map((m) => (
              <View key={m.crewMemberId} style={styles.member}>
                {/* 사진 · 이름 쪽을 누르면 그 사람 프로필 */}
                <Pressable
                  style={styles.memberWho}
                  onPress={() => router.push(`/member/${m.member.memberId}` as Href)}
                  accessibilityRole="button"
                  accessibilityLabel={`${m.member.nickname} 프로필 보기`}>
                  <View style={styles.avatar}>
                    {m.member.profileImageUrl ? (
                      <Image source={photoUrl(m.member.profileImageUrl)} style={StyleSheet.absoluteFill} contentFit="cover" />
                    ) : (
                      <Text style={styles.avatarText}>{m.member.nickname.slice(0, 1)}</Text>
                    )}
                  </View>
                  <Text style={styles.memberName}>{m.member.nickname}</Text>
                </Pressable>
                {m.role === 'LEADER' ? (
                  <Text style={styles.leader}>크루장</Text>
                ) : detail.iAmLeader ? (
                  <Pressable onPress={() => setManaging(m)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`${m.member.nickname} 관리`}>
                    <Text style={styles.manage}>관리</Text>
                  </Pressable>
                ) : null}
              </View>
            ))
          )}
        </View>

        {/* 내 크루일 때만: 크루장은 해체, 크루원은 탈퇴 */}
        {detail.myStatus === 'JOINED' ? (
          <Pressable style={styles.leave} onPress={() => setConfirmLeave(true)} disabled={busy} accessibilityRole="button">
            <Text style={styles.leaveText}>{detail.iAmLeader ? '크루 해체하기' : '크루 탈퇴하기'}</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {outsider ? (
        <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
          <Pressable
            style={[styles.join, !canJoin && styles.joinOff]}
            onPress={join}
            disabled={!canJoin}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canJoin }}>
            <Text style={[styles.joinText, !canJoin && styles.joinTextOff]}>{joinLabel}</Text>
          </Pressable>
        </View>
      ) : null}

      {/* 크루장이 멤버 줄의 "관리"를 누르면 */}
      <BottomSheet visible={managing !== null} onClose={() => setManaging(null)}>
        <Text style={styles.sheetTitle}>{managing?.member.nickname ?? ''} 님</Text>
        <Pressable style={styles.sheetRow} onPress={() => ask('handOver')} accessibilityRole="button">
          <Text style={styles.sheetLabel}>크루장 넘기기</Text>
        </Pressable>
        <Pressable style={styles.sheetRow} onPress={() => ask('kick')} accessibilityRole="button">
          <Text style={[styles.sheetLabel, styles.danger]}>크루에서 내보내기</Text>
        </Pressable>
      </BottomSheet>

      <ConfirmDialog
        visible={confirm !== null}
        title={
          confirm?.kind === 'kick'
            ? `${confirm.target.member.nickname} 님을 내보낼까요?`
            : `${confirm?.target.member.nickname ?? ''} 님에게 크루장을 넘길까요?`
        }
        message={
          confirm?.kind === 'kick'
            ? '모임 참석 표시도 함께 지워져요. 다시 들어오려면 가입을 새로 해야 해요.'
            : '넘기고 나면 나는 일반 멤버가 되고, 모임 · 공지 관리와 가입 승인은 새 크루장이 해요.'
        }
        confirmLabel={confirm?.kind === 'kick' ? '내보내기' : '넘기기'}
        danger={confirm?.kind === 'kick'}
        onConfirm={manage}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        visible={confirmLeave}
        title={detail.iAmLeader ? '크루를 해체할까요?' : '크루를 탈퇴할까요?'}
        message={detail.iAmLeader ? '모임과 공지도 모두 사라지고 되돌릴 수 없어요.' : '탈퇴하면 이 크루의 모임과 공지를 볼 수 없어요.'}
        confirmLabel={detail.iAmLeader ? '해체하기' : '탈퇴하기'}
        danger
        onConfirm={leave}
        onCancel={() => setConfirmLeave(false)}
      />
      <Toast message={toast} onHide={() => setToast('')} bottom={(outsider ? 88 : 24) + insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  leave: {
    height: 48,
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Palette.alert,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaveText: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.alert,
  },
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  banner: {
    gap: 12,
    padding: 20,
    borderRadius: 16,
    backgroundColor: Palette.ink,
  },
  name: {
    fontSize: 22,
    fontWeight: '800',
    color: Palette.surface,
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  count: {
    fontSize: 30,
    fontWeight: '800',
    color: Palette.accent,
  },
  capacity: {
    fontSize: 14,
    color: '#C9CBD1',
  },
  intro: {
    fontSize: 14,
    lineHeight: 21,
    color: '#E4E5E9',
  },
  tags: {
    fontSize: 13,
    color: '#A1A5AE',
  },
  card: {
    paddingVertical: 4,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: Palette.surface,
  },
  section: {
    marginTop: 8,
    fontSize: 16,
    fontWeight: '800',
    color: Palette.ink,
  },
  muted: {
    paddingVertical: 14,
    fontSize: 14,
    color: Palette.muted,
  },
  member: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  memberWho: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: '#FCE3C3',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  memberName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: Palette.ink,
  },
  leader: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.muted,
  },
  manage: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.muted,
    textDecorationLine: 'underline',
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    backgroundColor: Palette.background,
  },
  join: {
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: 14,
    backgroundColor: Palette.ink,
  },
  joinOff: {
    backgroundColor: Palette.border,
  },
  joinText: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.surface,
  },
  joinTextOff: {
    color: Palette.muted,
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
  sheetLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: Palette.ink,
  },
  danger: {
    color: Palette.alert,
  },
});
