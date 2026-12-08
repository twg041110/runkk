/**
 * 러닝 화면 묶음을 닫는 모션 두 가지 (run/_layout.tsx가 러닝 화면 전체를 이 상자로 감싸요)
 *
 * 1. closeToButton — 모든 X 버튼 · 러닝 시작 화면의 안드로이드 뒤로가기
 *    러닝 시작 · 목표 정하기 · 코스 화면 어디서 닫든 똑같이, 원이 홈의 러닝 시작 버튼으로 줄어들어요 (열 때의 반대)
 *    ① 러닝 화면 내용이 한꺼번에 빠르게 사라지고 (0.12초) — 뒤에 깔아 둔 화면 가득한 원(바탕색)만 남아요
 *    ② 원이 버튼 크기로 줄어들며 바탕색 → 검정 (0.35초, 빠르게 줄다가 버튼 근처에서 천천히)
 *    ③ 버튼 근처에서는 원이 서서히 투명해져서 아래의 진짜 버튼이 비쳐 보여요 (툭 바뀌지 않게)
 *    ④ 원이 닿기 직전부터 홈의 버튼이 살짝 작아졌다 돌아오고(runButtonPulse), 다 줄면 홈으로
 *
 * 2. fadeOut — 러닝 결과의 완료
 *    러닝을 다 마치고 나가는 순간이라 원 대신 러닝 화면 전체가 조용히 흐려지며(0.25초) 홈이 드러나요.
 *
 * 러닝 화면들은 홈 위에 투명하게 겹쳐 열려 있어서(app/_layout.tsx의 run 설정), 묶음 전체를 흐리게 하면 홈이 보여요.
 * 쓰는 법: const { closeToButton, fadeOut } = useRunClose();
 */
import { router, useNavigation } from 'expo-router';
import { createContext, use, useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  makeMutable,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { circleFrame, endRadiusFor } from '@/components/run/circle-reveal';

const CONTENT_OUT_MS = 120; // 닫을 때 내용이 사라지는 시간
const SHRINK_DELAY_MS = 100; // 내용이 거의 사라진 뒤 원이 줄어들기 시작
const SHRINK_MS = 350; // 원이 버튼 크기로 줄어드는 시간
const EASE_OUT = Easing.bezier(0.33, 1, 0.68, 1); // 빠르게 시작해서 부드럽게 멈춤 (원 줄이기 · 흐리기 · 버튼 반응)
const FADE_BELOW = 0.08; // 원이 이 크기(전체의 8%) 아래로 줄면 투명해지기 시작해요
const PULSE_LEAD_MS = 100; // 원이 다 줄기 이만큼 전에 버튼 반응을 시작해요 (닿는 순간과 이어지게)
const FADE_MS = 250; // 완료: 흐려지는 시간

/**
 * 홈의 러닝 시작 버튼이 "원을 받았다"는 표시 (0 → 1 → 0). 버튼(app-tabs.tsx)이 이 값을 보고 살짝 작아졌다 돌아와요.
 * 홈과 러닝 화면이 서로 다른 화면이라 화면 밖(모듈)에 하나만 만들어 두고 같이 써요.
 */
export const runButtonPulse = makeMutable(0);

/** 홈의 러닝 시작 버튼 가운데 위치. 버튼을 눌러 러닝 화면을 열 때 버튼이 적어 둬요 (닫을 때 원이 여기로 줄어들어요) */
export const runButtonCenter: { current: { x: number; y: number } | null } = { current: null };

type RunClose = { closeToButton: () => void; fadeOut: (after: () => void) => void };

const RunCloseContext = createContext<RunClose | null>(null);

export function RunCloseProvider({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  const stackOpacity = useSharedValue(1); // 러닝 화면 묶음 전체의 진하기
  const circle = useSharedValue(1); // 닫기 원 크기 (1: 화면 전체, 0: 버튼 크기)
  const circleShown = useSharedValue(0); // 닫기 원은 닫는 동안에만 보여요
  const busyRef = useRef(false); // X를 여러 번 눌러도 한 번만 닫혀요

  const center = runButtonCenter.current;
  const cx = center?.x ?? width / 2;
  const cy = center?.y ?? height / 2;
  const endRadius = endRadiusFor(cx, cy, width, height);

  const goHome = () => router.dismissTo('/'); // 러닝 화면들을 모두 닫고 홈으로

  // 홈 버튼이 아닌 곳(내 러닝 기록 · 코스 상세 등)에서 열었으면, 닫을 때 홈이 아니라 열기 전 화면으로 돌아가요.
  // 여기서 navigation은 러닝 화면 묶음 바깥(앱 전체) 것이라, goBack 한 번에 러닝 화면들이 모두 닫혀요
  const navigation = useNavigation();
  const leave = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else goHome();
  };
  // 러닝 화면 묶음이 닫히면 버튼 위치를 지워요. 안 지우면 다음에 다른 곳에서 열었을 때도 홈 버튼으로 줄어드는 모션이 나와요
  useEffect(() => {
    return () => {
      runButtonCenter.current = null;
    };
  }, []);

  const fadeOut = (after: () => void) => {
    if (busyRef.current) return;
    busyRef.current = true;
    stackOpacity.set(
      withTiming(0, { duration: FADE_MS, easing: EASE_OUT }, (finished) => {
        if (finished) scheduleOnRN(after);
      }),
    );
  };

  const closeToButton = () => {
    if (!runButtonCenter.current) {
      fadeOut(leave); // 홈 버튼으로 열지 않았으면 그냥 흐려지며 닫고, 열기 전 화면으로 돌아가요
      return;
    }
    if (busyRef.current) return;
    busyRef.current = true;
    circleShown.set(1);
    stackOpacity.set(withTiming(0, { duration: CONTENT_OUT_MS }));
    circle.set(
      withDelay(
        SHRINK_DELAY_MS,
        withTiming(0, { duration: SHRINK_MS, easing: EASE_OUT }, (finished) => {
          if (finished) scheduleOnRN(goHome); // 다 줄었으면 홈으로 돌아가요
        }),
      ),
    );
    // 원이 버튼에 닿기 직전: 홈의 버튼이 살짝 작아졌다 돌아와요
    runButtonPulse.set(
      withDelay(
        SHRINK_DELAY_MS + SHRINK_MS - PULSE_LEAD_MS,
        withSequence(withTiming(1, { duration: 90 }), withTiming(0, { duration: 180, easing: EASE_OUT })),
      ),
    );
  };

  const circleStyle = useAnimatedStyle(() => ({
    ...circleFrame(circle.get(), cx, cy, endRadius),
    // 닫는 동안에만 보이고, 버튼 근처에서는 서서히 투명해져요
    opacity: circleShown.get() * interpolate(circle.get(), [0, FADE_BELOW], [0, 1], 'clamp'),
  }));
  const stackStyle = useAnimatedStyle(() => ({ opacity: stackOpacity.get() }));

  return (
    <RunCloseContext value={{ closeToButton, fadeOut }}>
      <View style={styles.fill}>
        {/* 러닝 화면들 뒤에 깔아 두는 닫기 원 (평소에는 안 보여요) */}
        <Animated.View style={[styles.circle, circleStyle]} pointerEvents="none" />
        <Animated.View style={[styles.fill, stackStyle]}>{children}</Animated.View>
      </View>
    </RunCloseContext>
  );
}

export function useRunClose() {
  const close = use(RunCloseContext);
  if (!close) throw new Error('useRunClose는 RunCloseProvider 안에서만 쓸 수 있어요');
  return close;
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  circle: {
    position: 'absolute',
  },
});
