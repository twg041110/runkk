/**
 * 회원가입 (Figma: 로그인 - 회원가입 1 ~ 4, 가입 완료)
 *
 * 한 화면 안에서 단계(step)만 바꿔 가며 보여 줘요. 뒤로가기(< 또는 안드로이드 뒤로)는 이전 단계로 가요.
 *   1 이메일: 이메일 → 인증 요청 → 6자리 인증 코드 → 약관 동의
 *   2 비밀번호: 8자 이상 · 영문 포함 · 숫자 포함 + 비밀번호 확인
 *   3 프로필: 닉네임(필수), 키 · 몸무게(선택)
 *   4 주간 목표: 일주일에 달릴 거리 (- / + 버튼, 자주 고르는 목표)
 *   가입 완료: "가입을 환영해요!" → 시작하기 → 홈
 *
 * 아직 서버와 연결하지 않았어요. 서버 연결할 곳은 TODO(API)로 표시했어요.
 * TODO(API): 이메일 인증 코드를 보내고 확인하는 API가 서버에 아직 없어요. 지금은 6자리 숫자면 무엇이든 인증 완료로 쳐요.
 */
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckIcon, ChevronLeftIcon, EyeIcon } from '@/components/common/icons';
import { Palette } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { EMAIL_PATTERN, passwordRules } from '@/utils/auth-rules';

const CODE_SECONDS = 5 * 60; // 인증 코드 유효 시간 5분
const GOAL_CHIPS = [5, 10, 15, 20, 30]; // 자주 고르는 주간 목표 (km)

// 약관 4개. view가 있으면 "보기"로 약관 화면을 열 수 있어요 (서버에 보낼 이름: SERVICE, PRIVACY, LOCATION, AGE14)
const TERMS = [
  { key: 'service', label: '(필수) 서비스 이용약관에 동의해요', view: true },
  { key: 'privacy', label: '(필수) 개인정보 처리방침에 동의해요', view: true },
  { key: 'location', label: '(필수) 위치기반 서비스 이용약관에 동의해요', view: true },
  { key: 'age14', label: '(필수) 만 14세 이상이에요', view: false },
] as const;
type TermKey = (typeof TERMS)[number]['key'];

