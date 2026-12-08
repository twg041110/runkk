/**
 * 하단 탭 바가 차지하는 높이
 *
 * 탭 바는 화면 위에 떠 있어서(components/common/app-tabs.tsx), 탭 화면은 화면 맨 아래까지 그려져요.
 * 그래서 목록 맨 끝이나 아래쪽 버튼이 탭 바에 가려지지 않게, 탭 화면은 아래에 이 높이만큼 여백을 둬요.
 *
 * 쓰는 법: const tabSpace = useTabBarSpace();
 *          <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 40 + tabSpace }]}>
 */
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** 둥근 띠 높이 */
export const TAB_BAR_HEIGHT = 68;

/** 띠와 화면 맨 아래 사이 거리. 폰 아래쪽 버튼(뒤로가기 · 홈)이나 홈 막대보다 조금 더 띄워요 */
export function useTabBarBottom() {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom + 6, 14);
}

/** 화면 맨 아래에서 띠 위쪽 끝까지 높이 (탭 화면이 아래에 비워 둘 여백) */
export function useTabBarSpace() {
  return TAB_BAR_HEIGHT + useTabBarBottom();
}
