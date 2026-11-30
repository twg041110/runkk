/**
 * 친구와 러닝 (탭)
 *
 * 처음에는 친구가 한 명도 없는 빈 화면이에요. 직접 입력한 친구와 약속만 화면에 나와요.
 * - "친구 추가": 닉네임(필수)과 친구 코드(선택)를 입력해요
 * - 친구 줄의 "같이 달리기"를 누르면 시트가 열려서 약속을 잡거나, 맨 아래에서 친구를 끊을 수 있어요
 * - 잡은 약속은 위쪽 "같이 달리기 약속"에 시간 순서로 보이고, 지난 약속은 흐리게 보여요
 *
 * 데이터는 hooks/use-local-data.tsx에 있어요. 서버를 붙일 때는 그 파일의 TODO(API)를 보세요.
 */
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Toast } from '@/components/common/toast';
import {
  Choice,
  EmptyState,
  Field,
  FormSheet,
  PrimaryButton,
  SectionHeader,
  SmallButton,
  TabHeader,
  WhenPicker,
} from '@/components/form/form-parts';
import { Palette } from '@/constants/theme';
import { useLocalData, type Friend } from '@/hooks/use-local-data';
import { formatWhen, isPast, nextRoundTime } from '@/utils/when';

// 친구 코드 모양: RKK- 뒤에 영문 대문자 · 숫자 4~8자 (서버의 friendCode와 같은 모양)
const FRIEND_CODE = /^RKK-[A-Z0-9]{4,8}$/;

// 목표 페이스 고르기 (1km에 몇 초). 0은 "상관없어요" (저장할 때 null로 바꿔요)
const PACE_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: '상관없어요' },
  { value: 300, label: '5분대' },
  { value: 360, label: '6분대' },
  { value: 420, label: '7분대' },
];

export default function FriendsScreen() {
  const { friends, invites, removeFriend, cancelInvite } = useLocalData();
  const [addOpen, setAddOpen] = useState(false);
  const [selected, setSelected] = useState<Friend | null>(null); // 시트를 연 친구
  const [toast, setToast] = useState('');

  const nameOf = (id: string) => friends.find((f) => f.id === id)?.nickname ?? '알 수 없는 친구';
  // 약속은 가까운 시간부터. 지난 약속은 맨 아래로 보내요
  const sortedInvites = [...invites].sort((a, b) => {
    if (isPast(a.runAt) !== isPast(b.runAt)) return isPast(a.runAt) ? 1 : -1;
    return a.runAt - b.runAt;
  });

  return (
    <View style={styles.screen}>
      <TabHeader title="친구와 러닝" actionLabel={friends.length > 0 ? '친구 추가' : undefined} onAction={() => setAddOpen(true)} />

      <FlatList
        data={friends}
        keyExtractor={(f) => f.id}
        contentContainerStyle={styles.content}
        ListEmptyComponent={
          <EmptyState
            title="아직 친구가 없어요"
            text={'닉네임이나 친구 코드로 친구를 추가해 보세요.\n친구와 같이 달리기 약속을 잡을 수 있어요.'}
            actionLabel="첫 친구 추가하기"
            onAction={() => setAddOpen(true)}
          />
        }
        ListHeaderComponent={
          friends.length > 0 ? (
            <View style={styles.inviteBlock}>
              <SectionHeader title="같이 달리기 약속" />
              {sortedInvites.length === 0 ? (
                <Text style={styles.muted}>아직 잡은 약속이 없어요. 아래 친구 줄의 &quot;같이 달리기&quot;를 눌러 약속을 잡아 보세요.</Text>
              ) : (
                sortedInvites.map((invite) => {
                  const past = isPast(invite.runAt);
                  return (
                    <View key={invite.id} style={[styles.invite, past && styles.invitePast]}>
                      <View style={styles.inviteTexts}>
                        <Text style={styles.inviteWhen}>{formatWhen(invite.runAt)}</Text>
                        <Text style={styles.inviteDetail}>
                          {nameOf(invite.friendId)} · {invite.meetingPlace || '장소 미정'}
                          {invite.targetPaceSec ? ` · 1km ${paceLabel(invite.targetPaceSec)}` : ''}
                        </Text>
                      </View>
                      {past ? (
                        <Text style={styles.pastLabel}>지난 약속</Text>
                      ) : (
                        <SmallButton
                          label="취소"
                          onPress={() => {
                            cancelInvite(invite.id);
                            setToast('약속을 취소했어요');
                          }}
                        />
                      )}
                    </View>
                  );
                })
              )}
              <SectionHeader title={`친구 ${friends.length}명`} />
            </View>
          ) : undefined
        }
        renderItem={({ item }) => (
          // 줄 전체를 버튼으로 만들면 안의 "같이 달리기" 버튼과 겹쳐서(버튼 안에 버튼) 웹에서 오류가 나요.
          // 그래서 줄은 그냥 칸이고, 오른쪽 버튼으로 시트를 열어요
          <View style={styles.friend}>
            {/* 프로필 사진 대신 닉네임 첫 글자 (설정 > 차단한 친구와 같은 모양) */}
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{item.nickname.slice(0, 1)}</Text>
            </View>
            <View style={styles.friendTexts}>
              <Text style={styles.friendName}>{item.nickname}</Text>
              <Text style={styles.friendCode}>{item.friendCode || '친구 코드 없음'}</Text>
            </View>
            <SmallButton label="같이 달리기" onPress={() => setSelected(item)} />
          </View>
        )}
      />

      {/* 친구 추가 */}
      <AddFriendSheet
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        onAdded={(name) => setToast(`${name} 님을 친구로 추가했어요`)}
      />

      {/* "같이 달리기"를 누르면 열리는 시트: 약속 잡기 + 맨 아래 친구 끊기
          (시트를 닫고 바로 다른 팝업을 열면 iOS에서 안 뜰 때가 있어서, 한 시트 안에서 다 해요) */}
      <FriendSheet
        friend={selected}
        onClose={() => setSelected(null)}
        onSaved={(name) => setToast(`${name} 님과 약속을 잡았어요`)}
        onRemove={(friend) => {
          removeFriend(friend.id);
          setToast(`${friend.nickname} 님과 친구를 끊었어요`);
        }}
      />

      <Toast message={toast} onHide={() => setToast('')} />
    </View>
  );
}

