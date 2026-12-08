/**
 * 회원 탈퇴 (Figma: 회원 탈퇴 확인, 회원 탈퇴 확인 - 기타 입력)
 * 들어오는 곳: 설정 → 계정 관리 → 회원 탈퇴
 *
 * "안내 내용을 모두 확인했어요"에 체크해야 빨간 "탈퇴하기" 버튼을 누를 수 있어요.
 * 탈퇴 이유는 선택이고, "기타"를 고르면 직접 쓰는 칸(최대 100자)이 나와요.
 *
 * 서버 연결
 * - 러닝 기록 개수: 내 기록 목록(GET /api/runs)의 전체 개수
 * - 탈퇴하기: DELETE /api/members/me (고른 이유도 같이) → 폰에 저장한 로그인 토큰을 지우고 완료 화면으로
 * - 안내 문구는 서버가 실제로 하는 일에 맞췄어요 (backend MemberService.withdraw:
 *   계정을 "탈퇴" 상태로 바꾸고 이메일 · 닉네임 · 프로필을 지워요. 러닝 기록 · 저장한 코스도 지워요. 글 · 댓글은 남고 "탈퇴한 회원"으로 보여요)
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckIcon } from '@/components/common/icons';
import { ScreenHeader } from '@/components/common/screen-header';
import { Palette } from '@/constants/theme';
import { api, errorMessage } from '@/lib/api';
import { clearStoredToken } from '@/lib/token-store';

/** 탈퇴 안내. runCount: 내 러닝 기록 수 (아직 못 받았으면 null) */
const notices = (runCount: number | null) => [
  `${runCount === null ? '러닝 기록' : `러닝 기록 ${runCount}개`}와 달린 경로, 저장한 코스가 지워지고 되돌릴 수 없어요`,
  '이메일 · 닉네임 · 프로필이 지워지고, 이 계정으로 다시 로그인할 수 없어요',
  '친구 목록과 가입한 크루에서 빠지고, 잡아 둔 같이 달리기 약속은 취소돼요',
  '내가 크루장인 크루는 가장 먼저 가입한 멤버에게 넘어가고, 혼자였다면 크루가 없어져요',
  '작성한 글과 댓글은 남고, 작성자는 "탈퇴한 회원"으로 보여요',
  '같은 이메일로 바로 다시 가입할 수 있지만, 예전 기록은 이어지지 않아요',
];

const REASONS = ['자주 안 써요', '기록이 정확하지 않아요', '다른 앱을 써요', '기타'];
const MAX_ETC = 100; // 기타 이유 최대 글자 수

