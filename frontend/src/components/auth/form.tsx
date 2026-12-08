/**
 * 회원가입 · 비밀번호 찾기에서 같이 쓰는 입력 부품
 *
 * - Field: 이름표 + 입력 칸 + (있으면) 빨간 안내와 옆 링크
 * - EyeButton: 비밀번호 보기 / 숨기기
 * - PasswordRules: 8자 이상 · 영문 포함 · 숫자 포함 체크 (채우면 진해져요)
 * - CodeField: 이메일 인증 코드 칸 (5분 타이머, 인증 완료, 틀림 · 시간 초과 안내)
 */
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { CheckIcon, EyeIcon } from '@/components/common/icons';
import { Palette } from '@/constants/theme';
import { formatTimer, type EmailCode } from '@/hooks/use-email-code';
import { passwordRules } from '@/utils/auth-rules';

/** dim: 아직 못 쓰는 칸(흐리게). errorLink: 안내 옆에 붙는 링크 (예: "이미 가입된 이메일이에요. 로그인하기") */
export function Field({
  label,
  error = '',
  errorLink,
  dim,
  children,
}: {
  label: string;
  error?: string;
  errorLink?: { label: string; onPress: () => void };
  dim?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={[styles.field, dim && styles.dim]}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputBox, error !== '' && styles.inputBoxError]}>{children}</View>
      {error !== '' && (
        <View style={styles.errorRow}>
          <Text style={styles.error}>{error}</Text>
          {errorLink && (
            <Pressable onPress={errorLink.onPress} hitSlop={8} accessibilityRole="link">
              <Text style={styles.errorLink}>{errorLink.label}</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

export function EyeButton({ shown, onPress }: { shown: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={12} accessibilityRole="button" accessibilityLabel={shown ? '비밀번호 숨기기' : '비밀번호 보기'}>
      <EyeIcon color={shown ? Palette.ink : Palette.hint} size={20} />
    </Pressable>
  );
}

export function PasswordRules({ password }: { password: string }) {
  const rules = passwordRules(password);
  return (
    <View style={styles.rules}>
      <Rule ok={rules.length} text="8자 이상" />
      <Rule ok={rules.letter} text="영문 포함" />
      <Rule ok={rules.digit} text="숫자 포함" />
    </View>
  );
}

function Rule({ ok, text }: { ok: boolean; text: string }) {
  return (
    <View style={styles.rule}>
      <CheckIcon color={ok ? Palette.ink : Palette.hint} size={16} />
      <Text style={[styles.ruleText, ok && styles.ruleTextOk]}>{text}</Text>
    </View>
  );
}

/**
 * 인증 코드 칸. 코드를 받기 전에는 흐리게, 틀리거나 시간이 지나면 빨간 안내 + "코드 다시 받기"
 * 코드를 받은 뒤(인증 전)에는 아래에 "메일이 안 보이면 스팸함을 확인해 주세요" (새 Gmail에서 보내면 스팸함으로 갈 수 있어서)
 */
export function CodeField({ code, onResend }: { code: EmailCode; onResend: () => void }) {
  return (
    <>
      <Field
        label="인증 코드"
        dim={!code.sent}
        error={code.error}
        errorLink={code.locked ? { label: '코드 다시 받기', onPress: onResend } : undefined}>
        <TextInput
          style={formStyles.input}
          value={code.code}
          onChangeText={code.change}
          editable={code.sent && !code.verified && !code.locked}
          placeholder="6자리 숫자"
          placeholderTextColor={Palette.hint}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={6}
          accessibilityLabel="인증 코드"
        />
        {code.verified ? (
          <View style={styles.verified}>
            <CheckIcon color={Palette.ink} size={16} />
            <Text style={formStyles.sideStrong}>인증 완료</Text>
          </View>
        ) : (
          code.sent && <Text style={[formStyles.sideStrong, code.locked && styles.alert]}>{formatTimer(code.secondsLeft)}</Text>
        )}
      </Field>
      {code.sent && !code.verified && code.error === '' && <Text style={styles.codeHint}>메일이 안 보이면 스팸함을 확인해 주세요.</Text>}
    </>
  );
}

/** 화면에서도 같이 쓰는 모양: 입력 글자, 칸 오른쪽 굵은 글자 */
export const formStyles = StyleSheet.create({
  input: {
    flex: 1,
    minWidth: 0, // 오른쪽 글자(인증 완료 등)가 잘리지 않게, 입력 칸이 먼저 줄어들어요
    height: '100%',
    fontSize: 16,
    fontWeight: '500',
    color: Palette.ink,
  },
  sideStrong: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
});

const styles = StyleSheet.create({
  codeHint: {
    marginTop: -4,
    fontSize: 12,
    color: Palette.hint,
  },
  field: {
    gap: 8,
  },
  dim: {
    opacity: 0.4,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.hint,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 56,
    paddingLeft: 18,
    paddingRight: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  inputBoxError: {
    borderWidth: 1.5,
    borderColor: Palette.alert,
  },
  error: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.alert,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorLink: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
    textDecorationLine: 'underline',
  },
  alert: {
    color: Palette.alert,
  },
  verified: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rules: {
    flexDirection: 'row',
    gap: 16,
  },
  rule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ruleText: {
    fontSize: 13,
    color: Palette.hint,
  },
  ruleTextOk: {
    color: Palette.muted,
  },
});
