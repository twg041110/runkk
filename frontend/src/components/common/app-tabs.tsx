import {
  TabList,
  TabListProps,
  TabTrigger,
  TabTriggerSlotProps,
  Tabs,
} from 'expo-router/ui';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, type ComponentRef, type ComponentType, type Ref } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { CommunityIcon, CourseIcon, FlagIcon, FriendsIcon, PlayIcon } from '@/components/common/icons';
import { TAB_BAR_HEIGHT, useTabBarBottom } from '@/components/common/tab-bar-space';
import { TabPager } from '@/components/common/tab-swipe';
import { runButtonCenter, runButtonPulse } from '@/components/run/run-close';
import { Palette } from '@/constants/theme';

export default function AppTabs() {
  return (
    <>
      {/* 화면 배경이 항상 밝은색이라 다크 모드에서도 상태바 글자를 어둡게 둔다 */}
      <StatusBar style="dark" />
      <Tabs>
        {/* 탭 화면들을 옆으로 나란히 놓고, 좌우로 밀면 옆 탭으로 넘어가요 (components/common/tab-swipe.tsx) */}
        <TabPager />
        <TabList asChild>
          <TabBar>
            {/* resetOnFocus: 다른 탭에 다녀오면 게시판 · 글쓰기 대신 커뮤니티 메인부터 보여요 */}
            <TabTrigger name="community" href="/community" resetOnFocus asChild>
              <TabButton label="커뮤니티" Icon={CommunityIcon} />
            </TabTrigger>
            <TabTrigger name="crew" href="/crew" asChild>
              <TabButton label="크루" Icon={FlagIcon} />
            </TabTrigger>
            <TabTrigger name="index" href="/" asChild>
              <RunButton />
            </TabTrigger>
            <TabTrigger name="friends" href="/friends" asChild>
              <TabButton label="친구" Icon={FriendsIcon} />
            </TabTrigger>
            <TabTrigger name="course" href="/course" asChild>
              <TabButton label="코스 추천" Icon={CourseIcon} />
            </TabTrigger>
          </TabBar>
        </TabList>
      </Tabs>
    </>
  );
}

// 탭 바: 둥근 띠만 화면 위에 떠 있어요. 뒤로는 탭 화면이 화면 맨 아래까지 그대로 보여요
// 바깥 칸(barWrap)은 색이 없는 자리 잡기용이고, 띠 둘레는 손가락이 통과해서 뒤 화면을 그대로 만질 수 있어요
// 탭 화면들은 띠에 가려지지 않게 아래 여백을 둬요 (components/common/tab-bar-space.ts)
function TabBar({ children, ...props }: TabListProps) {
  const bottom = useTabBarBottom();
  return (
    <View {...props} pointerEvents="box-none" style={[styles.barWrap, { paddingBottom: bottom }]}>
      <View style={styles.bar}>{children}</View>
    </View>
  );
}

// RN 0.88의 엄격한 타입에서는 expo-router가 주는 ref 타입이 Pressable과 달라서 Pressable 기준으로 맞춘다
type TriggerProps = Omit<TabTriggerSlotProps, 'ref'> & { ref?: Ref<ComponentRef<typeof Pressable>> };

type TabButtonProps = TriggerProps & {
  label: string;
  Icon: ComponentType<{ color: string }>;
};

// 가운데 러닝 시작 버튼의 바깥 원 지름
const RUN_SIZE = 74;
// 화면 양옆에서 탭 칸이 시작되는 곳까지의 여백 합 (barWrap 12 + bar 6, 양쪽)
const BAR_SIDE = (12 + 6) * 2;

/**
 * 탭을 덮는 사각형의 양옆 여백.
 * 러닝 시작 원이 옆 칸으로 넘어온 만큼 + 1만 띄워서, 원과 겹치지 않는 선에서 사각형을 가장 크게 해요.
 * 화면이 넓어서 원이 칸 안에 다 들어가면 여백은 2예요. 모든 탭이 같은 여백을 써서 사각형 크기가 같아요
 */
function coverMargin(screenWidth: number) {
  const cell = (screenWidth - BAR_SIDE) / 5; // 탭 한 칸 너비
  return Math.max(2, (RUN_SIZE - cell) / 2 + 1);
}

