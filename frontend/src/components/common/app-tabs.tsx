import {
  TabList,
  TabListProps,
  TabSlot,
  TabTrigger,
  TabTriggerSlotProps,
  Tabs,
} from 'expo-router/ui';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, type ComponentRef, type ComponentType, type Ref } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CommunityIcon, CourseIcon, FlagIcon, FriendsIcon, PlayIcon } from '@/components/common/icons';
import { runButtonCenter, runButtonPulse } from '@/components/run/run-close';
import { Palette } from '@/constants/theme';

export default function AppTabs() {
  return (
    <>
      {/* 화면 배경이 항상 밝은색이라 다크 모드에서도 상태바 글자를 어둡게 둔다 */}
      <StatusBar style="dark" />
      <Tabs>
        <TabSlot />
        <TabList asChild>
          <TabBar>
            <TabTrigger name="community" href="/community" asChild>
              <TabButton label="커뮤니티" Icon={CommunityIcon} />
            </TabTrigger>
            <TabTrigger name="course" href="/course" asChild>
              <TabButton label="코스 추천" Icon={CourseIcon} />
            </TabTrigger>
            <TabTrigger name="index" href="/" asChild>
              <RunButton />
            </TabTrigger>
            <TabTrigger name="friends" href="/friends" asChild>
              <TabButton label="친구와 러닝" Icon={FriendsIcon} />
            </TabTrigger>
            <TabTrigger name="crew" href="/crew" asChild>
              <TabButton label="크루" Icon={FlagIcon} />
            </TabTrigger>
          </TabBar>
        </TabList>
      </Tabs>
    </>
  );
}

// 탭 바: 화면 아래에 둥근 흰 띠가 떠 있는 모양이에요
// 바깥 칸(barWrap)은 화면 배경색으로 자리만 잡고, 그 안의 둥근 띠(bar)에 탭 버튼들이 들어가요
function TabBar({ children, ...props }: TabListProps) {
  const insets = useSafeAreaInsets();
  // 폰 아래쪽 버튼(뒤로가기 · 홈)이나 홈 막대와 겹치지 않게, 그 높이(insets.bottom)보다 조금 더 띄워요
  return (
    <View {...props} style={[styles.barWrap, { paddingBottom: Math.max(insets.bottom + 6, 14) }]}>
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

function TabButton({ label, Icon, isFocused, ...props }: TabButtonProps) {
  // 지금 보고 있는 탭은 검은색 + 굵은 글씨로 표시해요
  const color = isFocused ? Palette.ink : Palette.muted;
  return (
    <Pressable {...props} style={styles.cell}>
      <View style={styles.tab}>
        <Icon color={color} />
        <Text style={[styles.tabLabel, { color }, isFocused && styles.tabLabelFocused]} numberOfLines={1}>
          {label}
        </Text>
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
    // 버튼 칸의 화면 위치를 재서 원의 가운데를 구해요 (원은 칸 위쪽으로 21 튀어나와 있고 지름 82)
    cellRef.current?.measureInWindow((x, y, width) => {
      const center = { x: x + width / 2, y: y - 21 + 41 };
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
  // 탭 바가 차지하는 자리 (화면 배경색). 둥근 띠 둘레의 여백이 돼요
  barWrap: {
    paddingTop: 10,
    paddingHorizontal: 12,
    backgroundColor: Palette.background,
  },
  // 떠 있는 둥근 띠
  bar: {
    flexDirection: 'row',
    height: 68,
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
  tab: {
    alignItems: 'center',
    gap: 3,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  tabLabelFocused: {
    fontWeight: '800',
  },
  // 가운데 버튼의 바깥 원: 화면 배경색 테두리(두께 5)라서 띠에서 살짝 떨어져 보여요
  runButton: {
    width: 82,
    height: 82,
    marginTop: -21,
    borderRadius: 41,
    backgroundColor: Palette.background,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 12px 20px -10px rgba(31, 36, 48, 0.5)',
  },
  // 가운데 버튼의 안쪽 원 (지름 72)
  runCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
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
