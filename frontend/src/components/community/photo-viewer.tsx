/**
 * 글 사진 크게 보기 (글 상세에서 사진을 누르면 열려요)
 *
 * - 검은 화면에 사진을 꽉 차게(비율 그대로) 보여 줘요. 옆으로 밀어 다음 · 이전 사진, 위에 "2/5"
 * - 두 손가락으로 벌리면 확대(4배까지), 확대한 채로 한 손가락으로 끌면 사진 안을 움직여요
 * - 두 번 톡톡 누르면 2배 확대 ↔ 원래 크기
 * - 확대한 동안에는 옆으로 넘기지 않아요 (원래 크기로 돌아오면 다시 넘길 수 있어요)
 * - 닫기: 왼쪽 위 X, 안드로이드 뒤로 가기
 * Figma에는 이 화면이 없어서 앱 디자인(검정 · 흰 글자)에 맞춰 만들었어요
 *
 * 손짓은 react-native-gesture-handler 3 (usePinchGesture 등). 창(Modal) 안에서는 GestureHandlerRootView로 감싸야 동작해요.
 * 옆으로 넘기기도 같은 손짓(끌기)으로 직접 해요. 가로 목록(FlatList)을 쓰면 목록이 두 손가락 손짓을 가져가서 확대가 안 됐어요
 */
import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { CloseIcon } from '@/components/common/icons';
import { photoUrl } from '@/lib/photos';

const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2;
const FLIP_RATIO = 0.2; // 화면 너비의 이만큼 넘게 밀면 다음 사진으로
const FLIP_SPEED = 500; // 이보다 빠르게 휙 밀어도 다음 사진으로

/** start: 처음 보여 줄 사진 순서 (null이면 닫혀 있어요) */
export function PhotoViewer({ photos, start, onClose }: { photos: string[]; start: number | null; onClose: () => void }) {
  return (
    <Modal visible={start !== null} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <GestureHandlerRootView style={styles.screen}>
        {/* 열 때마다 새로 만들어서, 누른 사진 · 원래 크기부터 보여요 */}
        {start !== null && <Viewer key={start} photos={photos} start={start} onClose={onClose} />}
      </GestureHandlerRootView>
    </Modal>
  );
}

function Viewer({ photos, start, onClose }: { photos: string[]; start: number; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const last = photos.length - 1;
  const [index, setIndex] = useState(start); // 지금 사진 ("2/5" 글자 · 확대할 사진)
  const current = useSharedValue(start); // 같은 값을 손짓 쪽에서 읽으려고 하나 더 둬요
  const pos = useSharedValue(start); // 보이는 자리 (1.5면 2번째와 3번째 사진이 반씩)

  // 지금 사진의 확대 배율과 끌어 둔 자리
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1); // 손가락을 대기 전 배율
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  /** 확대한 만큼만 끌 수 있게 (사진 가장자리 밖으로 안 나가게) */
  const clamp = (value: number, size: number, s: number) => {
    'worklet';
    const limit = (size * (s - 1)) / 2;
    return Math.min(limit, Math.max(-limit, value));
  };

  /** 이 배율로 맞추고, 끌어 둔 자리도 배율 안쪽으로 당겨요 */
  const settle = (s: number) => {
    'worklet';
    const nx = s <= 1 ? 0 : clamp(x.get(), width, s);
    const ny = s <= 1 ? 0 : clamp(y.get(), height, s);
    scale.set(withTiming(s));
    x.set(withTiming(nx));
    y.set(withTiming(ny));
    savedScale.set(s);
    savedX.set(nx);
    savedY.set(ny);
  };

  const pinch = usePinchGesture({
    onUpdate: (e) => {
      scale.set(Math.min(MAX_SCALE, Math.max(1, savedScale.get() * e.scale)));
    },
    onDeactivate: () => {
      settle(scale.get() < 1.05 ? 1 : scale.get());
    },
  });

  // 한 손가락 끌기: 확대했으면 사진 안을 움직이고, 아니면 옆 사진으로 넘겨요
  const pan = usePanGesture({
    maxPointers: 1,
    onUpdate: (e) => {
      if (savedScale.get() > 1) {
        x.set(clamp(savedX.get() + e.translationX, width, scale.get()));
        y.set(clamp(savedY.get() + e.translationY, height, scale.get()));
        return;
      }
      // 맨 처음 · 마지막 사진에서 바깥쪽으로는 조금만 따라와요
      pos.set(Math.min(last + 0.1, Math.max(-0.1, current.get() - e.translationX / width)));
    },
    onDeactivate: (e) => {
      if (savedScale.get() > 1) {
        savedX.set(x.get());
        savedY.set(y.get());
        return;
      }
      const dx = e.translationX;
      const step = dx < -width * FLIP_RATIO || e.velocityX < -FLIP_SPEED ? 1 : dx > width * FLIP_RATIO || e.velocityX > FLIP_SPEED ? -1 : 0;
      const target = Math.min(last, Math.max(0, current.get() + step));
      pos.set(withTiming(target, { duration: 250 }));
      if (target !== current.get()) {
        current.set(target);
        scheduleOnRN(setIndex, target);
      }
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    onActivate: () => {
      settle(savedScale.get() > 1 ? 1 : DOUBLE_TAP_SCALE);
    },
  });

  const gesture = useSimultaneousGestures(pinch, pan, doubleTap);

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -pos.get() * width }] }));
  const zoomStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }],
  }));

  return (
    <>
      <GestureDetector gesture={gesture}>
        <View style={styles.stage}>
          <Animated.View style={[styles.row, { width: width * photos.length }, rowStyle]}>
            {photos.map((p, i) => (
              <Animated.View key={`${p}-${i}`} style={[{ width, height }, i === index && zoomStyle]}>
                <Image
                  source={{ uri: photoUrl(p) }}
                  style={StyleSheet.absoluteFill}
                  contentFit="contain"
                  accessibilityLabel={`사진 ${i + 1} 크게 보기`}
                />
              </Animated.View>
            ))}
          </Animated.View>
        </View>
      </GestureDetector>
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <Pressable style={styles.close} onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="사진 닫기">
          <CloseIcon color="#FFFFFF" size={24} />
        </Pressable>
        {photos.length > 1 && (
          <Text style={styles.count}>
            {index + 1}/{photos.length}
          </Text>
        )}
        <View style={styles.close} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#000000',
  },
  stage: {
    flex: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
  },
  close: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
