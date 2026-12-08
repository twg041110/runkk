/**
 * 푸시 알림 (폰 알림창에 뜨는 알림)
 *
 * - registerPush(): 로그인하면 알림 권한을 묻고, 이 폰의 Expo 푸시 토큰을 서버에 저장해요 (PUT /api/members/me/push-token)
 * - unregisterPush(): 로그아웃할 때 서버에서 토큰을 지워요 (이 폰에 그 계정 알림이 안 오게)
 * - 무엇을 언제 보낼지는 서버가 정해요 (backend NotificationService: 알림 설정 · 방해 금지 시간)
 * - 푸시를 누르면 알림 화면이 열려요
 *
 * 이럴 때는 아무것도 안 하고 넘어가요 (푸시만 안 오고, 앱 알림 목록은 그대로):
 * - 웹, 에뮬레이터 · 시뮬레이터 (진짜 폰만 푸시를 받아요)
 * - 안드로이드 Expo Go (SDK 53부터 Expo Go에서는 푸시를 못 받아요. 개발 빌드 · APK에서만 돼요)
 * - app.json에 EAS 프로젝트 번호(extra.eas.projectId)가 없을 때 (`npx eas init`으로 만들어요)
 */
import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import { api, hasToken } from '@/lib/api';

const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

const canPush = Platform.OS !== 'web' && Device.isDevice && !!projectId && !(isRunningInExpoGo() && Platform.OS === 'android');

let listening = false;

export async function registerPush() {
  if (!canPush) return;
  try {
    // 푸시를 받을 수 있을 때만 불러와요 (Expo Go에서 불러오기만 해도 경고가 떠서)
    const Notifications = await import('expo-notifications');

    if (!listening) {
      listening = true;
      // 앱을 보고 있을 때 온 푸시도 위에 띄워요 (기본은 안 띄움)
      Notifications.setNotificationHandler({
        handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
      });
      // 푸시를 누르면 알림 화면으로 (앱이 꺼져 있다가 푸시로 켜진 경우도)
      Notifications.addNotificationResponseReceivedListener(() => router.push('/notifications'));
      if (Notifications.getLastNotificationResponse()) {
        Notifications.clearLastNotificationResponse();
        router.push('/notifications');
      }
    }

    // 안드로이드는 알림 채널이 있어야 권한을 물을 수 있어요
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: '기본',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    const { granted } = await Notifications.requestPermissionsAsync();
    if (!granted) return; // 알림을 허용하지 않았으면 푸시 없이 앱 알림 목록만

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api('PUT', '/api/members/me/push-token', { token });
  } catch (e) {
    console.warn('푸시 알림을 켜지 못했어요:', e instanceof Error ? e.message : e);
  }
}

/** 로그아웃할 때: 로그인 토큰을 지우기 전에 불러요 (서버가 누구 토큰인지 알아야 해서) */
export function unregisterPush() {
  if (!canPush || !hasToken()) return;
  api('DELETE', '/api/members/me/push-token').catch(() => {}); // 못 지워도 로그아웃은 해요
}
