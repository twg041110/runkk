/**
 * 러닝 화면 묶음 전체를 흐리게 하며 닫기 (러닝 결과 → 완료 → 홈)
 *
 * 러닝 화면들은 홈 위에 투명하게 겹쳐 열려 있어요 (app/_layout.tsx의 run 설정).
 * 그래서 결과 화면 하나만 흐리게 하면 그 아래 러닝 시작 화면이 보여요.
 * 묶음 전체(run/_layout.tsx)를 이 상자로 감싸서 한꺼번에 흐리게 하면, 아래의 홈이 자연스럽게 드러나요.
 *
 * 쓰는 법: const fadeOut = useRunFade();  fadeOut(() => { 정리하고 홈으로 });
 */
import { createContext, use, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const FADE_MS = 250;

const RunFadeContext = createContext<((after: () => void) => void) | null>(null);

export function RunFadeProvider({ children }: { children: ReactNode }) {
  const opacity = useSharedValue(1);

  // 0.25초 동안 흐려진 뒤 after(홈으로 가기 등)를 불러요
  const fadeOut = (after: () => void) => {
    opacity.set(
      withTiming(0, { duration: FADE_MS, easing: Easing.bezier(0.33, 1, 0.68, 1) }, (finished) => {
        if (finished) scheduleOnRN(after);
      }),
    );
  };

  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return (
    <RunFadeContext value={fadeOut}>
      <Animated.View style={[styles.fill, style]}>{children}</Animated.View>
    </RunFadeContext>
  );
}

export function useRunFade() {
  const fadeOut = use(RunFadeContext);
  if (!fadeOut) throw new Error('useRunFade는 RunFadeProvider 안에서만 쓸 수 있어요');
  return fadeOut;
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
});
