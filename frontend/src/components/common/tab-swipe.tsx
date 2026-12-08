/**
 * 화면을 좌우로 밀어서 옆 탭으로 넘어가기
 *
 * - <TabSwipeArea>: 탭 화면이 그려지는 자리(TabSlot)를 감싸요. 손가락을 왼쪽으로 밀면 오른쪽 탭,
 *   오른쪽으로 밀면 왼쪽 탭으로 넘어가요 (탭 바에 놓인 순서: 커뮤니티 · 코스 추천 · 홈 · 친구 · 크루)
 *   미는 동안 화면이 손가락을 따라오고, 손을 떼면 지금 화면이 밖으로 나간 뒤 새 화면이 미끄러져 들어와요
 * - <NoTabSwipe>: 지도나 가로로 넘기는 목록처럼 그 안에서 손가락을 좌우로 움직여야 하는 곳을 감싸요.
 *   이 안에서 시작한 손짓으로는 탭이 넘어가지 않아요
 *
 * 탭 맨 처음 화면에서만 돼요. 커뮤니티의 게시판 글 목록처럼 탭 안에서 더 들어간 화면에서는
 * 넘어가지 않아요 (아이폰의 "왼쪽 끝에서 밀어 뒤로 가기"와 헷갈리지 않게).
 */
import { usePathname } from 'expo-router';
import { useTabTrigger } from 'expo-router/ui';
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions, type ViewProps } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Palette } from '@/constants/theme';

/** 탭 바에 놓인 순서 그대로 (app-tabs.tsx의 TabTrigger name) */
const TAB_ORDER = ['community', 'course', 'index', 'friends', 'crew'];
/** 밀어서 넘길 수 있는 화면 주소 (각 탭의 맨 처음 화면) */
const SWIPE_PATHS = ['/', '/community', '/course', '/friends', '/crew'];

/** 이만큼 옆으로 움직여야 "옆으로 미는 중"으로 봐요 (살짝 스친 건 무시) */
const START_PX = 24;
/** 손을 뗐을 때 이만큼 넘게 밀었으면 탭을 넘겨요 */
const SWIPE_PX = 56;
/** 밀어서 넘길 때 지금 화면이 화면 밖으로 나가는 시간 */
const OUT_MS = 130;

// 지금 손가락이 <NoTabSwipe> 안에서 시작했는지. 손가락을 댈 때마다 다시 정해요
let blocked = false;

