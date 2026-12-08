/**
 * 홈 지도: 달리는 중인 친구 마커
 *
 * 지도(MapView) 안에 <FriendMarkers />를 넣으면, 지금 달리는 중이고 위치 공개를 켠 친구가
 * 프로필 사진(없으면 닉네임 첫 글자) + 닉네임 이름표로 지도에 보여요.
 * - 홈 화면이 보이는 동안 REFRESH_EVERY_MS마다 서버에서 다시 받아요 (lib/live-location.ts)
 * - 계정 없이 들어왔으면 아무것도 안 그려요
 * - 서버에 연결되지 않으면 마지막으로 받은 마커를 그대로 둬요
 */
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Marker } from 'react-native-maps';

import { Palette } from '@/constants/theme';
import { hasToken } from '@/lib/api';
import { fetchFriendLocations, type FriendLocation } from '@/lib/live-location';

const REFRESH_EVERY_MS = 10_000;

export function FriendMarkers() {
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
          .catch(() => {});
      load();
      const timer = setInterval(load, REFRESH_EVERY_MS);
      return () => {
        alive = false;
        clearInterval(timer);
      };
    }, []),
  );

  return (
    <>
      {friends.map((f) => (
        <Marker
          key={f.memberId}
          coordinate={{ latitude: f.lat, longitude: f.lng }}
          anchor={{ x: 0.5, y: 0.5 }}
          title={`${f.nickname} 님이 달리는 중이에요`}>
          <View style={styles.box}>
            <View style={styles.avatar}>
              {f.profileImageUrl ? (
                <Image source={{ uri: f.profileImageUrl }} style={styles.photo} contentFit="cover" />
              ) : (
                <Text style={styles.initial}>{f.nickname.slice(0, 1)}</Text>
              )}
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {f.nickname}
            </Text>
          </View>
        </Marker>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    gap: 2,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: Palette.ink,
    backgroundColor: Palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  initial: {
    fontSize: 16,
    fontWeight: '800',
    color: Palette.ink,
  },
  name: {
    maxWidth: 90,
    paddingVertical: 1,
    paddingHorizontal: 6,
    borderRadius: 6,
    overflow: 'hidden',
    fontSize: 11,
    fontWeight: '700',
    color: Palette.surface,
    backgroundColor: Palette.ink,
  },
});
