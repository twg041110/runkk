/**
 * 서버에서 받는 중 · 못 받았을 때 화면 가운데에 보여 주는 것 (코스 목록 · 상세 · 목표 시간, 차단한 친구 등)
 * - error가 없으면 빙글빙글 (받는 중)
 * - error가 있으면 안내 + "다시 시도" 버튼
 */
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/theme';

export function LoadState({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <View style={styles.box}>
      {error ? (
        <>
          <Text style={styles.text}>{error}</Text>
          <Pressable style={styles.button} onPress={onRetry} accessibilityRole="button">
            <Text style={styles.buttonLabel}>다시 시도</Text>
          </Pressable>
        </>
      ) : (
        <ActivityIndicator color={Palette.ink} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  text: {
    fontSize: 14,
    textAlign: 'center',
    color: Palette.muted,
  },
  button: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  buttonLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
});
