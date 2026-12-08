/**
 * 홈 지도: 달리는 중인 친구 마커
 *
 * 지도(MapView) 안에 <FriendMarkers />를 넣으면, 지금 달리는 중이고 위치 공개를 켠 친구가
 * 프로필 사진(없으면 닉네임 첫 글자) + 닉네임 이름표로 지도에 보여요.
 * 마커를 누르면 지금까지 달린 거리 · 시간 · 페이스가 말풍선으로 떠요.
 * 홈 지도와 러닝 중 지도(components/run/run-map.tsx) 두 곳에서 써요.
 * - 홈 화면이 보이는 동안 REFRESH_EVERY_MS마다 서버에서 다시 받아요 (lib/live-location.ts)
 * - 계정 없이 들어왔으면 아무것도 안 그려요
 * - 서버에 연결되지 않으면 마지막으로 받은 마커를 그대로 둬요
 */
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Marker } from 'react-native-maps';

import { Palette } from '@/constants/theme';
import { hasToken } from '@/lib/api';
import { fetchFriendLocations, runInfoLabel, type FriendLocation } from '@/lib/live-location';

const REFRESH_EVERY_MS = 10_000;

/*
 * 마지막으로 받은 친구 위치를 지도 밖 부품(friend-edge-markers.tsx)도 같이 쓸 수 있게 여기 한 곳에 둬요.
 * 서버에는 <FriendMarkers />만 물어보고, 다른 부품은 useFriendLocations()로 같은 값을 읽기만 해요.
 */
let latest: FriendLocation[] = [];
const listeners = new Set<() => void>();
function publish(list: FriendLocation[]) {
  latest = list;
  listeners.forEach((fn) => fn());
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/*
 * "이 친구 위치로 홈 지도를 옮겨 주세요" 부탁. 친구 탭의 "지금 달리는 중" 줄을 누르면 여기에 넣고,
 * 홈 지도 쪽(friend-edge-markers.tsx)이 꺼내서 지도를 움직인 뒤 비워요.
 */
let focusTarget: { lat: number; lng: number } | null = null;
const focusListeners = new Set<() => void>();
export function requestFriendFocus(target: { lat: number; lng: number } | null) {
  focusTarget = target;
  focusListeners.forEach((fn) => fn());
}
/** 지도를 옮겨 달라는 부탁이 있으면 그 자리 (없으면 null) */
export function useFriendFocus() {
  return useSyncExternalStore(
    (fn) => {
      focusListeners.add(fn);
      return () => {
        focusListeners.delete(fn);
      };
    },
    () => focusTarget,
  );
}

/** 지금 지도에 그려진 친구들 (값이 바뀌면 화면을 다시 그려요) */
export function useFriendLocations() {
  return useSyncExternalStore(subscribe, () => latest);
}

export function FriendMarkers() {
  const friends = useFriendLocations();

  useFocusEffect(
    useCallback(() => {
      if (!hasToken()) {
        publish([]);
        return;
      }
      let alive = true; // 화면을 떠난 뒤에 도착한 결과는 버려요
      const load = () =>
        fetchFriendLocations()
          .then((list) => alive && publish(list))
          .catch(() => {});
      load();
      const timer = setInterval(load, REFRESH_EVERY_MS);
      return () => {
        alive = false;
        clearInterval(timer);
        // 홈을 떠나면 비워요. 로그아웃하고 다른 계정으로 들어왔을 때 앞 사람의 친구 위치가 남지 않게요
        publish([]);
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
          // 마커를 누르면 말풍선이 떠요: 닉네임 + 지금까지 달린 거리 · 시간 · 페이스
          title={`${f.nickname} 님이 달리는 중이에요`}
          description={runInfoLabel(f) || undefined}>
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