// 탭 버튼: 회색 아이콘 + 글씨 위에, 보고 있는 탭이면 검은 사각형(밝은 아이콘 + 글씨)이 덮여요
// 다른 탭으로 가면 이 사각형이 작아지며 사라지고, 새 탭의 사각형이 조금 뒤에 커지며 나타나요
function TabButton({ label, Icon, isFocused, ...props }: TabButtonProps) {
  // 0이면 사각형이 없고 1이면 다 덮인 상태예요
  const { width } = useWindowDimensions();
  const on = useSharedValue(isFocused ? 1 : 0);
  useEffect(() => {
    on.set(
      isFocused
        ? // 앞 탭의 사각형이 작아진 다음에 커지도록 조금 기다렸다 시작해요
          withDelay(110, withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }))
        : withTiming(0, { duration: 130, easing: Easing.in(Easing.cubic) }),
    );
  }, [isFocused, on]);
  const coverStyle = useAnimatedStyle(() => ({
    opacity: on.get(),
    transform: [{ scale: 0.4 + 0.6 * on.get() }],
  }));

  return (
    <Pressable {...props} style={styles.cell}>
      <View style={[styles.tab, { marginHorizontal: coverMargin(width) }]}>
        <Icon color={Palette.muted} />
        <Text style={[styles.tabLabel, { color: Palette.muted }]} numberOfLines={1}>
          {label}
        </Text>
        {/* 덮는 사각형. 같은 내용을 한 번 더 그린 것이라 화면 읽어 주기에는 숨겨요 */}
        <Animated.View
          style={[styles.tabCover, coverStyle]}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <Icon color={Palette.background} />
          <Text style={[styles.tabLabel, styles.tabLabelFocused]} numberOfLines={1}>
            {label}
          </Text>
        </Animated.View>
      </View>
    </Pressable>
  );
}

// 크기를 움직일 수 있는 Pressable (러닝 화면을 닫을 때 버튼이 살짝 작아졌다 돌아와요)
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// 가운데 버튼: 다른 탭에서 누르면 홈으로 오고, 홈에서 누르면 러닝 시작 화면을 열어요
// 러닝 시작 화면은 이 버튼의 원 자리에서부터 원이 커지면서 나타나요 (components/run/circle-reveal.tsx)
// 러닝 시작 화면을 닫으면 원이 이 버튼으로 줄어들어 오고, 닿는 순간 버튼이 0.92배로 작아졌다 돌아와요
function RunButton({ isFocused, onPress, ...props }: TriggerProps) {
  const cellRef = useRef<ComponentRef<typeof View>>(null);
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.08 * runButtonPulse.get() }] }));

  const openRun = () => {
    // 버튼 칸의 화면 위치를 재서 원의 가운데를 구해요 (원은 칸 위쪽으로 15 튀어나와 있고 지름 74)
    cellRef.current?.measureInWindow((x, y, width) => {
      const center = { x: x + width / 2, y: y - 15 + 37 };
      runButtonCenter.current = center; // 닫을 때 원이 이 자리로 줄어들어요 (run-close.tsx)
      router.push({ pathname: '/run', params: { rx: String(center.x), ry: String(center.y) } });
    });
  };

  return (
    <View ref={cellRef} style={styles.runCell}>
      <AnimatedPressable
        {...props}
        onPress={
          isFocused
            ? (e) => {
                e.preventDefault(); // 웹에서 버튼이 홈 링크라서, 링크로 이동하지 않게 막아요
                openRun();
              }
            : onPress
        }
        style={[styles.runButton, pulseStyle]}>
        {/* 홈에 있을 때는 검은 원, 다른 탭에 있을 때는 회색 원 */}
        <View style={[styles.runCircle, !isFocused && styles.runCircleIdle]}>
          <PlayIcon color={Palette.background} />
          <Text style={styles.runLabel}>러닝 시작</Text>
        </View>
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  // 띠를 화면 맨 아래에 띄워 두는 칸 (색 없음)
  barWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 12,
  },
  // 떠 있는 둥근 띠
  bar: {
    flexDirection: 'row',
    height: TAB_BAR_HEIGHT,
    paddingHorizontal: 6,
    borderRadius: 34,
    backgroundColor: Palette.surface,
    boxShadow: '0px 12px 26px -14px rgba(31, 36, 48, 0.45)',
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 가운데 버튼 칸: 원이 띠 위로 튀어나오게 위쪽에 붙여요
  runCell: {
    flex: 1,
    alignItems: 'center',
  },
  // 탭 하나의 자리. 글자 수와 상관없이 모든 탭이 같은 크기라서 덮는 사각형도 크기가 같아요
  tab: {
    alignSelf: 'stretch',
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  // 보고 있는 탭을 덮는 검은 사각형 (tab과 같은 자리 · 같은 배치라서 아이콘과 글씨가 딱 겹쳐요)
  tabCover: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderRadius: 14,
    backgroundColor: Palette.ink,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  tabLabelFocused: {
    fontWeight: '700',
    color: Palette.background,
  },
  // 가운데 버튼의 바깥 원: 화면 배경색 테두리(두께 5)라서 띠에서 살짝 떨어져 보여요
  // 옆 탭의 검은 사각형은 이 원을 피해서 크기를 정해요 (위의 coverMargin)
  runButton: {
    width: RUN_SIZE,
    height: RUN_SIZE,
    marginTop: -15,
    borderRadius: RUN_SIZE / 2,
    backgroundColor: Palette.background,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 12px 20px -10px rgba(31, 36, 48, 0.5)',
  },
  // 가운데 버튼의 안쪽 원 (지름 64)
  runCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  runCircleIdle: {
    backgroundColor: Palette.muted,
  },
  runLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: Palette.background,
  },
});
