import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/common/screen-header';
import { SettingRow, SettingSection } from '@/components/settings/setting-list';
import { Palette } from '@/constants/theme';
import { formatTime, useSettings, type NotifyKey, type Time } from '@/hooks/use-settings';

const pad2 = (n: number) => String(n).padStart(2, '0');

function TimeStepPicker({ label, value, onChange }: { label: string; value: Time; onChange: (next: Time) => void }) {
  const stepHour = (d: number) => onChange({ ...value, hour: (value.hour + d + 24) % 24 });
  const stepMin = (d: number) => onChange({ ...value, minute: (value.minute + d + 60) % 60 });
  return (
    <View style={styles.pickerCol}>
      <Text style={styles.pickerLabel}>{label}</Text>
      <View style={styles.pickerBox}>
        <View style={styles.unitCol}>
          <Pressable style={styles.stepBtn} onPress={() => stepHour(1)}><Text style={styles.stepText}>▲</Text></Pressable>
          <Text style={styles.timeNum}>{pad2(value.hour)}</Text>
          <Pressable style={styles.stepBtn} onPress={() => stepHour(-1)}><Text style={styles.stepText}>▼</Text></Pressable>
        </View>
        <Text style={styles.colon}>:</Text>
        <View style={styles.unitCol}>
          <Pressable style={styles.stepBtn} onPress={() => stepMin(10)}><Text style={styles.stepText}>▲</Text></Pressable>
          <Text style={styles.timeNum}>{pad2(value.minute)}</Text>
          <Pressable style={styles.stepBtn} onPress={() => stepMin(-10)}><Text style={styles.stepText}>▼</Text></Pressable>
        </View>
      </View>
    </View>
  );
}

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const { settings, update } = useSettings();
  const [quietModalVisible, setQuietModalVisible] = useState(false);
  const [draftQuietEnabled, setDraftQuietEnabled] = useState(settings.quietEnabled);
  const [draftStart, setDraftStart] = useState(settings.quietStart);
  const [draftEnd, setDraftEnd] = useState(settings.quietEnd);
  const disabledAll = !settings.pushEnabled;
  const setNotifyItem = (k: NotifyKey, v: boolean) => update({ notify: { ...settings.notify, [k]: v } });
  const openQuietModal = () => {
    setDraftQuietEnabled(settings.quietEnabled);
    setDraftStart(settings.quietStart);
    setDraftEnd(settings.quietEnd);
    setQuietModalVisible(true);
  };
  const saveQuietModal = () => {
    update({ quietEnabled: draftQuietEnabled, quietStart: draftStart, quietEnd: draftEnd });
    setQuietModalVisible(false);
  };
  return (
    <View style={styles.screen}>
      <ScreenHeader title="알림 설정" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]} showsVerticalScrollIndicator={false}>
        <SettingSection>
          <SettingRow
            title="푸시 알림 받기"
            description="끄면 모든 알림을 받지 않아요"
            switchValue={settings.pushEnabled}
            onSwitch={(n) => update({ pushEnabled: n })}
          />
        </SettingSection>
        <SettingSection title="친구">
          <SettingRow
            title="친구 요청"
            switchValue={settings.notify.friendRequest}
            onSwitch={(n) => setNotifyItem('friendRequest', n)}
            disabled={disabledAll}
          />
          <SettingRow
            title="같이 달리기 초대"
            switchValue={settings.notify.runInvite}
            onSwitch={(n) => setNotifyItem('runInvite', n)}
            disabled={disabledAll}
          />
        </SettingSection>
        <SettingSection title="크루">
          <SettingRow
            title="모임 일정"
            switchValue={settings.notify.crewSchedule}
            onSwitch={(n) => setNotifyItem('crewSchedule', n)}
            disabled={disabledAll}
          />
          <SettingRow
            title="공지"
            switchValue={settings.notify.crewNotice}
            onSwitch={(n) => setNotifyItem('crewNotice', n)}
            disabled={disabledAll}
          />
          <SettingRow
            title="가입 승인 · 새 멤버"
            switchValue={settings.notify.crewMember}
            onSwitch={(n) => setNotifyItem('crewMember', n)}
            disabled={disabledAll}
          />
        </SettingSection>
        <SettingSection title="커뮤니티">
          <SettingRow
            title="댓글 · 답글"
            switchValue={settings.notify.comment}
            onSwitch={(n) => setNotifyItem('comment', n)}
            disabled={disabledAll}
          />
          <SettingRow
            title="좋아요"
            switchValue={settings.notify.like}
            onSwitch={(n) => setNotifyItem('like', n)}
            disabled={disabledAll}
          />
          <SettingRow
            title="HOT 게시글 선정"
            switchValue={settings.notify.hotPost}
            onSwitch={(n) => setNotifyItem('hotPost', n)}
            disabled={disabledAll}
          />
        </SettingSection>
        <SettingSection title="러닝">
          <SettingRow
            title="최고기록 갱신"
            switchValue={settings.notify.bestRecord}
            onSwitch={(n) => setNotifyItem('bestRecord', n)}
            disabled={disabledAll}
          />
          <SettingRow
            title="주간 목표 알림"
            description="목표까지 남은 거리를 알려줘요"
            switchValue={settings.notify.weeklyGoal}
            onSwitch={(n) => setNotifyItem('weeklyGoal', n)}
            disabled={disabledAll}
          />
        </SettingSection>
        <SettingSection title="방해 금지">
          <SettingRow
            title="방해 금지 시간"
            value={
              settings.quietEnabled
                ? `${formatTime(settings.quietStart)} ~ ${formatTime(settings.quietEnd)}`
                : `${formatTime(settings.quietStart)} ~ ${formatTime(settings.quietEnd)} (꺼짐)`
            }
            onPress={openQuietModal}
            disabled={disabledAll}
          />
        </SettingSection>
      </ScrollView>
      <Modal visible={quietModalVisible} transparent animationType="fade" onRequestClose={() => setQuietModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>방해 금지 시간</Text>
            <SettingRow
              title="방해 금지 사용"
              description="설정한 시간 동안 알림을 울리지 않아요"
              switchValue={draftQuietEnabled}
              onSwitch={setDraftQuietEnabled}
            />
            <View style={styles.pickerRow}>
              <TimeStepPicker label="시작" value={draftStart} onChange={setDraftStart} />
              <TimeStepPicker label="종료" value={draftEnd} onChange={setDraftEnd} />
            </View>
            <View style={styles.modalActions}>
              <Pressable style={[styles.modalBtn, styles.cancelBtn]} onPress={() => setQuietModalVisible(false)}>
                <Text style={styles.cancelText}>취소</Text>
              </Pressable>
              <Pressable style={[styles.modalBtn, styles.saveBtn]} onPress={saveQuietModal}>
                <Text style={styles.saveText}>저장</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.background },
  content: { gap: 20, paddingTop: 8, paddingHorizontal: 20 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', paddingHorizontal: 24 },
  modalCard: { borderRadius: 20, backgroundColor: Palette.surface, padding: 20, gap: 16 },
  modalTitle: { fontSize: 17, fontWeight: '700', color: Palette.ink },
  pickerRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingVertical: 6 },
  pickerCol: { alignItems: 'center', gap: 8 },
  pickerLabel: { fontSize: 13, color: Palette.hint, fontWeight: '500' },
  pickerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.background,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  unitCol: { alignItems: 'center', gap: 4 },
  stepBtn: { paddingHorizontal: 8, paddingVertical: 2 },
  stepText: { fontSize: 11, color: Palette.hint },
  timeNum: { fontSize: 18, fontWeight: '700', color: Palette.ink, minWidth: 28, textAlign: 'center' },
  colon: { fontSize: 18, fontWeight: '700', color: Palette.ink },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  modalBtn: { flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cancelBtn: { backgroundColor: Palette.background },
  saveBtn: { backgroundColor: Palette.ink },
  cancelText: { fontSize: 15, fontWeight: '600', color: Palette.ink },
  saveText: { fontSize: 15, fontWeight: '600', color: Palette.surface },
});
