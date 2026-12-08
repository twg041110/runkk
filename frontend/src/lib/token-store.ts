/**
 * 로그인 유지: 로그인 토큰을 폰에 저장해 두고, 앱을 다시 켤 때 꺼내 써요. (로그인 · 가입하면 항상 저장해요)
 *
 * - 폰: expo-secure-store (폰 안의 암호화된 저장소. 토큰 같은 비밀 값은 여기에 둬요)
 * - 웹: 브라우저 저장소(localStorage). 웹에는 secure-store가 없어서요 (웹은 확인용이에요)
 * 저장 · 읽기가 실패해도 앱이 멈추지 않게, 실패하면 "저장된 토큰 없음"으로 쳐요.
 */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'runkk.accessToken';

export async function saveStoredToken(token: string) {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(KEY, token);
    else await SecureStore.setItemAsync(KEY, token);
  } catch {
    // 저장 못 하면 이번만 로그인 유지가 안 될 뿐이에요
  }
}

export async function loadStoredToken(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(KEY) ?? null;
    return await SecureStore.getItemAsync(KEY);
  } catch {
    return null;
  }
}

export async function clearStoredToken() {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.removeItem(KEY);
    else await SecureStore.deleteItemAsync(KEY);
  } catch {
    // 지우지 못해도 다음에 로그인하면 덮어써져요
  }
}