export default function SignupScreen() {
  const insets = useSafeAreaInsets();
  const { signIn } = useAuth();
  const [step, setStep] = useState(1); // 1 ~ 4, 5 = 가입 완료

  // 1 이메일
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [codeSent, setCodeSent] = useState(false); // 인증 요청을 눌렀는지
  const [code, setCode] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [verified, setVerified] = useState(false);
  const [agreed, setAgreed] = useState<Record<TermKey, boolean>>({ service: false, privacy: false, location: false, age14: false });
  const allAgreed = TERMS.every((t) => agreed[t.key]);

  // 2 비밀번호
  const [password, setPassword] = useState('');
  const [passwordCheck, setPasswordCheck] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordCheck, setShowPasswordCheck] = useState(false);
  const rules = passwordRules(password);
  const passwordOk = rules.length && rules.letter && rules.digit;
  const mismatch = passwordCheck !== '' && passwordCheck !== password;

  // 3 프로필
  const [nickname, setNickname] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const nick = nickname.trim();
  const nicknameOk = nick.length >= 2 && nick.length <= 12;

  // 4 주간 목표
  const [goalKm, setGoalKm] = useState(15);

  // 인증 코드 남은 시간: 1초마다 1씩 줄여요 (인증이 끝나거나 0이 되면 멈춰요)
  useEffect(() => {
    if (!codeSent || verified || secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [codeSent, verified, secondsLeft]);

  const goBack = useCallback(() => {
    if (step === 5) return; // 가입이 끝난 뒤에는 앞 단계로 돌아가지 않아요
    if (step > 1) setStep(step - 1);
    else router.back(); // 1단계에서는 로그인 화면으로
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

  const requestCode = () => {
    const trimmed = email.trim();
    if (!trimmed) return setEmailError('이메일을 입력해 주세요.');
    if (!EMAIL_PATTERN.test(trimmed)) return setEmailError('이메일 형식을 확인해 주세요.');
    // TODO(API): GET /api/auth/check-email 로 이미 가입된 이메일인지 확인하고,
    //   가입돼 있으면 setEmailError('이미 가입된 이메일이에요.') (Figma: 옆에 "로그인하기" 링크)
    // TODO(API): 인증 코드 메일 보내기 (서버에 아직 없음)
    setCodeSent(true);
    setCode('');
    setSecondsLeft(CODE_SECONDS);
  };

  const changeCode = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 6); // 숫자만, 6자리까지
    setCode(digits);
    // TODO(API): 서버에 코드가 맞는지 물어보고, 틀리면 "인증 코드가 맞지 않아요. (남은 횟수 4회)"
    if (digits.length === 6 && secondsLeft > 0) setVerified(true);
  };

  const toggleAll = () => {
    const next = !allAgreed;
    setAgreed({ service: next, privacy: next, location: next, age14: next });
  };

  // 단계마다 "다음"을 누를 수 있는 조건
  const canNext = [verified && allAgreed, passwordOk && passwordCheck === password, nicknameOk, goalKm > 0][step - 1];

  const next = () => {
    if (!canNext) return;
    // TODO(API): 4단계에서 POST /api/auth/signup (email, password, nickname, agreedTerms, heightCm, weightKg)
    //   → 받은 토큰으로 로그인 → PATCH /api/members/me { weeklyGoalKm }
    setStep(step + 1);
  };

  // ── 가입 완료
  if (step === 5) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + 16 }]}>
        <StatusBar style="dark" />
        <View style={styles.doneBox}>
          <View style={styles.doneCircle}>
            <CheckIcon color={Palette.background} size={44} />
          </View>
          <Text style={styles.doneTitle}>가입을 환영해요!</Text>
          <Text style={styles.subtitle}>{nick}님, 첫 러닝을 시작해 볼까요?</Text>
        </View>
        {/* signIn: 로그인된 상태로 바꾸면 홈(탭 화면)이 열려요 */}
        <Pressable style={[styles.button, styles.buttonAccent]} onPress={signIn} accessibilityRole="button">
          <Text style={[styles.buttonLabel, styles.buttonLabelInk]}>시작하기</Text>
        </Pressable>
      </View>
    );
  }

  const titles = [
    ['이메일로 가입하기', '로그인할 때 쓸 이메일을 인증해 주세요.'],
    ['비밀번호를 정해 주세요', '영문과 숫자를 섞어 8자 이상으로 만들어 주세요.'],
    ['어떻게 불러드릴까요?', '러닝 기록과 커뮤니티에서 쓰는 이름이에요.'],
    ['일주일에 얼마나 달릴까요?', '이번 주 목표로 쓰여요. 나중에 언제든 바꿀 수 있어요.'],
  ][step - 1];

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
      <StatusBar style="dark" />

      {/* 위쪽: 뒤로가기 · 단계 숫자 · 진행 막대 */}
      <View style={styles.topRow}>
        <Pressable style={styles.back} onPress={goBack} hitSlop={8} accessibilityRole="button" accessibilityLabel="뒤로가기">
          <ChevronLeftIcon color={Palette.ink} size={22} />
        </Pressable>
        <Text style={styles.stepText}>{step} / 4</Text>
      </View>
      <View style={styles.progress}>
        {[1, 2, 3, 4].map((n) => (
          <View key={n} style={[styles.progressBar, n <= step && styles.progressBarOn]} />
        ))}
      </View>

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
        <View style={styles.titleBox}>
          <Text style={styles.title}>{titles[0]}</Text>
          <Text style={styles.subtitle}>{titles[1]}</Text>
        </View>

        {step === 1 && (
          <>
            <Field label="이메일" error={emailError}>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  setEmailError('');
                  setCodeSent(false); // 이메일을 바꾸면 인증을 처음부터 다시 받아요
                  setCode('');
                }}
                editable={!verified}
                placeholder="runkk@email.com"
                placeholderTextColor={Palette.hint}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
              />
              {!verified && (
                <Pressable style={styles.smallButton} onPress={requestCode} accessibilityRole="button">
                  <Text style={styles.smallButtonLabel}>{codeSent ? '재전송' : '인증 요청'}</Text>
                </Pressable>
              )}
            </Field>

            <Field
              label="인증 코드"
              dim={!codeSent}
              focused={codeSent && !verified}
              error={codeSent && !verified && secondsLeft === 0 ? '인증 시간이 지났어요. 재전송을 눌러 주세요.' : ''}>
              <TextInput
                style={styles.input}
                value={code}
                onChangeText={changeCode}
                editable={codeSent && !verified && secondsLeft > 0}
                placeholder="6자리 숫자"
                placeholderTextColor={Palette.hint}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                autoComplete="one-time-code"
                maxLength={6}
              />
              {verified ? (
                <View style={styles.verified}>
                  <CheckIcon color={Palette.ink} size={16} />
                  <Text style={styles.sideStrong}>인증 완료</Text>
                </View>
              ) : (
                codeSent && <Text style={styles.sideStrong}>{formatTimer(secondsLeft)}</Text>
              )}
            </Field>
          </>
        )}

        {step === 2 && (
          <>
            <View style={styles.field}>
              <Text style={styles.label}>비밀번호</Text>
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="비밀번호"
                  placeholderTextColor={Palette.hint}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoComplete="new-password"
                  textContentType="newPassword"
                />
                <EyeButton shown={showPassword} onPress={() => setShowPassword((v) => !v)} />
              </View>
              {/* 규칙을 채우면 체크가 진해져요 */}
              <View style={styles.rules}>
                <Rule ok={rules.length} text="8자 이상" />
                <Rule ok={rules.letter} text="영문 포함" />
                <Rule ok={rules.digit} text="숫자 포함" />
              </View>
            </View>

            <Field label="비밀번호 확인" error={mismatch ? '비밀번호가 일치하지 않아요.' : ''}>
              <TextInput
                style={styles.input}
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

        {step === 3 && (
          <>
            {/* TODO(API): GET /api/auth/check-nickname 으로 확인해서 이미 있으면
                "사용 중"(빨강) + "이미 사용 중인 닉네임이에요. 다른 이름을 써 주세요." */}
            <Field label="닉네임" error={nick !== '' && !nicknameOk ? '닉네임은 2~12자로 정해 주세요.' : ''}>
              <TextInput
                style={styles.input}
                value={nickname}
                onChangeText={setNickname}
                placeholder="2~12자"
                placeholderTextColor={Palette.hint}
                maxLength={12}
              />
              {nicknameOk && <Text style={styles.sideStrong}>사용 가능</Text>}
            </Field>
            <Field label="키 (선택)">
              <TextInput
                style={styles.input}
                value={height}
                onChangeText={(t) => setHeight(t.replace(/\D/g, '').slice(0, 3))}
                placeholder="170"
                placeholderTextColor={Palette.hint}
                keyboardType="number-pad"
              />
              <Text style={styles.unit}>cm</Text>
            </Field>
            <View style={styles.field}>
              <Text style={styles.label}>몸무게 (선택)</Text>
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.input}
                  value={weight}
                  onChangeText={(t) => setWeight(t.replace(/\D/g, '').slice(0, 3))}
                  placeholder="60"
                  placeholderTextColor={Palette.hint}
                  keyboardType="number-pad"
                />
                <Text style={styles.unit}>kg</Text>
              </View>
              <Text style={styles.caption}>칼로리 계산에만 쓰이고, 다른 사람에게 보이지 않아요.</Text>
            </View>
          </>
        )}

        {step === 4 && (
          <>
            <View style={styles.goalCard}>
              <View style={styles.goalRow}>
                <RoundButton label="−" a11y="1km 줄이기" disabled={goalKm <= 1} onPress={() => setGoalKm(goalKm - 1)} />
                <Text style={styles.goalValue}>
                  {goalKm}
                  <Text style={styles.goalUnit}> km</Text>
                </Text>
                <RoundButton label="+" a11y="1km 늘리기" disabled={goalKm >= 100} onPress={() => setGoalKm(goalKm + 1)} />
              </View>
              <Text style={styles.goalHint}>하루 평균 약 {(goalKm / 7).toFixed(1)}km예요</Text>
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>자주 고르는 목표</Text>
              <View style={styles.chips}>
                {GOAL_CHIPS.map((km) => (
                  <Pressable
                    key={km}
                    style={[styles.chip, km === goalKm && styles.chipOn]}
                    onPress={() => setGoalKm(km)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: km === goalKm }}>
                    <Text style={[styles.chipText, km === goalKm && styles.chipTextOn]}>{km}km</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {/* 아래쪽: (1단계만) 약관 동의 + 다음 버튼 */}
      <View style={styles.bottom}>
        {step === 1 && (
          <View style={styles.terms}>
            <CheckRow checked={allAgreed} onPress={toggleAll} label="약관에 모두 동의해요" strong />
            <View style={styles.divider} />
            {TERMS.map((t) => (
              <CheckRow
                key={t.key}
                checked={agreed[t.key]}
                onPress={() => setAgreed({ ...agreed, [t.key]: !agreed[t.key] })}
                label={t.label}
                onView={t.view ? () => router.push({ pathname: '/terms/[type]', params: { type: t.key } }) : undefined}
              />
            ))}
          </View>
        )}
        <Pressable
          style={[styles.button, !canNext && styles.buttonOff]}
          onPress={next}
          disabled={!canNext}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canNext }}>
          <Text style={[styles.buttonLabel, !canNext && styles.buttonLabelOff]}>{step === 4 ? '가입 완료' : '다음'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** 4:58 처럼 분:초 */
function formatTimer(sec: number) {
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

/** 이름표 + 입력 칸 + (있으면) 빨간 안내. dim: 아직 못 쓰는 칸(흐리게), focused: 지금 쓸 칸(진한 테두리) */
function Field({ label, error = '', dim, focused, children }: { label: string; error?: string; dim?: boolean; focused?: boolean; children: ReactNode }) {
  return (
    <View style={[styles.field, dim && styles.dim]}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputBox, focused && styles.inputBoxFocused, error !== '' && styles.inputBoxError]}>{children}</View>
      {error !== '' && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

function EyeButton({ shown, onPress }: { shown: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={12} accessibilityRole="button" accessibilityLabel={shown ? '비밀번호 숨기기' : '비밀번호 보기'}>
      <EyeIcon color={shown ? Palette.ink : Palette.hint} size={20} />
    </Pressable>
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

function RoundButton({ label, a11y, disabled, onPress }: { label: string; a11y: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      style={[styles.round, disabled && styles.dim]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y}>
      <Text style={styles.roundLabel}>{label}</Text>
    </Pressable>
  );
}

/** 약관 체크 한 줄. onView가 있으면 오른쪽에 "보기" */
function CheckRow({ checked, onPress, label, strong, onView }: { checked: boolean; onPress: () => void; label: string; strong?: boolean; onView?: () => void }) {
  return (
    <View style={styles.checkRow}>
      <Pressable
        style={styles.checkPress}
        onPress={onPress}
        accessibilityRole="checkbox"
        aria-checked={checked}
        accessibilityLabel={label}>
        <View style={[styles.checkBox, checked && styles.checkBoxOn]}>{checked && <CheckIcon color={Palette.background} size={16} />}</View>
        <Text style={[styles.checkLabel, strong && styles.checkLabelStrong]}>{label}</Text>
      </Pressable>
      {onView && (
        <Pressable onPress={onView} hitSlop={8} accessibilityRole="link">
          <Text style={styles.viewLink}>보기</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 24,
    backgroundColor: Palette.background,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 40,
  },
  back: {
    width: 40,
    height: 40,
    marginLeft: -8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.hint,
  },
  progress: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 12,
  },
  progressBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.border,
  },
  progressBarOn: {
    backgroundColor: Palette.ink,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    gap: 16,
    paddingTop: 28,
    paddingBottom: 16,
  },
  titleBox: {
    gap: 8,
    marginBottom: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.8,
    color: Palette.ink,
  },
  subtitle: {
    fontSize: 15,
    letterSpacing: -0.4,
    color: Palette.muted,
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
  inputBoxFocused: {
    borderWidth: 1.5,
    borderColor: Palette.ink,
  },
  inputBoxError: {
    borderWidth: 1.5,
    borderColor: Palette.alert,
  },
  input: {
    flex: 1,
    minWidth: 0, // 오른쪽 글자(인증 완료 등)가 잘리지 않게, 입력 칸이 먼저 줄어들어요
    height: '100%',
    fontSize: 16,
    fontWeight: '500',
    color: Palette.ink,
  },
  error: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.alert,
  },
  smallButton: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: Palette.ink,
  },
  smallButtonLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.background,
  },
  sideStrong: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  verified: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  unit: {
    fontSize: 16,
    color: Palette.hint,
  },
  caption: {
    fontSize: 13,
    color: Palette.muted,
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
  goalCard: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 24,
    paddingHorizontal: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  goalRow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  goalValue: {
    fontSize: 60,
    fontWeight: '800',
    color: Palette.ink,
  },
  goalUnit: {
    fontSize: 22,
    fontWeight: '700',
    color: Palette.muted,
  },
  goalHint: {
    fontSize: 13,
    color: Palette.muted,
  },
  round: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ECEEF1',
  },
  roundLabel: {
    fontSize: 24,
    fontWeight: '600',
    color: Palette.ink,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  chipOn: {
    borderColor: Palette.ink,
    backgroundColor: Palette.ink,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  chipTextOn: {
    color: Palette.background,
  },
  bottom: {
    gap: 16,
  },
  terms: {
    gap: 12,
  },
  divider: {
    height: 1,
    backgroundColor: Palette.border,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkPress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surface,
  },
  checkBoxOn: {
    borderColor: Palette.ink,
    backgroundColor: Palette.ink,
  },
  checkLabel: {
    flex: 1,
    fontSize: 13,
    letterSpacing: -0.3, // 긴 약관 이름도 한 줄에 들어가게
    color: Palette.muted,
  },
  checkLabelStrong: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  viewLink: {
    fontSize: 14,
    color: Palette.hint,
    textDecorationLine: 'underline',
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
  buttonAccent: {
    backgroundColor: Palette.accent,
  },
  buttonLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: Palette.background,
  },
  buttonLabelOff: {
    color: Palette.muted,
  },
  buttonLabelInk: {
    color: Palette.ink,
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
  doneTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: Palette.ink,
  },
});
