import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

const COLORS = {
  background: '#F4F5F7',
  surface: '#FFFFFF',
  ink: '#17191C',
  muted: '#6E737D',
};

const NOTI_PREFS_KEY = '@runkk_notification_prefs';
const UNREAD_NOTI_KEY = '@runkk_unread_notifications';

interface NotificationPrefs {
  runReminder: boolean;
  challengeAlert: boolean;
  communityAlert: boolean;
}

const DEFAULT_PREFS: NotificationPrefs = {
  runReminder: true,
  challengeAlert: true,
  communityAlert: false,
};

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);

  const loadPrefs = useCallback(async () => {
    try {
      const [savedRaw] = await Promise.all([
        AsyncStorage.getItem(NOTI_PREFS_KEY),
        AsyncStorage.setItem(UNREAD_NOTI_KEY, 'false'),
      ]);
      if (savedRaw) {
        setPrefs({ ...DEFAULT_PREFS, ...JSON.parse(savedRaw) });
      }
    } catch (e) {
      console.warn('알림 설정 로드 실패:', e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadPrefs();
    }, [loadPrefs])
  );

  const togglePref = async (key: keyof NotificationPrefs) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    try {
      await AsyncStorage.setItem(NOTI_PREFS_KEY, JSON.stringify(next));
    } catch (e) {
      console.warn('알림 설정 저장 실패:', e);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="뒤로 가기">
          <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
            <Path
              d="M15 18L9 12L15 6"
              stroke={COLORS.ink}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Pressable>
        <Text style={styles.headerTitle}>알림</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.textWrap}>
              <Text style={styles.title}>주간 러닝 리마인더</Text>
              <Text style={styles.desc}>목표 거리 달성을 위한 러닝 알림을 받아요</Text>
            </View>
            <Switch
              value={prefs.runReminder}
              onValueChange={() => togglePref('runReminder')}
              trackColor={{ false: '#D1D5DB', true: COLORS.ink }}
              thumbColor={COLORS.surface}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={styles.textWrap}>
              <Text style={styles.title}>챌린지 소식</Text>
              <Text style={styles.desc}>진행 중인 챌린지 업데이트를 알려줘요</Text>
            </View>
            <Switch
              value={prefs.challengeAlert}
              onValueChange={() => togglePref('challengeAlert')}
              trackColor={{ false: '#D1D5DB', true: COLORS.ink }}
              thumbColor={COLORS.surface}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={styles.textWrap}>
              <Text style={styles.title}>커뮤니티 활동</Text>
              <Text style={styles.desc}>크루 및 게시글 반응 알림을 받아요</Text>
            </View>
            <Switch
              value={prefs.communityAlert}
              onValueChange={() => togglePref('communityAlert')}
              trackColor={{ false: '#D1D5DB', true: COLORS.ink }}
              thumbColor={COLORS.surface}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.ink,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
  },
  card: {
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 18,
    paddingHorizontal: 18,
  },
  textWrap: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.ink,
  },
  desc: {
    fontSize: 13,
    color: COLORS.muted,
  },
  divider: {
    height: 1,
    backgroundColor: '#F0F1F4',
  },
});