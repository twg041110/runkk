/**
 * 사진 크게 보기
 *
 * 글 사진을 누르면 화면 가득 검은 바탕에 사진 전체가 보여요 (잘리지 않게 맞춰서).
 * - 옆으로 밀면 다음 사진, 위에 "2/5"와 닫기(X)
 * - 아이폰은 두 손가락으로 벌려 확대할 수 있어요 (안드로이드는 이 방식의 확대가 없어서 맞춰 보기만 돼요)
 *
 * 쓰는 법: <PhotoViewer photos={주소들} startAt={처음 보여 줄 번호 또는 null} onClose={닫기} />
 *   startAt이 null이면 안 보여요
 */
import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloseIcon } from '@/components/common/icons';

export function PhotoViewer({ photos, startAt, onClose }: { photos: string[]; startAt: number | null; onClose: () => void }) {
  return (
    // 안드로이드 뒤로 버튼으로도 닫혀요 (onRequestClose)
    <Modal visible={startAt !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      {startAt !== null && <Pages photos={photos} startAt={startAt} onClose={onClose} />}
    </Modal>
  );
}

function Pages({ photos, startAt, onClose }: { photos: string[]; startAt: number; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = useState(startAt);

  return (
    <View style={styles.screen}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentOffset={{ x: startAt * width, y: 0 }} // 누른 사진부터 보여 줘요
        onScroll={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        scrollEventThrottle={32}>
        {photos.map((p, i) => (
          // 사진마다 따로 확대할 수 있게 한 장씩 스크롤 상자에 넣어요 (확대는 아이폰만)
          <ScrollView
            key={`${p}-${i}`}
            style={{ width, height }}
            contentContainerStyle={{ width, height }}
            maximumZoomScale={3}
            minimumZoomScale={1}
            centerContent
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}>
            <Image source={{ uri: p }} style={{ width, height }} contentFit="contain" accessibilityLabel={`사진 ${i + 1}`} />
          </ScrollView>
        ))}
      </ScrollView>

      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <Text style={styles.count}>{photos.length > 1 ? `${Math.min(index, photos.length - 1) + 1}/${photos.length}` : ''}</Text>
        <Pressable style={styles.close} onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="닫기">
          <CloseIcon color="#FFFFFF" size={24} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#000000',
  },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  count: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  close: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