export default function WithdrawScreen() {
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<string | null>(null); // 고른 이유 (안 골라도 됨)
  const [etc, setEtc] = useState(''); // 기타를 골랐을 때 직접 쓴 내용
  const [agreed, setAgreed] = useState(false); // 안내 확인 체크
  const [runCount, setRunCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false); // 서버에 보내는 중
  const [error, setError] = useState('');

  // 내 러닝 기록 수: 목록을 1개만 달라고 하고 전체 개수(totalElements)만 써요
  useEffect(() => {
    api<{ totalElements: number }>('GET', '/api/runs?size=1')
      .then((page) => setRunCount(page.totalElements))
      .catch(() => {}); // 못 받으면 개수 없이 안내해요
  }, []);

  const handleWithdraw = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      // 이유: 고른 칩 (기타면 직접 쓴 내용). 안 골랐으면 보내지 않아요
      const why = reason === '기타' ? etc.trim() || '기타' : reason;
      await api('DELETE', '/api/members/me', why ? { reason: why } : {});
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
      return;
    }
    // 앱을 껐다 켜도 탈퇴한 계정으로 자동 로그인되지 않게 폰에 저장한 토큰을 지워요
    // (지금 쓰는 토큰은 완료 화면의 "확인"(signOut)에서 지워요)
    await clearStoredToken();
    // router.replace: 지금 화면을 완료 화면으로 "바꿔치기"해서, 완료 화면에서 뒤로가기로 여기 못 돌아오게 해요.
    router.replace('/settings/withdraw-done');
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title="회원 탈퇴" />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.intro}>
          <Text style={styles.title}>정말 탈퇴하시겠어요?</Text>
        </View>

        <View style={styles.noticeCard}>
          {notices(runCount).map((notice) => (
            <View key={notice} style={styles.noticeRow}>
              <View style={styles.dot} />
              <Text style={styles.noticeText}>{notice}</Text>
            </View>
          ))}
        </View>

        <View style={styles.reasonBox}>
          <Text style={styles.reasonTitle}>탈퇴하는 이유를 알려주세요 (선택)</Text>
          {/* flexWrap: 칩이 한 줄에 안 들어가면 다음 줄로 넘겨요 */}
          <View style={styles.chips}>
            {REASONS.map((item) => {
              const selected = reason === item;
              return (
                <Pressable
                  key={item}
                  style={[styles.chip, selected && styles.chipSelected]}
                  // 이미 고른 칩을 다시 누르면 선택이 풀려요
                  onPress={() => setReason(selected ? null : item)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}>
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{item}</Text>
                </Pressable>
              );
            })}
          </View>

          {reason === '기타' && (
            <View style={styles.etcBox}>
              <TextInput
                style={styles.etcInput}
                value={etc}
                onChangeText={setEtc}
                maxLength={MAX_ETC}
                placeholder="탈퇴하는 이유를 적어 주세요"
                placeholderTextColor={Palette.hint}
                multiline
              />
              <Text style={styles.counter}>
                {etc.length}/{MAX_ETC}
              </Text>
            </View>
          )}
        </View>

        <Pressable
          style={styles.agreeRow}
          onPress={() => setAgreed((value) => !value)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: agreed }}>
          <View style={[styles.checkbox, agreed && styles.checkboxChecked]}>
            {agreed && <CheckIcon color={Palette.accent} size={16} />}
          </View>
          <Text style={styles.agreeText}>안내 내용을 모두 확인했어요</Text>
        </Pressable>
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 12 }]}>
        {error !== '' && <Text style={styles.error}>{error}</Text>}
        <Pressable
          style={[styles.withdrawButton, !agreed && styles.disabled]}
          onPress={handleWithdraw}
          disabled={!agreed}
          accessibilityRole="button"
          accessibilityLabel="탈퇴하기"
          accessibilityState={{ disabled: !agreed, busy }}>
          {busy ? <ActivityIndicator color={Palette.surface} /> : <Text style={styles.withdrawLabel}>탈퇴하기</Text>}
        </Pressable>
        <Pressable style={styles.cancel} onPress={() => router.back()} accessibilityRole="button">
          <Text style={styles.cancelLabel}>취소</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    gap: 20,
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  intro: {
    gap: 6,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: Palette.ink,
  },
  noticeCard: {
    gap: 10,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Palette.alert,
  },
  noticeText: {
    flex: 1,
    fontSize: 13,
    color: '#3A3F4A',
  },
  reasonBox: {
    gap: 10,
  },
  reasonTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  chipSelected: {
    borderColor: Palette.ink,
    backgroundColor: Palette.ink,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#3A3F4A',
  },
  chipTextSelected: {
    fontWeight: '700',
    color: Palette.background,
  },
  etcBox: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  etcInput: {
    minHeight: 60,
    fontSize: 14,
    color: Palette.ink,
    textAlignVertical: 'top',
  },
  counter: {
    alignSelf: 'flex-end',
    fontSize: 12,
    color: Palette.hint,
  },
  agreeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#C9CBD1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    borderWidth: 0,
    backgroundColor: Palette.ink,
  },
  agreeText: {
    fontSize: 14,
    fontWeight: '500',
    color: Palette.ink,
  },
  bottom: {
    gap: 4,
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  error: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    color: Palette.alert,
  },
  withdrawButton: {
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.alert,
  },
  disabled: {
    opacity: 0.35,
  },
  withdrawLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cancel: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: Palette.muted,
  },
});
