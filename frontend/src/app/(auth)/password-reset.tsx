/**
 * 비밀번호 찾기 (Figma: 로그인 - 비밀번호 찾기, 비밀번호 재설정, 비밀번호 변경 완료)
 *
 * 한 화면 안에서 단계(step)만 바꿔 가며 보여 줘요. 뒤로가기(< 또는 안드로이드 뒤로)는 이전 단계로 가요.
 *   email: 가입한 이메일 → 재설정 코드 보내기 (가입되지 않은 이메일이면 안내 + 회원가입하기)
 *   reset: 인증 코드(5분, 5번까지) + 새 비밀번호 + 새 비밀번호 확인 → 비밀번호 변경
 *   done : "비밀번호를 바꿨어요" → 로그인하러 가기
 *          (로그인한 채로 설정 → 비밀번호 변경에서 왔으면 "확인" → 계정 관리로 돌아가며 "비밀번호를 바꿨어요" 안내)
 *
 * 서버 연결: 가입된 이메일인지 확인(GET /api/auth/check-email), 인증 코드 확인(POST /api/auth/verify-code),
 *   새 비밀번호로 바꾸기(POST /api/auth/password-reset)
 * 이메일 인증: 아직 메일을 보내지 않아요. 팀이 정한 인증 코드 하나만 서버가 통과시켜요 (hooks/use-email-code.ts).
 */
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CodeField, EyeButton, Field, formStyles, PasswordRules } from '@/components/auth/form';
import { CheckIcon, ChevronLeftIcon } from '@/components/common/icons';
import { Palette } from '@/constants/theme';
import { useEmailCode } from '@/hooks/use-email-code';
import { useSettings } from '@/hooks/use-settings';
import { api, errorMessage, hasToken, type AvailableResponse } from '@/lib/api';
import { EMAIL_PATTERN, passwordRules } from '@/utils/auth-rules';

