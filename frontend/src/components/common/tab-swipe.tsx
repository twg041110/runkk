/**
 * 탭 화면을 옆으로 나란히 놓고, 좌우로 밀어서 넘기기
 *
 * 탭 화면 다섯 개를 탭 바 순서대로 옆으로 한 줄로 늘어놓아요 (커뮤니티 · 크루 · 홈 · 친구 · 코스 추천).
 * 화면을 밀면 지금 화면과 옆 화면이 붙어서 같이 따라오고, 손을 떼면 가까운 쪽으로 미끄러져 가요.
 * 탭 바를 눌러 바꿀 때도 그 탭까지 옆으로 미끄러져 가요.
 *
 * - <TabPager>: 탭 화면이 그려지는 자리. app-tabs.tsx에서 <TabSlot /> 대신 써요
 * - <NoTabSwipe>: 지도나 가로로 넘기는 목록처럼 그 안에서 손가락을 좌우로 움직여야 하는 곳을 감싸요.
 *   이 안에서 시작한 손짓으로는 탭이 넘어가지 않아요
 *
 * 밀어서 넘기기는 탭 맨 처음 화면과 커뮤니티 안 화면(게시판 · HOT · 내가 쓴 글)에서 돼요.
 * 커뮤니티 안 화면에서는 왼쪽 끝(BACK_EDGE_PX)에서 시작한 손짓은 넘기지 않아요
 * (아이폰의 "왼쪽 끝에서 밀어 뒤로 가기"와 헷갈리지 않게).
 * 다른 탭에 다녀오면 커뮤니티는 메인 화면부터 보여요 (밀어서 돌아와도, 탭 바를 눌러 돌아와도. resetOnFocus)
 *
 * 알아 둘 점: 옆 화면을 미리 보여 줘야 해서, 앱을 켜고 조금 뒤에 다섯 탭 화면을 모두 만들어 둬요
 * (전에는 처음 들어갈 때 만들었어요). 화면에 "보일 때마다 새로 받기"(useFocusEffect)는 전처럼
 * 그 탭에 들어갔을 때만 돌아요.
 */
import { usePathname } from 'expo-router';
import { TabSlot, useTabTrigger } from 'expo-router/ui';
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions, type ViewProps } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Palette } from '@/constants/theme';

/** 탭 바에 놓인 순서 그대로 (app-tabs.tsx의 TabTrigger name = app/(tabs) 안의 파일 이름) */
const TAB_ORDER = ['community', 'crew', 'index', 'friends', 'course'];
/** 밀어서 넘길 수 있는 화면 주소 (각 탭의 맨 처음 화면) */
const SWIPE_PATHS = ['/', '/community', '/course', '/friends', '/crew'];

/** 커뮤니티 안 화면에서는 왼쪽 끝 이만큼은 아이폰 "뒤로 가기" 손짓에 맡겨요 */
const BACK_EDGE_PX = 40;
/** 이만큼 옆으로 움직여야 "옆으로 미는 중"으로 봐요 (살짝 스친 건 무시) */
const START_PX = 24;
/** 손을 뗐을 때 이만큼 넘게 밀었으면 탭을 넘겨요 */
const SWIPE_PX = 56;
/** 맨 끝 탭에서 더 밀었을 때 따라오는 정도 (화면 너비의 이만큼까지만) */
const EDGE_PULL = 0.06;
/** 옆 탭으로 미끄러져 가는 시간 */
const SLIDE_MS = 260;

// 지금 손가락이 <NoTabSwipe> 안에서 시작했는지. 손가락을 댈 때마다 다시 정해요
let blocked = false;

/**
 * 지금 화면에 보이는 자리. 탭 바에서 몇 번째 탭이 가운데 있는지를 소수로 나타내요.
 * 2면 홈이 꽉 차 있고, 2.5면 홈과 친구가 반반씩 보이는 중이에요
 */
const PagerContext = createContext<SharedValue<number> | null>(null);