export function TabSwipeArea({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const { getTrigger, switchTab } = useTabTrigger({ name: 'index' });
  const start = useRef({ x: 0, y: 0 }); // 손가락을 처음 댄 자리
  const grabX = useRef(0); // 탭 넘기기로 손짓을 가져온 순간의 손가락 자리
  const swiped = useRef(false); // 방금 탭이 밀어서 바뀌었는지 (눌러서 바뀐 것과 들어오는 거리가 달라요)

  const canSwipe = SWIPE_PATHS.includes(pathname);
  /** 지금 보고 있는 탭이 탭 바에서 몇 번째인지 */
  const now = TAB_ORDER.findIndex((name) => getTrigger(name)?.isFocused);

  // 화면이 옆으로 얼마나 밀려 있는지 (0이면 제자리), 얼마나 또렷한지
  const tx = useSharedValue(0);
  const fade = useSharedValue(1);
  const slideStyle = useAnimatedStyle(() => ({
    opacity: fade.get(),
    transform: [{ translateX: tx.get() }],
  }));

  // 탭이 바뀌면 새 화면이 옆에서 미끄러져 들어와요.
  // 오른쪽 탭으로 갔으면 오른쪽에서, 왼쪽 탭으로 갔으면 왼쪽에서 들어와요
  const before = useRef(now);
  useEffect(() => {
    if (now < 0 || before.current === now) return;
    const side = before.current < 0 ? 0 : now > before.current ? 1 : -1;
    before.current = now;
    if (side === 0) return;
    if (swiped.current) {
      // 밀어서 넘겼을 때: 앞 화면이 화면 밖으로 나간 뒤라 반대쪽 끝에서 들어와요
      swiped.current = false;
      tx.set(side * width);
      fade.set(1);
      tx.set(withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) }));
    } else {
      // 탭 바를 눌러서 바꿨을 때: 조금만 옆에서, 흐렸다가 또렷해지며 들어와요
      tx.set(side * width * 0.12);
      fade.set(0);
      tx.set(withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic) }));
      fade.set(withTiming(1, { duration: 180 }));
    }
  }, [now, width, tx, fade]);

  /** 제자리로 되돌리기 (덜 밀었거나 넘어갈 탭이 없을 때) */
  const settle = () => tx.set(withTiming(0, { duration: 180, easing: Easing.out(Easing.cubic) }));

  return (
    <View
      style={styles.area}
      // Capture: 안쪽 화면보다 먼저 불려요. 여기서 막힘 표시를 지우고, <NoTabSwipe> 안이면 그쪽이 다시 켜요
      onTouchStartCapture={(e) => {
        blocked = false;
        start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
      }}
      // 손가락이 움직일 때마다 "이 손짓을 탭 넘기기로 가져올까?"를 물어봐요.
      // 위아래보다 옆으로 2배 넘게 움직였을 때만 가져와서, 위아래로 굴리는 건 그대로 돼요
      onMoveShouldSetResponderCapture={(e) => {
        if (!canSwipe || blocked || e.nativeEvent.touches.length > 1) return false;
        const dx = Math.abs(e.nativeEvent.pageX - start.current.x);
        const dy = Math.abs(e.nativeEvent.pageY - start.current.y);
        return dx > START_PX && dx > dy * 2;
      }}
      onResponderGrant={(e) => {
        grabX.current = e.nativeEvent.pageX;
      }}
      // 미는 동안 화면이 손가락을 따라와요. 넘어갈 탭이 없는 쪽(맨 끝)으로는 조금만 따라와요
      onResponderMove={(e) => {
        const dx = e.nativeEvent.pageX - grabX.current;
        const hasNext = Boolean(TAB_ORDER[now + (dx < 0 ? 1 : -1)]);
        tx.set(hasNext ? dx : dx * 0.2);
      }}
      onResponderRelease={(e) => {
        const dx = e.nativeEvent.pageX - start.current.x;
        const step = dx <= -SWIPE_PX ? 1 : dx >= SWIPE_PX ? -1 : 0;
        const next = TAB_ORDER[now + step];
        if (step === 0 || now < 0 || !next) return settle();
        // 지금 화면을 민 쪽 화면 밖으로 내보낸 다음 탭을 바꿔요. 새 화면은 위의 useEffect가 들여보내요
        swiped.current = true;
        tx.set(withTiming(-step * width, { duration: OUT_MS, easing: Easing.in(Easing.quad) }));
        setTimeout(() => switchTab(next, {}), OUT_MS);
        // 혹시 탭이 안 바뀌었으면 화면이 밖에 나간 채로 남지 않게 제자리로 돌려요
        setTimeout(() => {
          if (!swiped.current) return;
          swiped.current = false;
          settle();
        }, OUT_MS + 500);
      }}
      onResponderTerminate={settle}>
      <Animated.View style={[styles.area, slideStyle]}>{children}</Animated.View>
    </View>
  );
}

/** 이 안에서 시작한 손짓으로는 탭이 넘어가지 않아요 (지도, 가로 목록) */
export function NoTabSwipe(props: ViewProps) {
  return (
    <View
      {...props}
      onTouchStart={(e) => {
        blocked = true;
        props.onTouchStart?.(e);
      }}
    />
  );
}

const styles = StyleSheet.create({
  area: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: Palette.background, // 화면이 옆으로 밀릴 때 뒤에 보이는 색
  },
});
