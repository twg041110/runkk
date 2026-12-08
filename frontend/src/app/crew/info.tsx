/**
 * 크루 상세 — 크루 탭 맨 위 검은 크루 칸을 누르면 열려요 (주소: /crew/info)
 *
 * 파일 이름을 index.tsx로 하면 주소가 /crew가 돼서 크루 탭((tabs)/crew.tsx)과 겹쳐요. 그래서 info.tsx예요
 *
 * 내가 가입한 크루의 정보를 자세히 보여 줘요.
 * - 검은 칸: 이름 · 인원 · 소개 · 태그
 * - 정보: 지역, 가입 방식, 크루장, 모이는 요일 · 시간 · 곳, 평균 페이스 (크루가 정해 둔 것만)
 * - 멤버 목록: 크루장이 맨 위
 *
 * 정보 수정 · 해체 · 탈퇴는 크루 탭에서 해요.
 */
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/common/screen-header';
import { DetailState, InfoRow } from '@/components/crew/detail-parts';
import { Palette } from '@/constants/theme';
import { useServerData } from '@/hooks/use-server-data';
import { fetchCrewMembers, type CrewMemberItem } from '@/lib/crew-detail';
import { fetchCrewScreen } from '@/lib/crews';

export default function CrewDetailScreen() {
  const insets = useSafeAreaInsets();
  const { data, loading, error } = useServerData(fetchCrewScreen);
  const detail = data && data.state !== 'none' ? data.crew : null;
  const crewId = detail?.crew.crewId;

  // 멤버 목록은 크루 번호를 알고 난 뒤에 따로 받아요. null이면 아직 못 받은 것
  const [members, setMembers] = useState<CrewMemberItem[] | null>(null);
  useEffect(() => {
    if (crewId == null) return;
    let alive = true; // 화면을 떠난 뒤에 도착한 결과는 버려요
    fetchCrewMembers(crewId)
      .then((list) => alive && setMembers(list))
      .catch(() => alive && setMembers([]));
    return () => {
      alive = false;
    };
  }, [crewId]);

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

  return (
    <View style={styles.screen}>
      <ScreenHeader title="크루 정보" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}>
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
                <View style={styles.avatar}>
                  {m.member.profileImageUrl ? (
                    <Image source={m.member.profileImageUrl} style={StyleSheet.absoluteFill} contentFit="cover" />
                  ) : (
                    <Text style={styles.avatarText}>{m.member.nickname.slice(0, 1)}</Text>
                  )}
                </View>
                <Text style={styles.memberName}>{m.member.nickname}</Text>
                {m.role === 'LEADER' ? <Text style={styles.leader}>크루장</Text> : null}
              </View>
            ))
          )}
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
});