export function TabPager() {
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const { getTrigger, switchTab } = useTabTrigger({ name: 'index' });
  const start = useRef({ x: 0, y: 0 }); // 손가락을 처음 댄 자리
  const grabX = useRef(0); // 탭 넘기기로 손짓을 가져온 순간의 손가락 자리

  const canSwipe = SWIPE_PATHS.includes(pathname);
  const inCommunity = pathname.startsWith('/community/'); // 커뮤니티 안 화면 (게시판 · HOT · 내가 쓴 글)
  /** 지금 보고 있는 탭이 탭 바에서 몇 번째인지 */
  const found = TAB_ORDER.findIndex((name) => getTrigger(name)?.isFocused);
  const now = found < 0 ? TAB_ORDER.indexOf('index') : found;

  const pos = useSharedValue(now);

  /** 그 자리로 미끄러져 가기 */
  const slideTo = (target: number) =>
    pos.set(withTiming(target, { duration: SLIDE_MS, easing: Easing.out(Easing.cubic) }));

  // 보고 있는 탭이 바뀌면(탭 바를 눌렀거나, 밀어서 넘겼거나) 그 탭 자리로 미끄러져 가요
  useEffect(() => {
    pos.set(withTiming(now, { duration: SLIDE_MS, easing: Easing.out(Easing.cubic) }));
  }, [now, pos]);

  return (
    <PagerContext value={pos}>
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
          const allowed = canSwipe || (inCommunity && start.current.x > BACK_EDGE_PX);
          if (!allowed || blocked || e.nativeEvent.touches.length > 1) return false;
          const dx = Math.abs(e.nativeEvent.pageX - start.current.x);
          const dy = Math.abs(e.nativeEvent.pageY - start.current.y);
          return dx > START_PX && dx > dy * 2;
        }}
        onResponderGrant={(e) => {
          grabX.current = e.nativeEvent.pageX;
        }}
        // 미는 동안 화면들이 손가락을 따라와요. 맨 끝 탭에서 바깥쪽으로는 아주 조금만 따라와요
        onResponderMove={(e) => {
          const moved = (grabX.current - e.nativeEvent.pageX) / width; // 왼쪽으로 밀면 +
          const last = TAB_ORDER.length - 1;
          pos.set(Math.min(last + EDGE_PULL, Math.max(-EDGE_PULL, now + moved)));
        }}
        onResponderRelease={(e) => {
          const dx = e.nativeEvent.pageX - start.current.x;
          const step = dx <= -SWIPE_PX ? 1 : dx >= SWIPE_PX ? -1 : 0;
          const next = TAB_ORDER[now + step];
          if (step === 0 || !next) return slideTo(now); // 덜 밀었거나 넘어갈 탭이 없으면 제자리로
          slideTo(now + step);
          switchTab(next, { resetOnFocus: next === 'community' }); // 커뮤니티로 돌아오면 메인 화면부터
        }}
        onResponderTerminate={() => slideTo(now)}>
        {/* 탭 화면들을 숨기지 않고 모두 그려 두고(detachInactiveScreens 끔), 한 화면씩 자리를 잡아 줘요 */}
        <TabSlot
          detachInactiveScreens={false}
          style={styles.area}
          renderFn={(descriptor, { isFocused }) => (
            <Page key={descriptor.route.key} name={descriptor.route.name} isFocused={isFocused}>
              {descriptor.render()}
            </Page>
          )}
        />
      </View>
    </PagerContext>
  );
}

/** 탭 화면 하나. 탭 바 순서에 맞는 자리에 놓이고, 보이는 자리(pos)가 움직이면 같이 옆으로 움직여요 */
function Page({ name, isFocused, children }: { name: string; isFocused: boolean; children: ReactNode }) {
  const pos = use(PagerContext);
  const { width } = useWindowDimensions();
  const slot = Math.max(0, TAB_ORDER.indexOf(name)); // 탭 바에서 몇 번째 탭인지

  // 처음부터 다섯 화면을 한꺼번에 만들면 앱이 늦게 켜져요.
  // 보고 있는 탭은 바로, 나머지는 조금 뒤에 하나씩 만들어요
  const [ready, setReady] = useState(isFocused);
  useEffect(() => {
    if (ready) return;
    if (isFocused) {
      setReady(true);
      return;
    }
    const timer = setTimeout(() => setReady(true), 500 + slot * 150);
    return () => clearTimeout(timer);
  }, [ready, isFocused, slot]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: (slot - (pos ? pos.get() : slot)) * width }],
  }));

  return (
    <Animated.View
      style={[styles.page, style]}
      // 보고 있는 탭이 아니면 손가락도, 화면 읽어 주기도 닿지 않게 해요
      pointerEvents={isFocused ? 'auto' : 'none'}
      accessibilityElementsHidden={!isFocused}
      importantForAccessibility={isFocused ? 'auto' : 'no-hide-descendants'}>
      {ready ? children : null}
    </Animated.View>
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
    backgroundColor: Palette.background, // 화면 사이로 잠깐 보일 수 있는 뒤 색
  },
  page: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
});
