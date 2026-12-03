/**
 * 밀어서 잠금 해제 (러닝 중 화면 잠금)
 *
 * 아이폰에서 전화 받을 때처럼, 오른쪽 끝의 노란 동그라미(자물쇠)를 왼쪽 끝까지 밀면 잠금이 풀려요.
 * - 끝까지(85% 이상) 밀고 놓으면 끝으로 붙은 뒤 onUnlock을 불러요. 덜 밀고 놓으면 제자리로 돌아가요.
 * - 미는 만큼 가운데 "밀어서 잠금 해제" 글자가 흐려져요.
 * - 화면 낭독기(TalkBack · VoiceOver)는 밀 수 없어서, 두 번 탭하면 바로 풀리게 해 뒀어요.
 */
import { useMemo, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { ChevronLeftIcon, LockIcon } from '@/components/common/icons';
import { Palette } from '@/constants/theme';

const HEIGHT = 72;
const PAD = 6; // 동그라미와 막대 테두리 사이
const KNOB = HEIGHT - PAD * 2;
const UNLOCK_AT = 0.85; // 이만큼(85%) 넘게 밀고 놓으면 풀려요
const EASE_OUT = Easing.out(Easing.cubic);

export function SlideToUnlock({ onUnlock }: { onUnlock: () => void }) {
  const [width, setWidth] = useState(0); // 막대 너비 (그려진 뒤에 알 수 있어요)
  const maxDrag = Math.max(width - KNOB - PAD * 2, 1); // 동그라미가 갈 수 있는 거리
  const drag = useSharedValue(0); // 왼쪽으로 민 거리 (0 ~ maxDrag)

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        // 왼쪽으로 민 만큼만 따라와요 (오른쪽 · 끝을 넘어서는 안 가요)
        onPanResponderMove: (_, g) => drag.set(Math.min(Math.max(-g.dx, 0), maxDrag)),
        onPanResponderRelease: (_, g) => {
          if (-g.dx >= maxDrag * UNLOCK_AT) {
            drag.set(
              withTiming(maxDrag, { duration: 120, easing: EASE_OUT }, (finished) => {
                if (finished) scheduleOnRN(onUnlock);
              }),
            );
          } else {
            drag.set(withTiming(0, { duration: 250, easing: EASE_OUT }));
          }
        },
        onPanResponderTerminate: () => drag.set(withTiming(0, { duration: 250, easing: EASE_OUT })),
      }),
    [drag, maxDrag, onUnlock],
  );

  const knobStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -drag.get() }] }));
  const labelStyle = useAnimatedStyle(() => ({ opacity: Math.max(1 - (drag.get() / maxDrag) * 1.6, 0) }));

  return (
    <View
      style={styles.track}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="밀어서 잠금 해제"
      accessibilityHint="두 번 탭하면 잠금이 풀려요"
      accessibilityActions={[{ name: 'activate', label: '잠금 해제' }]}
      onAccessibilityAction={onUnlock}>
      <Animated.View style={[styles.label, labelStyle]} pointerEvents="none">
        <ChevronLeftIcon color={Palette.hint} size={18} />
        <Text style={styles.labelText}>밀어서 잠금 해제</Text>
      </Animated.View>
      <Animated.View style={[styles.knob, knobStyle]} {...pan.panHandlers}>
        <LockIcon color={Palette.ink} size={26} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    alignSelf: 'stretch',
    height: HEIGHT,
    justifyContent: 'center',
    borderRadius: HEIGHT / 2,
    backgroundColor: Palette.surface,
  },
  label: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingRight: KNOB, // 동그라미에 가리지 않게 글자를 조금 왼쪽으로
  },
  labelText: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.muted,
  },
  knob: {
    position: 'absolute',
    right: PAD,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.accent,
  },
});
