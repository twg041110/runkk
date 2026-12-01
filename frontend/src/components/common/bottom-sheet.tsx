/**
 * 아래에서 올라오는 시트 (예: 방해 금지 시간 고르기)
 *
 * 열 때: 뒤 화면이 천천히 어두워지고(0.4초), 시트는 아래에서 위로 올라와요(0.3초).
 * 닫을 때: 거꾸로 시트가 내려가고 어두움이 걷힌 뒤에 창이 없어져요.
 * 어두운 배경을 누르면 닫혀요. (Figma: 배경 누르기 · 저장 · 아래로 끌기로 닫힘)
 * TODO: 손가락으로 아래로 끌어서 닫기는 아직 없어요. 필요하면 react-native-gesture-handler로 추가해요.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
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

export function BottomSheet({ visible, onClose, children }: Props) {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const dim = useSharedValue(0); // 어두움 0 → 1
  const slide = useSharedValue(0); // 시트 0(화면 아래 밖) → 1(제자리)
  const [sheetHeight, setSheetHeight] = useState(0);
  // 닫히는 움직임이 끝날 때까지 창을 남겨 둬요 (visible이 false가 돼도 바로 없애지 않아요)
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) {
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
  }, [visible, dim, slide]);

  const dimStyle = useAnimatedStyle(() => ({ opacity: dim.get() }));
  // 시트 높이를 재기 전에는 화면 높이만큼 내려 둬요 (첫 순간 제자리에 번쩍 보이지 않게)
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - slide.get()) * (sheetHeight || screenHeight) }] }));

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
          {/* 맨 위 회색 손잡이 (끌 수 있다는 표시) */}
          <View style={styles.handle} />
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
    paddingTop: 10,
    paddingHorizontal: 20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: Palette.surface,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 16,
    backgroundColor: '#DDE1E6',
  },
});
