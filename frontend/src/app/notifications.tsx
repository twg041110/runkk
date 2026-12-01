import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  getNotifications,
  markAllNotificationsRead,
  updateNotificationStatus,
  clearAllNotifications,
  AppNotification,
} from '../utils/notificationStorage';

const Palette = {
  background: '#F4F5F7',
  ink: '#212124',
  muted: '#767676',
  subText: '#8E9299',
  surface: '#FFFFFF',
  border: '#E5E5E5',
  accent: '#D9FA4B',
};

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const list = await getNotifications();
        setNotifications(list);
        if (list.some((n) => !n.isRead)) {
          await markAllNotificationsRead();
        }
      })();
    }, [])
  );

  const handleAction = async (id: string, action: 'accepted' | 'declined') => {
    const updated = await updateNotificationStatus(id, action);
    setNotifications(updated);
  };

  const handleClearAll = () => {
    Alert.alert('알림 비우기', '모든 알림 내역을 삭제할까요?', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          await clearAllNotifications();
          setNotifications([]);
        },
      },
    ]);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* 상단 헤더 */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="chevron-left" size={26} color={Palette.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>알림</Text>
        {notifications.length > 0 ? (
          <TouchableOpacity style={styles.clearBtn} onPress={handleClearAll}>
            <Text style={styles.clearBtnText}>비우기</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.backBtn} />
        )}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {notifications.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Feather name="bell-off" size={26} color={Palette.subText} />
            </View>
            <Text style={styles.emptyTitle}>받은 알림이 없어요</Text>
            <Text style={styles.emptySub}>
              친구 요청이나 같이 달리기 초대가 오면{'\n'}이곳에서 바로 확인할 수 있어요.
            </Text>
          </View>
        ) : (
          <View style={styles.listCard}>
            {notifications.map((item, idx) => (
              <View
                key={item.id}
                style={[
                  styles.notiRow,
                  idx < notifications.length - 1 && styles.rowBorder,
                ]}
              >
                <View style={styles.notiTop}>
                  <View style={styles.iconCircle}>
                    <Feather
                      name={
                        item.type === 'friend-request'
                          ? 'user-plus'
                          : item.type === 'run-invite'
                          ? 'navigation'
                          : 'bell'
                      }
                      size={18}
                      color={Palette.ink}
                    />
                  </View>

                  <View style={styles.notiTextCol}>
                    <View style={styles.titleRow}>
                      <Text style={styles.notiTitle}>{item.title}</Text>
                      <Text style={styles.notiTime}>{item.timeLabel}</Text>
                    </View>
                    <Text style={styles.notiBody}>{item.body}</Text>
                  </View>
                </View>

                {/* 수락 / 거절 액션 영역 */}
                {item.actionStatus === 'pending' && (
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={styles.declineBtn}
                      activeOpacity={0.8}
                      onPress={() => handleAction(item.id, 'declined')}
                    >
                      <Text style={styles.declineBtnText}>거절</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.acceptBtn}
                      activeOpacity={0.85}
                      onPress={() => handleAction(item.id, 'accepted')}
                    >
                      <Text style={styles.acceptBtnText}>수락하기</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {item.actionStatus === 'accepted' && (
                  <View style={styles.statusTag}>
                    <Text style={styles.statusTagAccepted}>✓ 요청을 수락했어요</Text>
                  </View>
                )}

                {item.actionStatus === 'declined' && (
                  <View style={styles.statusTag}>
                    <Text style={styles.statusTagDeclined}>요청을 거절했어요</Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 80 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 52 },
  backBtn: { width: 52, height: 40, justifyContent: 'center' },
  clearBtn: { width: 52, height: 40, alignItems: 'flex-end', justifyContent: 'center' },
  clearBtnText: { fontSize: 13, fontWeight: '700', color: Palette.subText },
  headerTitle: { fontSize: 18, fontWeight: '900', color: Palette.ink },
  content: { paddingHorizontal: 20, paddingTop: 10 },
  emptyCard: { backgroundColor: Palette.surface, borderRadius: 24, paddingVertical: 64, paddingHorizontal: 24, alignItems: 'center', borderWidth: 1, borderColor: Palette.border, marginTop: 12 },
  emptyIconCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: Palette.background, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyTitle: { fontSize: 17, fontWeight: '900', color: Palette.ink, marginBottom: 8 },
  emptySub: { fontSize: 14, color: Palette.muted, textAlign: 'center', lineHeight: 20 },
  listCard: { backgroundColor: Palette.surface, borderRadius: 22, paddingHorizontal: 18, borderWidth: 1, borderColor: Palette.border },
  notiRow: { paddingVertical: 18, gap: 12 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#F1F2F4' },
  notiTop: { flexDirection: 'row', gap: 12 },
  iconCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: Palette.accent, alignItems: 'center', justifyContent: 'center' },
  notiTextCol: { flex: 1, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  notiTitle: { fontSize: 15, fontWeight: '800', color: Palette.ink },
  notiTime: { fontSize: 11, color: Palette.subText },
  notiBody: { fontSize: 13, color: Palette.muted, lineHeight: 19 },
  actionRow: { flexDirection: 'row', gap: 8, paddingLeft: 52 },
  declineBtn: { flex: 1, height: 40, borderRadius: 12, borderWidth: 1, borderColor: Palette.border, alignItems: 'center', justifyContent: 'center' },
  declineBtnText: { fontSize: 13, fontWeight: '700', color: Palette.muted },
  acceptBtn: { flex: 1.4, height: 40, borderRadius: 12, backgroundColor: Palette.ink, alignItems: 'center', justifyContent: 'center' },
  acceptBtnText: { fontSize: 13, fontWeight: '800', color: Palette.accent },
  statusTag: { paddingLeft: 52 },
  statusTagAccepted: { fontSize: 12, fontWeight: '700', color: '#2B8A3E' },
  statusTagDeclined: { fontSize: 12, fontWeight: '600', color: Palette.subText },
});