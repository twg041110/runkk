/**
 * 홈 지도: 화면 밖에 있는 친구를 가장자리에 알려 주는 마커
 *
 * 달리는 중인 친구가 지도 화면 밖에 있으면, 친구가 있는 방향의 지도 가장자리에
 * 프로필 동그라미 + 방향 화살표를 띄워요. 누르면 지도가 그 친구 위치로 움직여요.
 * 친구가 화면 안에 들어오면 가장자리 마커는 사라지고 지도 위 마커(friend-markers.tsx)만 보여요.
 *
 * 쓰는 법: 지도(MapView) "밖", 지도와 같은 카드 안에 <FriendEdgeMarkers mapRef={mapRef} />를 넣어요.
 * 친구 위치는 <FriendMarkers />가 받아 둔 값을 같이 써서 서버에 따로 묻지 않아요.
 */
import { Image } from 'expo-image';
import { useEffect, useState, type RefObject } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type MapView from 'react-native-maps';

import { requestFriendFocus, useFriendFocus, useFriendLocations } from '@/components/home/friend-markers';
import { Palette } from '@/constants/theme';
import type { FriendLocation } from '@/lib/live-location';
import { serverPhotoUrl } from '@/lib/photos';

/** 지도를 움직이는 동안 따라오도록 이 간격으로 친구가 화면 어디쯤인지 다시 계산해요 */
const CHECK_EVERY_MS = 300;
const SIZE = 36; // 프로필 동그라미 크기
const WRAP = 60; // 동그라미 + 화살표가 들어가는 칸 크기

/*
 * 가장자리 마커를 둘 수 있는 테두리 (지도 카드 가장자리에서 이만큼 안쪽).
 * 위 · 양옆은 화살표 끝이 카드 밖으로 잘리지 않을 만큼만 띄우고 테두리에 바짝 붙여요.
 * 아래는 주소 카드가 가려지지 않게, 주소 카드 바로 위에 둬요.
 */
const EDGE = { top: 32, right: 32, bottom: 108, left: 32 };
/** 아래 주소 카드에 가려지는 높이. 친구가 이 뒤에 있으면 안 보이니까 화면 밖으로 쳐요 */
const BOTTOM_COVER = 74;

type Spot = { friend: FriendLocation; x: number; y: number; angle: number };

