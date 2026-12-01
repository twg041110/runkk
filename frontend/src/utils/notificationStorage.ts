import AsyncStorage from '@react-native-async-storage/async-storage';

const NOTI_KEY = '@runkk_notifications_v1';

export interface AppNotification {
  id: string;
  type: 'friend-request' | 'run-invite' | 'crew-notice' | 'system';
  title: string;
  body: string;
  timeLabel: string;
  isRead: boolean;
  actionStatus?: 'pending' | 'accepted' | 'declined';
  meta?: {
    senderName?: string;
    dateLabel?: string;
    courseName?: string;
  };
}

// 전체 알림 목록 불러오기 (초기값: 빈 배열 [])
export async function getNotifications(): Promise<AppNotification[]> {
  try {
    const raw = await AsyncStorage.getItem(NOTI_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// 새 알림 추가하기 (요청 보낼 때 / 받을 때 호출)
export async function addNotification(
  item: Omit<AppNotification, 'id' | 'timeLabel' | 'isRead'>
): Promise<AppNotification> {
  const existing = await getNotifications();
  const newNoti: AppNotification = {
    ...item,
    id: `noti-${Date.now()}`,
    timeLabel: '방금 전',
    isRead: false,
  };
  await AsyncStorage.setItem(NOTI_KEY, JSON.stringify([newNoti, ...existing]));
  return newNoti;
}

// 알림 읽음 처리
export async function markAllNotificationsRead(): Promise<void> {
  const existing = await getNotifications();
  const updated = existing.map((n) => ({ ...n, isRead: true }));
  await AsyncStorage.setItem(NOTI_KEY, JSON.stringify(updated));
}

// 수락 / 거절 상태 업데이트
export async function updateNotificationStatus(
  id: string,
  actionStatus: 'accepted' | 'declined'
): Promise<AppNotification[]> {
  const existing = await getNotifications();
  const updated = existing.map((n) =>
    n.id === id ? { ...n, isRead: true, actionStatus } : n
  );
  await AsyncStorage.setItem(NOTI_KEY, JSON.stringify(updated));
  return updated;
}

// 알림 전체 초기화
export async function clearAllNotifications(): Promise<void> {
  await AsyncStorage.removeItem(NOTI_KEY);
}