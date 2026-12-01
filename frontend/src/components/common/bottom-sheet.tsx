/**
 * 아래에서 올라오는 시트 (예: 방해 금지 시간 고르기)
 *
 * 열 때: 뒤 화면이 천천히 어두워지고(0.4초), 시트는 아래에서 위로 올라와요(0.3초).
 * 닫을 때: 거꾸로 시트가 내려가고 어두움이 걷힌 뒤에 창이 없어져요.
 * 닫는 방법 (Figma: 배경 누르기 · 저장 · 아래로 끌기로 닫힘)
 * - 어두운 배경을 누르기
 * - 맨 위 손잡이 줄을 잡고 아래로 끌기: 손가락을 따라 시트가 내려가고, 80 넘게 끌거나 빠르게 휙 내리면 닫혀요.
 *   조금만 끌다 놓으면 제자리로 돌아와요. (시트 안의 휠 · 목록과 겹치지 않게 손잡이 줄에서만 끌 수 있어요)
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Modal, PanResponder, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Palette } from '@/constants/theme';

type Props = {
  visible: boolean;
  onClose: () => void;
  children: ReactNode; // 시트 안에 들어갈 내용
};

const DIM_MS = 400; // 어두워지는 시간 (천천히)
const SHEET_MS = 300; // 시트가 올라오는 시간
const EASE_OUT = Easing.bezier(0.33, 1, 0.68, 1); // 빠르게 시작해서 부드럽게 멈춤
const CLOSE_DRAG = 80; // 이만큼 넘게 끌어 내리면 닫혀요
const CLOSE_SPEED = 0.8; // 이보다 빠르게 휙 내려도 닫혀요

export function BottomSheet({ visible, onClose, children }: Props) {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const dim = useSharedValue(0); // 어두움 0 → 1
  const slide = useSharedValue(0); // 시트 0(화면 아래 밖) → 1(제자리)
  const drag = useSharedValue(0); // 손잡이를 잡고 아래로 끈 거리
  const [sheetHeight, setSheetHeight] = useState(0);
  // 닫히는 움직임이 끝날 때까지 창을 남겨 둬요 (visible이 false가 돼도 바로 없애지 않아요)
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) {
      drag.set(0);
      dim.set(withTiming(1, { duration: DIM_MS }));
      slide.set(withTiming(1, { duration: SHEET_MS, easing: EASE_OUT }));
    } else {
      slide.set(withTiming(0, { duration: SHEET_MS - 80, easing: EASE_OUT }));
      dim.set(
        withTiming(0, { duration: SHEET_MS }, (finished) => {
          if (finished) scheduleOnRN(setMounted, false);
        }),
      );
    }
  }, [visible, dim, slide, drag]);

  // 손잡이 끌기: 아래로만 따라 내려가고, 놓았을 때 많이(또는 빠르게) 내렸으면 닫고 아니면 제자리로
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, g) => drag.set(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > CLOSE_DRAG || g.vy > CLOSE_SPEED) onClose(); // 지금 끌린 자리에서 이어서 내려가며 닫혀요
          else drag.set(withTiming(0, { duration: 200, easing: EASE_OUT }));
        },
        onPanResponderTerminate: () => drag.set(withTiming(0, { duration: 200, easing: EASE_OUT })),
      }),
    [drag, onClose],
  );

  const height = sheetHeight || screenHeight;
  // 끌어 내리는 만큼 배경도 조금씩 밝아져요
  const dimStyle = useAnimatedStyle(() => ({ opacity: dim.get() * (1 - Math.min(drag.get() / height, 1)) }));
  // 시트 높이를 재기 전에는 화면 높이만큼 내려 둬요 (첫 순간 제자리에 번쩍 보이지 않게)
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - slide.get()) * height + drag.get() }] }));

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.wrap}>
        {/* 시트 위쪽의 어두운 빈 공간. 누르면 닫혀요 */}
        <Animated.View style={[styles.dim, dimStyle]}>
          <Pressable style={styles.fill} onPress={onClose} accessibilityLabel="닫기" />
        </Animated.View>
        <Animated.View
          style={[styles.sheet, { paddingBottom: insets.bottom + 16 }, sheetStyle]}
          onLayout={(e) => setSheetHeight(e.nativeEvent.layout.height)}>
          {/* 맨 위 회색 손잡이 줄: 여기를 잡고 아래로 끌면 닫혀요 (손잡이만 작게 잡지 않아도 되게 줄 전체가 잡혀요) */}
          <View style={styles.grab} {...pan.panHandlers} accessibilityLabel="아래로 끌어서 닫기">
            <View style={styles.handle} />
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    justifyContent: 'flex-end', // 시트를 화면 아래에 붙여요
  },
  dim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  fill: {
    flex: 1,
  },
  sheet: {
    paddingHorizontal: 20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: Palette.surface,
  },
  grab: {
    marginHorizontal: -20, // 시트 양옆 끝까지 잡히게
    paddingTop: 10,
    paddingBottom: 16,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.border,
  },
});