export function FriendEdgeMarkers({ mapRef }: { mapRef: RefObject<MapView | null> }) {
  const friends = useFriendLocations();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [spots, setSpots] = useState<Spot[]>([]);

  useEffect(() => {
    if (friends.length === 0 || size.w === 0) {
      setSpots([]);
      return;
    }
    let alive = true;
    let busy = false; // 앞 계산이 안 끝났으면 건너뛰어요

    const check = async () => {
      const map = mapRef.current;
      if (!map || busy) return;
      busy = true;
      try {
        const next: Spot[] = [];
        for (const friend of friends) {
          // 친구 위치가 지도 카드 안에서 몇 번째 점(x, y)인지. 화면 밖이면 범위를 벗어난 값이 와요
          const p = await map.pointForCoordinate({ latitude: friend.lat, longitude: friend.lng });
          const onScreen = p.x >= 0 && p.x <= size.w && p.y >= 0 && p.y <= size.h - BOTTOM_COVER;
          if (onScreen) continue;
          const spot = toEdge(p.x, p.y, size.w, size.h);
          if (spot) next.push({ friend, ...spot });
        }
        if (alive) setSpots((prev) => (same(prev, next) ? prev : next));
      } catch {
        // 지도가 아직 준비되지 않았으면 다음 차례에 다시 해요
      } finally {
        busy = false;
      }
    };

    check();
    const timer = setInterval(check, CHECK_EVERY_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [friends, size, mapRef]);

  // 친구 탭의 "지금 달리는 중" 줄을 눌러서 넘어왔으면, 그 친구 위치로 지도를 옮기고 부탁을 비워요.
  // 탭이 바뀌는 중일 수 있어서 조금 기다렸다가 움직여요
  const focus = useFriendFocus();
  useEffect(() => {
    if (!focus) return;
    const timer = setTimeout(() => {
      mapRef.current?.animateToRegion(
        { latitude: focus.lat, longitude: focus.lng, latitudeDelta: 0.008, longitudeDelta: 0.008 },
        450,
      );
      requestFriendFocus(null);
    }, 350);
    return () => clearTimeout(timer);
  }, [focus, mapRef]);

  const goTo = (f: FriendLocation) =>
    mapRef.current?.animateToRegion(
      { latitude: f.lat, longitude: f.lng, latitudeDelta: 0.008, longitudeDelta: 0.008 },
      450,
    );

  return (
    // box-none: 이 칸 자체는 손가락을 통과시켜서 지도를 그대로 움직일 수 있고, 마커만 눌려요
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="box-none"
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {spots.map(({ friend, x, y, angle }) => (
        <Pressable
          key={friend.memberId}
          style={[styles.wrap, { left: x - WRAP / 2, top: y - WRAP / 2 }]}
          onPress={() => goTo(friend)}
          accessibilityRole="button"
          accessibilityLabel={`${friend.nickname} 님 위치로 지도 이동`}>
          {/* 화살표: 칸 전체를 친구 방향으로 돌려서, 오른쪽 끝에 둔 세모가 친구 쪽을 가리켜요 */}
          <View style={[styles.arrowTurn, { transform: [{ rotate: `${angle}deg` }] }]}>
            <View style={styles.arrow} />
          </View>
          <View style={styles.avatar}>
            {friend.profileImageUrl ? (
              <Image source={serverPhotoUrl(friend.profileImageUrl)} style={styles.photo} contentFit="cover" />
            ) : (
              <Text style={styles.initial}>{friend.nickname.slice(0, 1)}</Text>
            )}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * 화면 밖 점(px, py)을, 지도 가운데에서 그 점으로 그은 선이 테두리와 만나는 자리로 옮겨요.
 * angle은 친구가 있는 방향(오른쪽이 0도, 아래가 90도).
 */
function toEdge(px: number, py: number, w: number, h: number) {
  const cx = w / 2;
  const cy = h / 2;
  const dx = px - cx;
  const dy = py - cy;
  if (dx === 0 && dy === 0) return null;

  const minX = EDGE.left;
  const maxX = w - EDGE.right;
  const minY = EDGE.top;
  const maxY = h - EDGE.bottom;
  if (maxX <= minX || maxY <= minY) return null; // 지도 카드가 너무 작으면 그리지 않아요

  // 가운데에서 얼마나 가면 왼쪽 · 오른쪽 벽, 위 · 아래 벽에 닿는지 구해서 먼저 닿는 쪽에서 멈춰요
  const tx = dx > 0 ? (maxX - cx) / dx : dx < 0 ? (minX - cx) / dx : Infinity;
  const ty = dy > 0 ? (maxY - cy) / dy : dy < 0 ? (minY - cy) / dy : Infinity;
  const t = Math.max(0, Math.min(tx, ty));

  return {
    x: Math.round(cx + dx * t),
    y: Math.round(cy + dy * t),
    angle: Math.round((Math.atan2(dy, dx) * 180) / Math.PI),
  };
}

/** 자리가 그대로면 화면을 다시 그리지 않으려고 비교해요 */
function same(a: Spot[], b: Spot[]) {
  return (
    a.length === b.length &&
    a.every(
      (s, i) =>
        s.friend === b[i].friend && s.x === b[i].x && s.y === b[i].y && s.angle === b[i].angle,
    )
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    width: WRAP,
    height: WRAP,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowTurn: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  // 테두리로 만든 세모 (오른쪽을 가리킴)
  arrow: {
    width: 0,
    height: 0,
    borderTopWidth: 6,
    borderBottomWidth: 6,
    borderLeftWidth: 9,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: Palette.ink,
  },
  avatar: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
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
    fontSize: 14,
    fontWeight: '800',
    color: Palette.ink,
  },
});
