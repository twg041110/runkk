import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/common/bottom-sheet';
import { CheckIcon, EyeIcon } from '@/components/common/icons';
import { Palette } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { api, errorMessage, setToken, type TokenResponse } from '@/lib/api';
import { clearStoredToken, saveStoredToken } from '@/lib/token-store';
import { EMAIL_PATTERN } from '@/utils/auth-rules';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  // 칸마다 따로 보여 주는 안내 문장 (빈 글자면 안 보여요)
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [busy, setBusy] = useState(false); // 서버에 보내는 중
  const [guestSheet, setGuestSheet] = useState(false); // "계정 없이 시작할까요?" 안내 시트
  // 로그인 유지 체크 (처음엔 꺼져 있어요). 체크하고 로그인하면 앱을 다시 켜도 로그인된 채로 홈이 열려요
  const [keepSignedIn, setKeepSignedIn] = useState(false);

  const handleLogin = async () => {
    if (busy) return;
    // 위 칸부터 하나씩 확인해서, 처음 걸린 칸 밑에만 안내를 보여 줘요
    // (둘 다 비어 있으면 이메일 안내만 나와요). 문장은 서버의 안내와 같아요.
    const trimmed = email.trim();
    if (!trimmed) {
      setEmailError('이메일을 입력해 주세요.');
      return;
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      setEmailError('이메일 형식을 확인해 주세요.');
      return;
    }
    if (!password) {
      setPasswordError('비밀번호를 입력해 주세요.');
      return;
    }
    setBusy(true);
    try {
      const res = await api<TokenResponse>('POST', '/api/auth/login', { email: trimmed, password });
      setToken(res.accessToken); // 이후 요청에 이 토큰이 붙어요
      // 로그인 유지: 체크했으면 토큰을 폰에 저장, 안 했으면 예전에 저장한 것까지 지워요
      if (keepSignedIn) await saveStoredToken(res.accessToken);
      else await clearStoredToken();
      signIn();
    } catch (e) {
      // 서버 안내(예: "이메일 또는 비밀번호가 맞지 않아요.")를 비밀번호 칸 밑에 보여 줘요
      setPasswordError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    // 입력칸 · 버튼이 아닌 빈 곳을 누르면 키보드를 내려요 (아이폰은 뒤로가기 버튼이 없어서 이렇게 내려요)
    // 웹은 빈 곳을 누르면 브라우저가 알아서 입력칸 선택을 풀어 주고, 여기서 또 내리면 입력칸을 누를 때도 풀려 버려서 폰에서만 해요
    <Pressable
      style={[styles.screen, { paddingTop: insets.top + 56, paddingBottom: insets.bottom + 16 }]}
      onPress={Platform.OS === 'web' ? undefined : Keyboard.dismiss}
      accessible={false}>
      <StatusBar style="dark" />

      <View style={styles.content}>
        <View style={styles.logoBox}>
          <Text style={styles.logo}>런크크</Text>
        </View>

        <View style={styles.form}>
          <View style={styles.field}>
            <Text style={styles.label}>이메일</Text>
            <View style={[styles.inputBox, emailError !== '' && styles.inputBoxError]}>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  setEmailError('');
                }}
                placeholder="runkk@email.com"
                placeholderTextColor={Palette.hint}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
              />
            </View>
            {emailError !== '' && <Text style={styles.error}>{emailError}</Text>}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>비밀번호</Text>
            <View style={[styles.inputBox, passwordError !== '' && styles.inputBoxError]}>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  setPasswordError('');
                }}
                placeholder="비밀번호"
                placeholderTextColor={Palette.hint}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="password"
                textContentType="password"
                returnKeyType="done"
                onSubmitEditing={handleLogin}
              />
              <Pressable
                onPress={() => setShowPassword((shown) => !shown)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}>
                <EyeIcon color={showPassword ? Palette.ink : Palette.hint} size={20} />
              </Pressable>
            </View>
            {passwordError !== '' && <Text style={styles.error}>{passwordError}</Text>}
          </View>

          {/* 왼쪽: 로그인 유지 체크 / 오른쪽: 비밀번호 찾기 */}
          <View style={styles.optionsRow}>
            <Pressable
              style={styles.keepRow}
              onPress={() => setKeepSignedIn(!keepSignedIn)}
              hitSlop={8}
              accessibilityRole="checkbox"
              aria-checked={keepSignedIn}
              accessibilityLabel="로그인 유지">
              <View style={[styles.checkBox, keepSignedIn && styles.checkBoxOn]}>
                {keepSignedIn && <CheckIcon color={Palette.background} size={15} />}
              </View>
              <Text style={styles.keepLabel}>로그인 유지</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/password-reset')} accessibilityRole="button">
              <Text style={styles.linkText}>비밀번호를 잊으셨나요?</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View style={styles.bottom}>
        <Pressable style={styles.loginButton} onPress={handleLogin} accessibilityRole="button" accessibilityLabel="로그인" accessibilityState={{ busy }}>
          {busy ? <ActivityIndicator color={Palette.background} /> : <Text style={styles.loginLabel}>로그인</Text>}
        </Pressable>

        <Pressable style={styles.signUpRow} onPress={() => router.push('/signup')} accessibilityRole="button">
          <Text style={styles.signUpHint}>아직 계정이 없나요?</Text>
          <Text style={styles.signUpLink}>회원가입</Text>
        </Pressable>

        <Pressable onPress={() => setGuestSheet(true)} accessibilityRole="button">
          <Text style={[styles.linkText, styles.underline]}>계정 없이 시작하기</Text>
        </Pressable>
      </View>

      {/* 계정 없이 시작 안내 (Figma: 로그인 - 계정 없이 시작 안내) */}
      <BottomSheet visible={guestSheet} onClose={() => setGuestSheet(false)}>
        <View style={styles.sheetBody}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>계정 없이 시작할까요?</Text>
          </View>
          <View style={styles.notice}>
            <View style={styles.dot} />
            <Text style={styles.noticeText}>커뮤니티와 친구와 러닝은 가입 후에 쓸 수 있어요</Text>
          </View>
          <View style={styles.sheetButtons}>
            <Pressable
              style={styles.loginButton}
              onPress={() => {
                setGuestSheet(false);
                signIn(); // 토큰 없이 들어가요
              }}
              accessibilityRole="button">
              <Text style={styles.loginLabel}>계정 없이 시작하기</Text>
            </Pressable>
            <Pressable
              style={styles.outlineButton}
              onPress={() => {
                setGuestSheet(false);
                router.push('/signup');
              }}
              accessibilityRole="button">
              <Text style={styles.outlineLabel}>회원가입하기</Text>
            </Pressable>
          </View>
        </View>
      </BottomSheet>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    backgroundColor: Palette.background,
  },
  content: {
    gap: 28,
  },
  logoBox: {
    gap: 10,
  },
  logo: {
    fontSize: 46,
    fontWeight: '900',
    color: Palette.ink,
  },
  form: {
    gap: 16,
  },
  field: {
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.hint,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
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
  input: {
    flex: 1,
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
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  keepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  // 체크 상자: 회원가입 약관 체크와 같은 모양 (Figma 22 · 모서리 7)
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: 7,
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
  keepLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: Palette.ink,
  },
  linkText: {
    fontSize: 14,
    fontWeight: '500',
    color: Palette.muted,
  },
  underline: {
    textDecorationLine: 'underline',
  },
  bottom: {
    alignItems: 'center',
    gap: 16,
  },
  loginButton: {
    alignSelf: 'stretch',
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.ink,
  },
  loginLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: Palette.background,
  },
  sheetBody: {
    gap: 20,
    paddingHorizontal: 4, // 시트 안쪽 여백(20)과 합쳐 화면 끝에서 24
  },
  sheetHeader: {
    gap: 8,
  },
  sheetTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: Palette.ink,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#ECEEF1',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Palette.ink,
  },
  noticeText: {
    flex: 1,
    fontSize: 13,
    color: Palette.ink,
  },
  sheetButtons: {
    gap: 10,
  },
  outlineButton: {
    height: 62,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surface,
  },
  outlineLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: Palette.ink,
  },
  signUpRow: {
    flexDirection: 'row',
    gap: 6,
  },
  signUpHint: {
    fontSize: 14,
    fontWeight: '500',
    color: Palette.hint,
  },
  signUpLink: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
});
