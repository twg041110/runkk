import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Pressable,
  Animated,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addNotification, getNotifications } from '../utils/notificationStorage';

const FRIENDS_STORAGE_KEY = '@runkk_friends_list_v1';

const Palette = {
  background: '#F4F5F7',
  ink: '#212124',
  muted: '#767676',
  subText: '#8E9299',
  surface: '#FFFFFF',
  border: '#E5E5E5',
  accent: '#D9FA4B',
};

export interface FriendItem {
  id: string;
  name: string;
  code: string;
  status: 'accepted' | 'pending';
  avatarBg: string;
  recentPace: string;
}

const AVATAR_COLORS = ['#D9FA4B', '#DCE8F8', '#FDE8D7', '#DCF3DE', '#EAE2F8'];

export default function FriendsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [inputCode, setInputCode] = useState('');
  const [inputNickname, setInputNickname] = useState('');

  // 같이 달리기 초대 모달
  const [inviteTarget, setInviteTarget] = useState<FriendItem | null>(null);
  const [selectedCourse, setSelectedCourse] = useState('여의도 한바퀴 4.8km');
  const [selectedTime, setSelectedTime] = useState('내일 오후 7:00');

  // 토스트 알림
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMsg(msg);
    toastOpacity.setValue(0);
    Animated.timing(toastOpacity, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();

    toastTimerRef.current = setTimeout(() => {
      Animated.timing(toastOpacity, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }).start(() => setToastMsg(null));
    }, 2400);
  };

  // 저장된 친구 목록 로드 + 알림함에서 수락된 요청 자동 동기화
  const loadFriends = async () => {
    try {
      const raw = await AsyncStorage.getItem(FRIENDS_STORAGE_KEY);
      const saved: FriendItem[] = raw ? JSON.parse(raw) : [];

      const notis = await getNotifications();
      const acceptedSenders = new Set(
        notis
          .filter((n) => n.type === 'friend-request' && n.actionStatus === 'accepted' && n.meta?.senderName)
          .map((n) => n.meta!.senderName!)
      );

      let changed = false;
      const synced = saved.map((f) => {
        if (f.status === 'pending' && acceptedSenders.has(f.name)) {
          changed = true;
          return { ...f, status: 'accepted' as const };
        }
        return f;
      });

      // 알림함에서 수락했는데 아직 목록에 없는 상대방 자동 등록
      acceptedSenders.forEach((senderName) => {
        if (!synced.some((f) => f.name === senderName)) {
          changed = true;
          synced.unshift({
            id: `friend-${Date.now()}-${senderName}`,
            name: senderName,
            code: 'RKK-7192',
            status: 'accepted',
            avatarBg: AVATAR_COLORS[synced.length % AVATAR_COLORS.length],
            recentPace: "6'15\"/km",
          });
        }
      });

      if (changed) {
        await AsyncStorage.setItem(FRIENDS_STORAGE_KEY, JSON.stringify(synced));
      }
      setFriends(synced);
    } catch {
      setFriends([]);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadFriends();
    }, [])
  );

  const saveFriendsList = async (nextList: FriendItem[]) => {
    setFriends(nextList);
    await AsyncStorage.setItem(FRIENDS_STORAGE_KEY, JSON.stringify(nextList));
  };

  // 내가 친구 요청 보내기
  const handleSendFriendRequest = async () => {
    const trimmedCode = inputCode.trim().toUpperCase();
    if (!trimmedCode) {
      Alert.alert('코드 입력', '상대방의 친구 코드를 입력해 주세요.');
      return;
    }

    const friendName = inputNickname.trim() || `러너 (${trimmedCode.slice(-4)})`;
    const newFriend: FriendItem = {
      id: `friend-${Date.now()}`,
      name: friendName,
      code: trimmedCode,
      status: 'pending',
      avatarBg: AVATAR_COLORS[friends.length % AVATAR_COLORS.length],
      recentPace: "6'10\"/km",
    };

    await saveFriendsList([newFriend, ...friends]);

    await addNotification({
      type: 'friend-request',
      title: '친구 요청을 보냈어요',
      body: `${friendName} (${trimmedCode})님에게 친구 요청을 전송했습니다.`,
      meta: { senderName: friendName },
    });

    setInputCode('');
    setInputNickname('');
    setIsAddModalVisible(false);
    showToast(`${friendName}님에게 친구 요청을 보냈어요`);
  };

  // 테스트용: 상대방으로부터 친구 요청 받기 (알림함 수락/거절 테스트용)
  const handleSimulateIncomingRequest = async () => {
    const sampleNames = ['서연', '민수', '도윤', '지우'];
    const nextName = sampleNames[friends.length % sampleNames.length];

    await addNotification({
      type: 'friend-request',
      title: '새로운 친구 요청',
      body: `${nextName}님이 친구 요청을 보냈어요. 수락하고 함께 달려보세요!`,
      actionStatus: 'pending',
      meta: { senderName: nextName },
    });

    setIsAddModalVisible(false);
    showToast(`${nextName}님의 친구 요청이 알림함에 도착했어요`);
  };

  // 같이 달리기 초대 보내기
  const handleSendRunInvite = async () => {
    if (!inviteTarget) return;

    await addNotification({
      type: 'run-invite',
      title: '같이 달리기 초대 전송',
      body: `${inviteTarget.name}님에게 '${selectedCourse}' (${selectedTime}) 러닝 초대를 보냈어요.`,
      meta: {
        senderName: inviteTarget.name,
        courseName: selectedCourse,
        dateLabel: selectedTime,
      },
    });

    const targetName = inviteTarget.name;
    setInviteTarget(null);
    showToast(`${targetName}님에게 러닝 초대를 보냈어요`);
  };

  const handleResetFriends = () => {
    Alert.alert('친구 목록 초기화', '등록된 친구 데이터를 모두 비울까요?', [
      { text: '취소', style: 'cancel' },
      {
        text: '초기화',
        style: 'destructive',
        onPress: async () => {
          await saveFriendsList([]);
          showToast('친구 목록을 초기화했어요');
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
        <Text style={styles.headerTitle}>친구와 러닝</Text>
        <TouchableOpacity style={styles.resetBtn} onPress={handleResetFriends}>
          <Text style={styles.resetBtnText}>초기화</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* 내 친구 코드 다크 배너 */}
        <View style={styles.myCodeCard}>
          <View>
            <Text style={styles.myCodeLabel}>내 친구 코드</Text>
            <Text style={styles.myCodeValue}>RKK-4821</Text>
          </View>

          <TouchableOpacity
            style={styles.addFriendBtn}
            activeOpacity={0.85}
            onPress={() => setIsAddModalVisible(true)}
          >
            <Feather name="user-plus" size={16} color={Palette.ink} />
            <Text style={styles.addFriendBtnText}>친구 추가</Text>
          </TouchableOpacity>
        </View>

        {/* 친구 목록 섹션 */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>내 러닝 친구 {friends.length}명</Text>
        </View>

        {friends.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Feather name="users" size={26} color={Palette.subText} />
            </View>
            <Text style={styles.emptyTitle}>아직 등록된 친구가 없어요</Text>
            <Text style={styles.emptySub}>
              친구의 코드를 입력해 요청을 보내거나{'\n'}상대방의 요청을 수락하면 이곳에 표시돼요.
            </Text>
            <TouchableOpacity
              style={styles.emptyAddBtn}
              activeOpacity={0.85}
              onPress={() => setIsAddModalVisible(true)}
            >
              <Text style={styles.emptyAddBtnText}>친구 요청 보내기</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.listCard}>
            {friends.map((friend, idx) => (
              <View
                key={friend.id}
                style={[
                  styles.friendRow,
                  idx < friends.length - 1 && styles.rowBorder,
                ]}
              >
                <View style={[styles.avatar, { backgroundColor: friend.avatarBg }]}>
                  <Text style={styles.avatarText}>{friend.name.charAt(0)}</Text>
                </View>

                <View style={styles.friendInfo}>
                  <View style={styles.nameRow}>
                    <Text style={styles.friendName}>{friend.name}</Text>
                    {friend.status === 'pending' && (
                      <View style={styles.pendingTag}>
                        <Text style={styles.pendingTagText}>수락 대기</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.friendMeta}>
                    {friend.code} · 평균 {friend.recentPace}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.inviteBtn}
                  activeOpacity={0.85}
                  onPress={() => setInviteTarget(friend)}
                >
                  <Text style={styles.inviteBtnText}>같이 달리기</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 90 }} />
      </ScrollView>

      {/* 토스트 알림 */}
      {toastMsg && (
        <Animated.View
          style={[
            styles.toastContainer,
            { bottom: Math.max(insets.bottom, 20), opacity: toastOpacity },
          ]}
        >
          <Feather name="check" size={18} color={Palette.accent} />
          <Text style={styles.toastText}>{toastMsg}</Text>
        </Animated.View>
      )}

      {/* 친구 추가 / 요청 테스트 바텀 시트 */}
      <Modal
        visible={isAddModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsAddModalVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setIsAddModalVisible(false)}>
          <Pressable
            style={[styles.sheetContainer, { paddingBottom: Math.max(insets.bottom, 24) }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>친구 추가</Text>
            <Text style={styles.sheetSub}>친구 코드를 입력하면 상대방에게 요청이 전송돼요</Text>

            <Text style={styles.inputLabel}>친구 코드</Text>
            <TextInput
              style={styles.textInput}
              placeholder="예: RKK-1234"
              placeholderTextColor="#9CA3AF"
              value={inputCode}
              onChangeText={setInputCode}
              autoCapitalize="characters"
            />

            <Text style={styles.inputLabel}>표시할 이름 (선택)</Text>
            <TextInput
              style={styles.textInput}
              placeholder="예: 서연"
              placeholderTextColor="#9CA3AF"
              value={inputNickname}
              onChangeText={setInputNickname}
            />

            <TouchableOpacity
              style={styles.primarySheetBtn}
              activeOpacity={0.85}
              onPress={handleSendFriendRequest}
            >
              <Text style={styles.primarySheetBtnText}>친구 요청 보내기</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.simSheetBtn}
              activeOpacity={0.8}
              onPress={handleSimulateIncomingRequest}
            >
              <Text style={styles.simSheetBtnText}>
                테스트용: 상대방에게 친구 요청 받기 (알림 생성)
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* 같이 달리기 초대 바텀 시트 */}
      <Modal
        visible={!!inviteTarget}
        transparent
        animationType="slide"
        onRequestClose={() => setInviteTarget(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setInviteTarget(null)}>
          <Pressable
            style={[styles.sheetContainer, { paddingBottom: Math.max(insets.bottom, 24) }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>
              {inviteTarget?.name}님과 같이 달리기
            </Text>
            <Text style={styles.sheetSub}>코스와 시간을 선택해 러닝 초대를 보내세요</Text>

            <Text style={styles.inputLabel}>코스 선택</Text>
            <View style={styles.chipRow}>
              {['여의도 한바퀴 4.8km', '반포한강공원 5km'].map((course) => (
                <TouchableOpacity
                  key={course}
                  style={[
                    styles.selectChip,
                    selectedCourse === course && styles.selectChipActive,
                  ]}
                  onPress={() => setSelectedCourse(course)}
                >
                  <Text
                    style={[
                      styles.selectChipText,
                      selectedCourse === course && styles.selectChipTextActive,
                    ]}
                  >
                    {course}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.inputLabel}>희망 시간</Text>
            <View style={styles.chipRow}>
              {['오늘 오후 8:00', '내일 오후 7:00', '토요일 오전 8:00'].map((time) => (
                <TouchableOpacity
                  key={time}
                  style={[
                    styles.selectChip,
                    selectedTime === time && styles.selectChipActive,
                  ]}
                  onPress={() => setSelectedTime(time)}
                >
                  <Text
                    style={[
                      styles.selectChipText,
                      selectedTime === time && styles.selectChipTextActive,
                    ]}
                  >
                    {time}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.primarySheetBtn, { marginTop: 10 }]}
              activeOpacity={0.85}
              onPress={handleSendRunInvite}
            >
              <Text style={styles.primarySheetBtnText}>초대 보내기</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 52 },
  backBtn: { width: 52, height: 40, justifyContent: 'center' },
  resetBtn: { width: 52, height: 40, alignItems: 'flex-end', justifyContent: 'center' },
  resetBtnText: { fontSize: 13, fontWeight: '700', color: Palette.subText },
  headerTitle: { fontSize: 18, fontWeight: '900', color: Palette.ink },
  content: { paddingHorizontal: 20, paddingTop: 10 },
  myCodeCard: { backgroundColor: Palette.ink, borderRadius: 24, padding: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 },
  myCodeLabel: { fontSize: 12, color: '#9CA3AF', fontWeight: '600', marginBottom: 4 },
  myCodeValue: { fontSize: 22, fontWeight: '900', color: Palette.surface, letterSpacing: 0.5 },
  addFriendBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Palette.accent, paddingHorizontal: 16, paddingVertical: 11, borderRadius: 999 },
  addFriendBtnText: { fontSize: 13, fontWeight: '900', color: Palette.ink },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, marginLeft: 2 },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: Palette.ink },
  emptyCard: { backgroundColor: Palette.surface, borderRadius: 24, paddingVertical: 52, paddingHorizontal: 24, alignItems: 'center', borderWidth: 1, borderColor: Palette.border },
  emptyIconCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: Palette.background, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyTitle: { fontSize: 17, fontWeight: '900', color: Palette.ink, marginBottom: 8 },
  emptySub: { fontSize: 14, color: Palette.muted, textAlign: 'center', lineHeight: 20, marginBottom: 22 },
  emptyAddBtn: { backgroundColor: Palette.ink, paddingHorizontal: 22, paddingVertical: 13, borderRadius: 999 },
  emptyAddBtnText: { fontSize: 14, fontWeight: '800', color: Palette.accent },
  listCard: { backgroundColor: Palette.surface, borderRadius: 22, paddingHorizontal: 18, borderWidth: 1, borderColor: Palette.border },
  friendRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, gap: 12 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#F1F2F4' },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 18, fontWeight: '900', color: Palette.ink },
  friendInfo: { flex: 1, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  friendName: { fontSize: 16, fontWeight: '800', color: Palette.ink },
  pendingTag: { backgroundColor: '#F1F2F4', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  pendingTagText: { fontSize: 11, fontWeight: '700', color: Palette.muted },
  friendMeta: { fontSize: 12, color: Palette.subText },
  inviteBtn: { backgroundColor: Palette.ink, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 },
  inviteBtnText: { fontSize: 12, fontWeight: '800', color: Palette.accent },
  toastContainer: { position: 'absolute', left: 20, right: 20, height: 54, borderRadius: 18, backgroundColor: Palette.ink, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22, gap: 12 },
  toastText: { fontSize: 15, fontWeight: '700', color: Palette.surface },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheetContainer: { backgroundColor: Palette.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 12 },
  sheetHandle: { width: 44, height: 4, borderRadius: 2, backgroundColor: '#D1D5DB', alignSelf: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 21, fontWeight: '900', color: Palette.ink, marginBottom: 6 },
  sheetSub: { fontSize: 14, color: Palette.muted, marginBottom: 20 },
  inputLabel: { fontSize: 13, fontWeight: '700', color: Palette.ink, marginBottom: 8 },
  textInput: { height: 50, borderRadius: 14, borderWidth: 1, borderColor: Palette.border, backgroundColor: Palette.background, paddingHorizontal: 16, fontSize: 15, color: Palette.ink, marginBottom: 16 },
  primarySheetBtn: { height: 54, borderRadius: 16, backgroundColor: Palette.ink, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  primarySheetBtnText: { fontSize: 16, fontWeight: '900', color: Palette.accent },
  simSheetBtn: { height: 46, borderRadius: 14, backgroundColor: Palette.background, alignItems: 'center', justifyContent: 'center' },
  simSheetBtnText: { fontSize: 13, fontWeight: '700', color: Palette.muted },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 },
  selectChip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: Palette.border, backgroundColor: Palette.background },
  selectChipActive: { backgroundColor: Palette.ink, borderColor: Palette.ink },
  selectChipText: { fontSize: 13, fontWeight: '700', color: Palette.muted },
  selectChipTextActive: { color: Palette.accent },
});