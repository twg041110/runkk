/**
 * 홈 지도: 달리는 중인 친구 마커
 *
 * 지도(MapView) 안에 <FriendMarkers />를 넣으면, 지금 달리는 중이고 위치 공개를 켠 친구가
 * 프로필 사진(없으면 닉네임 첫 글자) + 닉네임 이름표로 지도에 보여요.
 * 마커를 누르면 검은 네모 말풍선(RunBubble)이 떠서 지금까지 달린 거리 · 시간 · 페이스를 칸으로 보여 줘요.
 * 홈 지도와 러닝 중 지도(components/run/run-map.tsx) 두 곳에서 써요.
 * - 홈 화면이 보이는 동안 REFRESH_EVERY_MS마다 서버에서 다시 받아요 (lib/live-location.ts)
 * - 계정 없이 들어왔으면 아무것도 안 그려요
 * - 서버에 연결되지 않으면 마지막으로 받은 마커를 그대로 둬요
 */
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Callout, Marker } from 'react-native-maps';

import { Palette } from '@/constants/theme';
import { hasToken } from '@/lib/api';
import { fetchFriendLocations, runInfoParts, type FriendLocation } from '@/lib/live-location';
import { serverPhotoUrl } from '@/lib/photos';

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
          // 말풍선이 마커 위쪽 가운데에서 뜨게 해요
          calloutAnchor={{ x: 0.5, y: 0 }}>
          <View style={styles.box}>
            <View style={styles.avatar}>
              {f.profileImageUrl ? (
                <Image source={serverPhotoUrl(f.profileImageUrl)} style={styles.photo} contentFit="cover" />
              ) : (
                <Text style={styles.initial}>{f.nickname.slice(0, 1)}</Text>
              )}
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {f.nickname}
            </Text>
          </View>
          {/* tooltip: 지도 기본 흰 말풍선 대신 우리가 그린 모양만 보여 줘요 */}
          <Callout tooltip>
            <RunBubble friend={f} />
          </Callout>
        </Marker>
      ))}
    </>
  );
}

/** 마커를 누르면 뜨는 네모 말풍선: 닉네임 + 거리 · 시간 · 페이스 세 칸, 아래에 마커를 가리키는 꼬리 */
function RunBubble({ friend }: { friend: FriendLocation }) {
  const info = runInfoParts(friend);
  return (
    <View style={styles.bubbleWrap}>
      <View style={styles.bubble}>
        <View style={styles.bubbleHead}>
          <View style={styles.liveDot} />
          <Text style={styles.bubbleName} numberOfLines={1}>
            {friend.nickname}
          </Text>
          <Text style={styles.bubbleState}>달리는 중</Text>
        </View>
        {info ? (
          <View style={styles.bubbleStats}>
            <Stat label="거리" value={info.distance} unit="km" />
            <View style={styles.bubbleLine} />
            <Stat label="시간" value={info.time} />
            <View style={styles.bubbleLine} />
            <Stat label="페이스" value={info.pace} unit={info.pace === '-' ? undefined : '/km'} />
          </View>
        ) : (
          // 친구 앱이 예전 것이면 거리 · 시간을 안 보내요
          <Text style={styles.bubbleEmpty}>기록을 아직 받지 못했어요</Text>
        )}
      </View>
      <View style={styles.bubbleTail} />
    </View>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>
        {value}
        {unit ? <Text style={styles.statUnit}> {unit}</Text> : null}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubbleWrap: {
    alignItems: 'center',
    paddingBottom: 4,
  },
  bubble: {
    width: 228,
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 6,
    backgroundColor: Palette.ink,
  },
  bubbleHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.accent,
  },
  bubbleName: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '800',
    color: Palette.surface,
  },
  bubbleState: {
    fontSize: 12,
    fontWeight: '600',
    color: '#A1A5AE',
  },
  bubbleStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bubbleLine: {
    width: 1,
    height: 26,
    backgroundColor: '#3A3C42',
  },
  bubbleEmpty: {
    fontSize: 12,
    color: '#A1A5AE',
  },
  // 꼬리: 테두리로 만든 아래쪽 세모 (말풍선과 같은 검정)
  bubbleTail: {
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: Palette.ink,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  statLabel: {
    fontSize: 11,
    color: '#A1A5AE',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '800',
    color: Palette.accent,
  },
  statUnit: {
    fontSize: 10,
    fontWeight: '600',
    color: '#C9CBD1',
  },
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
