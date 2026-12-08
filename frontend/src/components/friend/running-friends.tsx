/**
 * 친구 탭: "지금 달리는 중" 줄
 *
 * 지금 달리는 중이고 위치 공개를 켠 친구를 한 줄씩 보여 줘요 (닉네임 + 지금까지 달린 거리 · 시간 · 페이스).
 * 줄을 누르면 홈 탭으로 가서 지도가 그 친구 위치로 움직여요.
 * 달리는 친구가 없으면 아무것도 그리지 않아요 (제목도 안 보여요).
 *
 * 친구 탭이 보이는 동안 REFRESH_EVERY_MS마다 서버에서 다시 받아요 (lib/live-location.ts).
 */
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SectionHeader } from '@/components/form/form-parts';
import { requestFriendFocus } from '@/components/home/friend-markers';
import { Palette } from '@/constants/theme';
import { hasToken } from '@/lib/api';
import { fetchFriendLocations, runInfoLabel, type FriendLocation } from '@/lib/live-location';
import { serverPhotoUrl } from '@/lib/photos';

const REFRESH_EVERY_MS = 10_000;

export function RunningFriends() {
  const [friends, setFriends] = useState<FriendLocation[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (!hasToken()) {
        setFriends([]);
        return;
      }
      let alive = true; // 화면을 떠난 뒤에 도착한 결과는 버려요
      const load = () =>
        fetchFriendLocations()
          .then((list) => alive && setFriends(list))
          .catch(() => {}); // 못 받으면 마지막으로 받은 목록을 그대로 둬요
      load();
      const timer = setInterval(load, REFRESH_EVERY_MS);
      return () => {
        alive = false;
        clearInterval(timer);
      };
    }, []),
  );

  if (friends.length === 0) return null;

  /** 홈 지도에 "이 친구 위치로 옮겨 주세요" 부탁을 남기고 홈 탭으로 가요 */
  const showOnMap = (f: FriendLocation) => {
    requestFriendFocus({ lat: f.lat, lng: f.lng });
    router.navigate('/');
  };

  return (
    <>
      <SectionHeader title={`지금 달리는 중 ${friends.length}명`} />
      {friends.map((f) => (
        <Pressable
          key={f.memberId}
          style={styles.row}
          onPress={() => showOnMap(f)}
          accessibilityRole="button"
          accessibilityLabel={`${f.nickname} 님 위치를 지도에서 보기`}>
          <View style={styles.avatar}>
            {f.profileImageUrl ? (
              <Image source={serverPhotoUrl(f.profileImageUrl)} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : (
              <Text style={styles.avatarText}>{f.nickname.slice(0, 1)}</Text>
            )}
          </View>
          <View style={styles.texts}>
            <Text style={styles.name} numberOfLines={1}>
              {f.nickname}
            </Text>
            <Text style={styles.info} numberOfLines={1}>
              {runInfoLabel(f) || '달리는 중'}
            </Text>
          </View>
          <Text style={styles.go}>지도에서 보기</Text>
        </Pressable>
      ))}
    </>
  );
}

// 친구 탭의 친구 한 줄(app/(tabs)/friends.tsx의 friend)과 같은 모양이에요
const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  // 달리는 중이라는 표시로 노란 바탕 + 검은 테두리 (지도 위 친구 마커와 같은 색)
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: Palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: Palette.accent,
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
  info: {
    fontSize: 12,
    color: Palette.muted,
    fontVariant: ['tabular-nums'],
  },
  go: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
  },
});