export default function PasswordResetScreen() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<'email' | 'reset' | 'done'>('email');
  const { update } = useSettings();

  // email 단계
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [notMember, setNotMember] = useState(false); // 가입되지 않은 이메일 (안내 옆에 "회원가입하기")
  const [sending, setSending] = useState(false);
  const code = useEmailCode(email);

  // reset 단계
  const [password, setPassword] = useState('');
  const [passwordCheck, setPasswordCheck] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordCheck, setShowPasswordCheck] = useState(false);
  const rules = passwordRules(password);
  const passwordOk = rules.length && rules.letter && rules.digit;
  const mismatch = passwordCheck !== '' && passwordCheck !== password;
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const goBack = useCallback(() => {
    if (step === 'reset') setStep('email');
    else router.back(); // 이메일 단계 · 완료 화면에서는 로그인 화면으로
  }, [step]);

  // 안드로이드 뒤로가기도 < 버튼과 똑같이
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        goBack();
        return true;
      });
      return () => sub.remove();
    }, [goBack]),
  );

  // 재설정 코드 보내기 · 코드 다시 받기: 가입된 이메일인지 서버에 물어본 뒤 코드 칸을 열어요
  const sendCode = async () => {
    if (sending) return;
    const trimmed = email.trim();
    if (!trimmed) return setEmailError('이메일을 입력해 주세요.');
    if (!EMAIL_PATTERN.test(trimmed)) return setEmailError('이메일 형식을 확인해 주세요.');
    setSending(true);
    try {
      // check-email은 "새로 가입할 수 있는 이메일인지"를 알려 줘요. 가입할 수 있으면 = 아직 가입 안 한 이메일
      const res = await api<AvailableResponse>('GET', `/api/auth/check-email?email=${encodeURIComponent(trimmed)}`);
      if (res.available) {
        setNotMember(true);
        setEmailError('가입되지 않은 이메일이에요.');
        return;
      }
    } catch (e) {
      setEmailError(errorMessage(e));
      return;
    } finally {
      setSending(false);
    }
    code.start();
    setStep('reset');
  };

  const canChange = code.verified && passwordOk && passwordCheck === password;

  const changePassword = async () => {
    if (!canChange || submitting) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      await api('POST', '/api/auth/password-reset', { email: email.trim(), code: code.code, newPassword: password });
      setStep('done');
    } catch (e) {
      setSubmitError(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  // ── 비밀번호 변경 완료
  if (step === 'done') {
    return (
      <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + 16 }]}>
        <StatusBar style="dark" />
        <View style={styles.doneBox}>
          <View style={styles.doneCircle}>
            <CheckIcon color={Palette.background} size={44} />
          </View>
          <Text style={styles.title}>비밀번호를 바꿨어요</Text>
        </View>
        {hasToken() ? (
          // 로그인한 채로 왔으면: 계정 관리로 돌아가요 (비밀번호 변경 화면도 같이 닫혀요)
          <Pressable
            style={styles.button}
            onPress={() => {
              update({ notice: '비밀번호를 바꿨어요' });
              router.dismissTo('/settings/account');
            }}
            accessibilityRole="button">
            <Text style={styles.buttonLabel}>확인</Text>
          </Pressable>
        ) : (
          <Pressable style={styles.button} onPress={() => router.back()} accessibilityRole="button">
            <Text style={styles.buttonLabel}>로그인하러 가기</Text>
          </Pressable>
        )}
      </View>
    );
  }

  const canNext = step === 'email' ? email.trim() !== '' : canChange;
  const busy = sending || submitting;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
      <StatusBar style="dark" />

      <Pressable style={styles.back} onPress={goBack} hitSlop={8} accessibilityRole="button" accessibilityLabel="뒤로가기">
        <ChevronLeftIcon color={Palette.ink} size={22} />
      </Pressable>

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{step === 'email' ? '비밀번호 찾기' : '새 비밀번호 설정'}</Text>

        {step === 'email' && (
          <Field
            label="이메일"
            error={emailError}
            errorLink={notMember ? { label: '회원가입하기', onPress: () => router.replace('/signup') } : undefined}>
            <TextInput
              style={formStyles.input}
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                setEmailError('');
                setNotMember(false);
              }}
              placeholder="runkk@email.com"
              placeholderTextColor={Palette.hint}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="done"
              onSubmitEditing={sendCode}
            />
          </Field>
        )}

        {step === 'reset' && (
          <>
            <CodeField code={code} onResend={sendCode} />

            <View style={styles.field}>
              <Field label="새 비밀번호">
                <TextInput
                  style={formStyles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="새 비밀번호"
                  placeholderTextColor={Palette.hint}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoComplete="new-password"
                  textContentType="newPassword"
                />
                <EyeButton shown={showPassword} onPress={() => setShowPassword((v) => !v)} />
              </Field>
              <PasswordRules password={password} />
            </View>

            <Field label="새 비밀번호 확인" error={mismatch ? '비밀번호가 일치하지 않아요.' : ''}>
              <TextInput
                style={formStyles.input}
                value={passwordCheck}
                onChangeText={setPasswordCheck}
                placeholder="한 번 더 입력해 주세요"
                placeholderTextColor={Palette.hint}
                secureTextEntry={!showPasswordCheck}
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
              />
              <EyeButton shown={showPasswordCheck} onPress={() => setShowPasswordCheck((v) => !v)} />
            </Field>
          </>
        )}
      </ScrollView>

      <View style={styles.bottom}>
        {submitError !== '' && <Text style={styles.error}>{submitError}</Text>}
        <Pressable
          style={[styles.button, !canNext && styles.buttonOff]}
          onPress={step === 'email' ? sendCode : changePassword}
          disabled={!canNext}
          accessibilityRole="button"
          accessibilityLabel={step === 'email' ? '재설정 코드 보내기' : '비밀번호 변경'}
          accessibilityState={{ disabled: !canNext, busy }}>
          {busy ? (
            <ActivityIndicator color={Palette.background} />
          ) : (
            <Text style={[styles.buttonLabel, !canNext && styles.buttonLabelOff]}>
              {step === 'email' ? '재설정 코드 보내기' : '비밀번호 변경'}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

// 회원가입 화면과 같은 크기 · 색이에요
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 24,
    backgroundColor: Palette.background,
  },
  back: {
    width: 40,
    height: 40,
    marginLeft: -8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    gap: 16,
    paddingTop: 28,
    paddingBottom: 16,
  },
  title: {
    marginBottom: 8,
    fontSize: 28,
    fontWeight: '900',
    color: Palette.ink,
  },
  field: {
    gap: 8,
  },
  error: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    color: Palette.alert,
  },
  bottom: {
    gap: 16,
  },
  button: {
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.ink,
  },
  buttonOff: {
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  buttonLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: Palette.background,
  },
  buttonLabelOff: {
    color: Palette.muted,
  },
  doneBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  doneCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    backgroundColor: Palette.ink,
  },
});