function paceLabel(sec: number) {
  return `${Math.floor(sec / 60)}분대`;
}

// ───────────────────────── 친구 추가 시트 ─────────────────────────

function AddFriendSheet({ visible, onClose, onAdded }: { visible: boolean; onClose: () => void; onAdded: (name: string) => void }) {
  const { friends, addFriend } = useLocalData();
  const [nickname, setNickname] = useState('');
  const [code, setCode] = useState('');
  const [tried, setTried] = useState(false); // "추가"를 한 번 눌렀는지. 누르기 전에는 오류를 보여 주지 않아요

  const name = nickname.trim();
  const friendCode = code.trim().toUpperCase();
  const nameError =
    name.length < 2
      ? '닉네임을 2자 이상 입력해 주세요'
      : friends.some((f) => f.nickname === name)
        ? '이미 친구로 추가한 닉네임이에요'
        : '';
  const codeError = friendCode && !FRIEND_CODE.test(friendCode) ? '친구 코드는 RKK-1234 같은 모양이에요' : '';

  const close = () => {
    setNickname('');
    setCode('');
    setTried(false);
    onClose();
  };

  const submit = () => {
    setTried(true);
    if (nameError || codeError) return;
    addFriend(name, friendCode);
    onAdded(name);
    close();
  };

  return (
    <FormSheet
      visible={visible}
      onClose={close}
      title="친구 추가"
      subtitle="친구의 닉네임과 친구 코드를 입력해요"
      footer={<PrimaryButton label="추가" onPress={submit} disabled={name.length === 0} />}>
      <Field
        label="닉네임"
        value={nickname}
        onChangeText={setNickname}
        placeholder="2~12자"
        maxLength={12}
        error={tried ? nameError : ''}
      />
      <Field
        label="친구 코드"
        optional
        value={code}
        onChangeText={setCode}
        placeholder="RKK-1234"
        autoCapitalize="characters"
        maxLength={12}
        error={tried ? codeError : ''}
        hint="코드를 알면 같은 닉네임의 다른 사람과 헷갈리지 않아요"
      />
    </FormSheet>
  );
}

