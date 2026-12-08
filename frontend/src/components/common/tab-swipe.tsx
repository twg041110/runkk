/**
 * 화면을 좌우로 밀어서 옆 탭으로 넘어가기
 *
 * - <TabSwipeArea>: 탭 화면이 그려지는 자리(TabSlot)를 감싸요. 손가락을 왼쪽으로 밀면 오른쪽 탭,
 *   오른쪽으로 밀면 왼쪽 탭으로 넘어가요 (탭 바에 놓인 순서: 커뮤니티 · 코스 추천 · 홈 · 친구와 러닝 · 크루)
 * - <NoTabSwipe>: 지도나 가로로 넘기는 목록처럼 그 안에서 손가락을 좌우로 움직여야 하는 곳을 감싸요.
 *   이 안에서 시작한 손짓으로는 탭이 넘어가지 않아요
 *
 * 탭 맨 처음 화면에서만 돼요. 커뮤니티의 게시판 글 목록처럼 탭 안에서 더 들어간 화면에서는
 * 넘어가지 않아요 (아이폰의 "왼쪽 끝에서 밀어 뒤로 가기"와 헷갈리지 않게).
 */
import { usePathname } from 'expo-router';
import { useTabTrigger } from 'expo-router/ui';
import { useRef, type ReactNode } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

/** 탭 바에 놓인 순서 그대로 (app-tabs.tsx의 TabTrigger name) */
const TAB_ORDER = ['community', 'course', 'index', 'friends', 'crew'];
/** 밀어서 넘길 수 있는 화면 주소 (각 탭의 맨 처음 화면) */
const SWIPE_PATHS = ['/', '/community', '/course', '/friends', '/crew'];

/** 이만큼 옆으로 움직여야 "옆으로 미는 중"으로 봐요 (살짝 스친 건 무시) */
const START_PX = 24;
/** 손을 뗐을 때 이만큼 넘게 밀었으면 탭을 넘겨요 */
const SWIPE_PX = 56;

// 지금 손가락이 <NoTabSwipe> 안에서 시작했는지. 손가락을 댈 때마다 다시 정해요
let blocked = false;

export function TabSwipeArea({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { getTrigger, switchTab } = useTabTrigger({ name: 'index' });
  const start = useRef({ x: 0, y: 0 }); // 손가락을 처음 댄 자리

  const canSwipe = SWIPE_PATHS.includes(pathname);

  /** step: +1이면 오른쪽 탭, -1이면 왼쪽 탭. 맨 끝에서는 아무 일도 없어요 */
  const move = (step: number) => {
    const now = TAB_ORDER.findIndex((name) => getTrigger(name)?.isFocused);
    const next = TAB_ORDER[now + step];
    if (now < 0 || !next) return;
    switchTab(next, {});
  };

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
      onResponderRelease={(e) => {
        const dx = e.nativeEvent.pageX - start.current.x;
        if (dx <= -SWIPE_PX) move(1);
        else if (dx >= SWIPE_PX) move(-1);
      }}>
      {children}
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
  },
});
