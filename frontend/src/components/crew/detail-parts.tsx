/**
 * 크루 상세 화면들(app/crew/*)이 같이 쓰는 부품
 *
 * - DetailState: 받는 중 · 못 받음 · 찾는 것이 없음(예: 그새 지워진 공지)을 한 곳에서 보여 줘요
 * - InfoRow: "모이는 곳   잠실한강공원"처럼 왼쪽 이름 + 오른쪽 값 한 줄
 */
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/theme';

export function DetailState({ loading, error, missing }: { loading: boolean; error: string; missing: string }) {
  if (loading) return <ActivityIndicator style={styles.loading} color={Palette.muted} />;
  return <Text style={styles.message}>{error || missing}</Text>;
}

export function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    marginTop: 80,
  },
  message: {
    marginTop: 80,
    paddingHorizontal: 32,
    textAlign: 'center',
    fontSize: 15,
    lineHeight: 22,
    color: Palette.muted,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
    paddingVertical: 13,
  },
  label: {
    width: 76,
    fontSize: 14,
    color: Palette.muted,
  },
  value: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 21,
    color: Palette.ink,
  },
});