// ───────────────────────── 친구 시트 (같이 달리기 약속 · 친구 끊기) ─────────────────────────

type FriendSheetProps = {
  friend: Friend | null;
  onClose: () => void;
  onSaved: (name: string) => void;
  onRemove: (friend: Friend) => void;
};

function FriendSheet({ friend, onClose, onSaved, onRemove }: FriendSheetProps) {
  return (
    <FormSheet
      visible={friend !== null}
      onClose={onClose}
      title={friend ? `${friend.nickname} 님과 같이 달리기` : ''}
      subtitle="언제, 어디서 만날지 정해요">
      {/* key: 다른 친구로 열 때마다 입력칸을 새로 만들어서 이전 값이 남지 않게 해요 */}
      {friend ? (
        <FriendForm
          key={friend.id}
          friend={friend}
          onSaved={() => {
            onSaved(friend.nickname);
            onClose();
          }}
          onRemove={() => {
            onRemove(friend);
            onClose();
          }}
        />
      ) : null}
    </FormSheet>
  );
}

function FriendForm({ friend, onSaved, onRemove }: { friend: Friend; onSaved: () => void; onRemove: () => void }) {
  const { addInvite } = useLocalData();
  const [runAt, setRunAt] = useState(nextRoundTime);
  const [place, setPlace] = useState('');
  const [pace, setPace] = useState(0);
  const [confirmRemove, setConfirmRemove] = useState(false); // "친구 끊기"를 한 번 눌렀는지 (한 번 더 눌러야 끊겨요)
  const past = isPast(runAt);

  return (
    <>
      <WhenPicker label="만나는 시간" value={runAt} onChange={setRunAt} />
      {past ? <Text style={styles.warn}>이미 지난 시간이에요. 다른 시간을 골라 주세요.</Text> : null}
      <Field label="만나는 곳" optional value={place} onChangeText={setPlace} placeholder="예: 잠실한강공원 2번 출입구" maxLength={30} />
      <Choice label="목표 페이스 (1km)" options={PACE_OPTIONS} value={pace} onChange={setPace} />
      <PrimaryButton
        label="약속 잡기"
        disabled={past}
        onPress={() => {
          addInvite({ friendId: friend.id, runAt, meetingPlace: place.trim(), targetPaceSec: pace || null });
          onSaved();
        }}
      />

      {/* 친구 끊기: 실수로 누르지 않게 한 번 더 확인해요 */}
      <View style={styles.removeArea}>
        {confirmRemove ? (
          <>
            <Text style={styles.muted}>{friend.nickname} 님과 잡은 약속도 함께 사라져요.</Text>
            <View style={styles.removeButtons}>
              <SmallButton label="그대로 두기" onPress={() => setConfirmRemove(false)} />
              <SmallButton label="친구 끊기" tone="danger" onPress={onRemove} />
            </View>
          </>
        ) : (
          <Pressable style={styles.dangerRow} onPress={() => setConfirmRemove(true)} accessibilityRole="button">
            <Text style={styles.dangerText}>친구 끊기</Text>
          </Pressable>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    gap: 10,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  inviteBlock: {
    gap: 10,
  },
  muted: {
    fontSize: 14,
    lineHeight: 20,
    color: Palette.muted,
  },
  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingLeft: 16,
    paddingRight: 12,
    borderRadius: 16,
    backgroundColor: Palette.ink,
  },
  invitePast: {
    backgroundColor: Palette.border,
  },
  inviteTexts: {
    flex: 1,
    gap: 3,
  },
  inviteWhen: {
    fontSize: 16,
    fontWeight: '800',
    color: Palette.accent,
  },
  inviteDetail: {
    fontSize: 13,
    color: '#C9CBD1',
  },
  pastLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.muted,
  },
  friend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FCE3C3',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  friendTexts: {
    flex: 1,
    gap: 2,
  },
  friendName: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  friendCode: {
    fontSize: 12,
    color: Palette.hint,
  },
  removeArea: {
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  removeButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  dangerRow: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  dangerText: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.alert,
  },
  warn: {
    marginTop: -10,
    fontSize: 13,
    color: Palette.alert,
  },
});
