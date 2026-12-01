import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

const COLORS = {
  bg: "#f0f1f5",
  text: "#1e1f22",
  muted: "#5f646d",
  placeholder: "#9aa0aa",
  fieldBg: "#f8f9fb",
  border: "#dfe1e7",
};

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = () => {
    // TODO: 실제 로그인 API 연결
    Alert.alert("로그인", `${email} 로그인 시도`);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.logo}>런크크</Text>
            <Text style={styles.subtitle}>오늘도 좋은 페이스로 달려볼까요?</Text>
          </View>

          <View style={styles.fields}>
            <View style={styles.field}>
              <Text style={styles.label}>이메일</Text>
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.input}
                  placeholder="runkk@email.com"
                  placeholderTextColor={COLORS.text}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>비밀번호</Text>
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.input}
                  placeholder="••••••••"
                  placeholderTextColor={COLORS.text}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={8}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color={COLORS.placeholder}
                  />
                </Pressable>
              </View>
            </View>

            <View style={styles.findRow}>
              <Pressable onPress={() => {/* TODO: 비밀번호 찾기 이동 */}}>
                <Text style={styles.linkMuted}>비밀번호를 잊으셨나요?</Text>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={styles.bottom}>
          <Pressable style={styles.submit} onPress={handleLogin}>
            <Text style={styles.submitText}>로그인</Text>
          </Pressable>

          <View style={styles.signupRow}>
            <Text style={styles.signupText}>아직 계정이 없나요?</Text>
            <Pressable onPress={() => {/* TODO: 회원가입 이동 */}}>
              <Text style={styles.signupLink}>회원가입</Text>
            </Pressable>
          </View>

          <Pressable onPress={() => {/* TODO: 계정 없이 시작 */}}>
            <Text style={styles.guestLink}>계정 없이 시작하기</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 32,
    justifyContent: "space-between",
  },
  content: {
    paddingTop: 72,
    gap: 28,
  },
  header: {
    gap: 10,
  },
  logo: {
    fontSize: 46,
    fontWeight: "900",
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 15,
    color: COLORS.muted,
  },
  fields: {
    gap: 16,
  },
  field: {
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: "500",
    color: COLORS.placeholder,
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.fieldBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingLeft: 18,
    paddingRight: 16,
    paddingVertical: 17,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontWeight: "500",
    color: COLORS.text,
    padding: 0,
  },
  findRow: {
    alignItems: "flex-end",
  },
  linkMuted: {
    fontSize: 14,
    fontWeight: "500",
    color: COLORS.muted,
  },
  bottom: {
    alignItems: "center",
    gap: 16,
  },
  submit: {
    width: "100%",
    backgroundColor: COLORS.text,
    borderRadius: 20,
    paddingVertical: 20,
    alignItems: "center",
  },
  submitText: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.bg,
  },
  signupRow: {
    flexDirection: "row",
    gap: 6,
  },
  signupText: {
    fontSize: 14,
    fontWeight: "500",
    color: COLORS.placeholder,
  },
  signupLink: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },
  guestLink: {
    fontSize: 14,
    fontWeight: "500",
    color: COLORS.muted,
    textDecorationLine: "underline",
  },
});