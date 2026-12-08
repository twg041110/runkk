/**
 * 차단한 친구 (Figma: 차단한 친구, 차단한 친구 - 차단 해제 후)
 * 들어오는 곳: 설정 → 계정 관리 → 차단한 친구
 *
 * 목록은 서버의 내 차단 목록(GET /api/blocks)이에요.
 * "차단 해제"를 누르면 서버에 보내고(DELETE /api/blocks/{회원 번호}) 목록에서 빠지며 아래에 안내가 잠깐 떠요.
 * 마지막 한 명까지 해제하면 "차단한 친구가 없어요" 빈 화면이 나와요.
 * (차단하기는 친구 화면에서 해요. 친구 화면은 친구 담당 파일이에요)
 */
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoadState } from '@/components/common/load-state';
import { ScreenHeader } from '@/components/common/screen-header';
import { Toast } from '@/components/common/toast';
import { Palette } from '@/constants/theme';
import { api, errorMessage } from '@/lib/api';

/** 서버가 주는 차단 한 줄 (backend SafetyController.BlockItem) */
type BlockItem = { blockId: number; member: { memberId: number; nickname: string }; createdAt: string };

/** "2026-10-23T14:00:00" → "10월 23일" */
const blockedDate = (iso: string) => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일`;

export default function BlockedFriendsScreen() {
  const insets = useSafeAreaInsets(); // 목록 맨 아래를 폰 내비게이션 바만큼 띄워요
  const [list, setList] = useState<BlockItem[] | null>(null); // null = 받는 중
  const [loadError, setLoadError] = useState('');
  const [tries, setTries] = useState(0); // 다시 시도를 누르면 1씩 늘어서 다시 받아요
  const [toast, setToast] = useState('');

  useEffect(() => {
    api<BlockItem[]>('GET', '/api/blocks')
      .then(setList)
      .catch((e) => setLoadError(errorMessage(e)));
  }, [tries]);

  const unblock = async (item: BlockItem) => {
    try {
      await api('DELETE', `/api/blocks/${item.member.memberId}`);
      // filter: 해제한 친구만 빼고 나머지로 새 목록을 만들어요
      setList((prev) => (prev ?? []).filter((b) => b.blockId !== item.blockId));
      setToast(`${item.member.nickname} 님의 차단을 해제했어요`);
    } catch (e) {
      setToast(errorMessage(e));
    }
  };

  if (list === null) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="차단한 친구" />
        <LoadState
          error={loadError}
          onRetry={() => {
            setLoadError('');
            setTries((t) => t + 1);
          }}
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader title="차단한 친구" />

      {/* FlatList: 목록을 그리는 부품. 항목이 많아져도 화면에 보이는 것만 그려서 빨라요 */}
      <FlatList
        data={list}
        keyExtractor={(item) => String(item.blockId)}
        contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]}
        ListHeaderComponent={
          <Text style={styles.guide}>
            차단한 친구는 내 기록과 러닝 중 상태를 볼 수 없고, 같이 달리기 초대도 보낼 수 없어요.
          </Text>
        }
        ListEmptyComponent={<Text style={styles.empty}>차단한 친구가 없어요</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            {/* 프로필 사진 대신 이름 첫 글자 동그라미 */}
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{item.member.nickname.slice(0, 1)}</Text>
            </View>
            <View style={styles.texts}>
              <Text style={styles.name}>{item.member.nickname}</Text>
              <Text style={styles.date}>{blockedDate(item.createdAt)}에 차단함</Text>
            </View>
            <Pressable
              style={styles.unblock}
              onPress={() => unblock(item)}
              accessibilityRole="button"
              accessibilityLabel={`${item.member.nickname} 차단 해제`}>
              <Text style={styles.unblockText}>차단 해제</Text>
            </Pressable>
          </View>
        )}
      />

      <Toast message={toast} onHide={() => setToast('')} />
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
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  guide: {
    fontSize: 14,
    lineHeight: 21,
    color: Palette.muted,
  },
  empty: {
    marginTop: 60,
    textAlign: 'center',
    fontSize: 15,
    color: Palette.hint,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FCE3C3',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  date: {
    fontSize: 12,
    color: Palette.hint,
  },
  unblock: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: '#FFFFFF',
  },
  unblockText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
  },
});
