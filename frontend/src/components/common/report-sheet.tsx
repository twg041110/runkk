/**
 * 신고 이유 고르기 시트 (댓글 · 코스 후기 신고가 같이 써요)
 *
 * 쓰는 법:
 *   const report = useReport(setToast);          // 결과 안내를 띄울 함수를 넘겨요
 *   <Pressable onPress={() => report.open('COMMENT', 댓글번호)} />
 *   {report.sheet}                                // 화면 맨 아래쪽에 한 번 넣어 둬요
 *
 * 이유 하나를 누르면 바로 신고해요.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { BottomSheet } from '@/components/common/bottom-sheet';
import { Palette } from '@/constants/theme';
import { errorMessage } from '@/lib/api';
import { CONTENT_REPORT_REASONS, sendReport, type ReportTarget } from '@/lib/report';

export function useReport(onResult: (message: string) => void) {
  // 지금 신고하려는 것. null이면 시트가 닫혀 있어요
  const [target, setTarget] = useState<{ type: ReportTarget; id: number } | null>(null);

  const send = async (reason: string) => {
    if (!target) return;
    setTarget(null);
    try {
      await sendReport(target.type, target.id, reason);
      onResult('신고했어요. 확인 후 조치할게요.');
    } catch (e) {
      onResult(errorMessage(e)); // 이미 신고했으면 서버가 알려 줘요
    }
  };

  const sheet = (
    <BottomSheet visible={target !== null} onClose={() => setTarget(null)}>
      <Text style={styles.title}>신고 이유를 골라 주세요</Text>
      {CONTENT_REPORT_REASONS.map((r) => (
        <Pressable key={r} style={styles.row} onPress={() => send(r)} accessibilityRole="button">
          <Text style={styles.label}>{r}</Text>
        </Pressable>
      ))}
    </BottomSheet>
  );

  return { open: (type: ReportTarget, id: number) => setTarget({ type, id }), sheet };
}

const styles = StyleSheet.create({
  title: {
    marginBottom: 4,
    fontSize: 18,
    fontWeight: '700',
    color: Palette.ink,
  },
  row: {
    paddingVertical: 16,
  },
  label: {
    fontSize: 16,
    color: Palette.ink,
  },
});
