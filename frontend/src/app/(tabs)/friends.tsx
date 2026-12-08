/**
 * 친구와 러닝 (탭) — 서버와 연결돼 있어요 (lib/friends.ts)
 *
 * - 맨 위에 내 친구 코드가 보여요. 옆의 복사 아이콘을 눌러 친구에게 보내 주면 돼요
 * - 친구 줄을 누르면 친구 상세 보기(app/friend/[id].tsx), 약속 줄을 누르면 일정 상세(app/schedule-detail.tsx)가 열려요
 * - "친구 추가": 친구 코드(RKK-XXXX)를 넣으면 바로 요청을 보내고, 닉네임을 넣으면 찾은 사람 중에서 골라요
 * - 친구는 상대가 요청을 수락해야 맺어져요. 받은 요청은 수락 / 거절, 보낸 요청은 취소할 수 있어요
 * - 친구 줄의 "같이 달리기"를 누르면 시트가 열려서 약속을 보내거나, 맨 아래에서 친구를 끊을 수 있어요
 * - 약속은 받은 사람이 수락 / 거절해요. 보낸 사람은 취소할 수 있어요
 *
 * 계정 없이 들어오면 로그인 안내만 보여요.
 */
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTabBarSpace } from '@/components/common/tab-bar-space';
import { CheckIcon, CopyIcon } from '@/components/common/icons';
import { useLoginGate } from '@/components/common/login-sheet';
import { RunningFriends } from '@/components/friend/running-friends';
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
import { useServerData } from '@/hooks/use-server-data';
import { errorMessage, hasToken } from '@/lib/api';
import { takeFriendNotice } from '@/lib/friend-profile';
import { inviteScheduleParams } from '@/lib/invite-schedule';
import {
  acceptFriendRequest,
  acceptRunInvite,
  cancelRunInvite,
  fetchFriendsScreen,
  rejectFriendRequest,
  rejectRunInvite,
  removeFriendship,
  searchMembers,
  sendFriendRequest,
  sendRunInvite,
  type Friend,
  type MemberProfile,
  type MemberSimple,
  type RunInvite,
} from '@/lib/friends';
import { formatWhen, isPast, nextRoundTime } from '@/utils/when';
import { serverPhotoUrl } from '@/lib/photos';

// 친구 코드 모양: RKK- 뒤에 영문 대문자 · 숫자 4~8자 (서버의 friendCode와 같은 모양)
const FRIEND_CODE = /^RKK-[A-Z0-9]{4,8}$/;

// 목표 페이스 고르기 (1km에 몇 초). 0은 "상관없어요" (보낼 때 null로 바꿔요)
const PACE_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: '상관없어요' },
  { value: 300, label: '5분대' },
  { value: 360, label: '6분대' },
  { value: 420, label: '7분대' },
];

export default function FriendsScreen() {
  const tabSpace = useTabBarSpace(); // 떠 있는 하단 탭 바에 가려지지 않게 아래에 비워 둘 높이
  const signedIn = hasToken();
  const gate = useLoginGate();
  const { data, loading, error, reload } = useServerData(fetchFriendsScreen, signedIn);
  const [addOpen, setAddOpen] = useState(false);
  const [selected, setSelected] = useState<Friend | null>(null); // 시트를 연 친구
  const [toast, setToast] = useState('');
  const [copied, setCopied] = useState(false); // 내 친구 코드를 방금 복사했는지 (아이콘을 잠깐 체크 표시로)

  // 친구 상세에서 친구를 끊거나 차단하고 돌아오면, 거기서 맡겨 둔 안내를 띄워요
  useFocusEffect(
    useCallback(() => {
      const notice = takeFriendNotice();
      if (notice) setToast(notice);
    }, []),
  );

  const copyMyCode = async (code: string) => {
    await Clipboard.setStringAsync(code);
    setCopied(true);
    setToast('친구 코드를 복사했어요');
    setTimeout(() => setCopied(false), 2000);
  };

  /** 서버에 무언가 바꾸고 → 안내를 띄우고 → 목록을 다시 받아요. 실패하면 서버가 준 이유를 보여 줘요 */
  const run = async (action: () => Promise<unknown>, done: string) => {
    try {
      await action();
      setToast(done);
      await reload();
      return true;
    } catch (e) {
      setToast(errorMessage(e));
      return false;
    }
  };

  if (!signedIn) {
    return (
      <View style={styles.screen}>
        <TabHeader title="친구와 러닝" />
        <View style={styles.content}>
          <EmptyState
            title="로그인이 필요해요"
            text={'로그인하면 친구를 추가하고\n같이 달리기 약속을 잡을 수 있어요.'}
            actionLabel="로그인하기"
            onAction={gate.check}
          />
        </View>
        {gate.sheet}
      </View>
    );
  }

  const friends = data?.friends ?? [];
  // 약속은 가까운 시간부터. 지난 약속은 맨 아래로 보내요
  const invites = [...(data?.invites ?? [])].sort((a, b) => {
    if (isPast(a.runAt) !== isPast(b.runAt)) return isPast(a.runAt) ? 1 : -1;
    return a.runAt - b.runAt;
  });

  return (
    <View style={styles.screen}>
      <TabHeader title="친구와 러닝" actionLabel="친구 추가" onAction={() => setAddOpen(true)} />

      <FlatList
        data={friends}
        keyExtractor={(f) => String(f.friendshipId)}
        contentContainerStyle={[styles.content, { paddingBottom: 40 + tabSpace }]}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator style={styles.loading} color={Palette.muted} />
          ) : error ? (
            <EmptyState title="친구 목록을 불러오지 못했어요" text={error} actionLabel="다시 시도" onAction={reload} />
          ) : (
            <EmptyState
              title="아직 친구가 없어요"
              text={'친구 코드나 닉네임으로 친구 요청을 보내 보세요.\n상대가 수락하면 같이 달리기 약속을 잡을 수 있어요.'}
              actionLabel="첫 친구 추가하기"
              onAction={() => setAddOpen(true)}
            />
          )
        }
        ListHeaderComponent={
          data ? (
            <View style={styles.inviteBlock}>
              {data.myCode ? (
                <View style={styles.myCode}>
                  <Text style={styles.myCodeLabel}>내 친구 코드</Text>
                  <View style={styles.myCodeRight}>
                    <Text style={styles.myCodeValue} selectable>
                      {data.myCode}
                    </Text>
                    <Pressable
                      style={styles.copyButton}
                      onPress={() => copyMyCode(data.myCode)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="내 친구 코드 복사">
                      {/* 복사하면 2초 동안 체크 표시로 바뀌어요 */}
                      {copied ? <CheckIcon color={Palette.ink} size={20} /> : <CopyIcon color={Palette.ink} size={20} />}
                    </Pressable>
                  </View>
                </View>
              ) : null}

              {/* 지금 달리는 중인 친구. 누르면 홈 지도의 그 친구 위치로 가요 (components/friend/running-friends.tsx) */}
              <RunningFriends />

              {data.received.length > 0 ? (
                <>
                  <SectionHeader title={`받은 친구 요청 ${data.received.length}개`} />
                  {data.received.map((r) => (
                    <View key={r.friendshipId} style={styles.friend}>
                      {/* 사진 · 이름 쪽을 누르면 요청을 보낸 사람 프로필 (app/member/[id].tsx) */}
                      <Pressable
                        style={styles.friendOpen}
                        onPress={() => router.push(`/member/${r.member.memberId}` as Href)}
                        accessibilityRole="button"
                        accessibilityLabel={`${r.member.nickname} 프로필 보기`}>
                        <Avatar member={r.member} />
                        <View style={styles.friendTexts}>
                          <Text style={styles.friendName}>{r.member.nickname}</Text>
                          <Text style={styles.friendCode}>친구 요청을 보냈어요</Text>
                        </View>
                      </Pressable>
                      <SmallButton
                        label="거절"
                        onPress={() => run(() => rejectFriendRequest(r.friendshipId), '요청을 거절했어요')}
                      />
                      <SmallButton
                        label="수락"
                        onPress={() => run(() => acceptFriendRequest(r.friendshipId), `${r.member.nickname} 님과 친구가 됐어요`)}
                      />
                    </View>
                  ))}
                </>
              ) : null}

              {data.sent.length > 0 ? (
                <>
                  <SectionHeader title="보낸 친구 요청" />
                  {data.sent.map((r) => (
                    <View key={r.friendshipId} style={styles.friend}>
                      <Pressable
                        style={styles.friendOpen}
                        onPress={() => router.push(`/member/${r.member.memberId}` as Href)}
                        accessibilityRole="button"
                        accessibilityLabel={`${r.member.nickname} 프로필 보기`}>
                        <Avatar member={r.member} />
                        <View style={styles.friendTexts}>
                          <Text style={styles.friendName}>{r.member.nickname}</Text>
                          <Text style={styles.friendCode}>수락을 기다리는 중</Text>
                        </View>
                      </Pressable>
                      <SmallButton
                        label="요청 취소"
                        onPress={() => run(() => removeFriendship(r.friendshipId), '친구 요청을 취소했어요')}
                      />
                    </View>
                  ))}
                </>
              ) : null}

              {friends.length > 0 || invites.length > 0 ? (
                <>
                  <SectionHeader title="같이 달리기 약속" />
                  {invites.length === 0 ? (
                    <Text style={styles.muted}>아직 잡은 약속이 없어요. 아래 친구 줄의 &quot;같이 달리기&quot;를 눌러 약속을 보내 보세요.</Text>
                  ) : (
                    invites.map((invite) => (
                      <InviteRow
                        key={invite.inviteId}
                        invite={invite}
                        onAccept={() => run(() => acceptRunInvite(invite.inviteId), '약속을 수락했어요')}
                        onReject={() => run(() => rejectRunInvite(invite.inviteId), '약속을 거절했어요')}
                        onCancel={() => run(() => cancelRunInvite(invite.inviteId), '약속을 취소했어요')}
                      />
                    ))
                  )}
                </>
              ) : null}

              {friends.length > 0 ? <SectionHeader title={`친구 ${friends.length}명`} /> : null}
            </View>
          ) : undefined
        }
        renderItem={({ item }) => (
          // 줄 전체를 버튼으로 만들면 안의 "같이 달리기" 버튼과 겹쳐서(버튼 안에 버튼) 웹에서 오류가 나요.
          // 그래서 사진 + 이름 쪽만 버튼(친구 상세 보기)이고, 오른쪽 버튼은 따로 시트를 열어요.
          // 친구 코드는 본인만 보는 값이라 친구 줄에는 안 보여 줘요
          <View style={styles.friend}>
            {/* as Href: 새 화면 주소는 npx expo start가 주소 목록을 다시 만들기 전까지 타입 검사가 몰라서 알려 줘요 */}
            <Pressable
              style={styles.friendOpen}
              onPress={() => router.push(`/friend/${item.friend.memberId}` as Href)}
              accessibilityRole="button"
              accessibilityLabel={`${item.friend.nickname} 프로필 보기`}>
              <Avatar member={item.friend} />
              <View style={styles.friendTexts}>
                <Text style={styles.friendName}>{item.friend.nickname}</Text>
                <Text style={styles.friendCode}>프로필 보기</Text>
              </View>
            </Pressable>
            <SmallButton label="같이 달리기" onPress={() => setSelected(item)} />
          </View>
        )}
      />

      {/* 친구 추가 */}
      <AddFriendSheet
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        onSent={(message) => {
          setToast(message);
          reload();
        }}
      />

      {/* "같이 달리기"를 누르면 열리는 시트: 약속 보내기 + 맨 아래 친구 끊기
          (시트를 닫고 바로 다른 팝업을 열면 iOS에서 안 뜰 때가 있어서, 한 시트 안에서 다 해요) */}
      <FriendSheet
        friend={selected}
        onClose={() => setSelected(null)}
        onInvite={(friend, invite) =>
          run(() => sendRunInvite({ inviteeId: friend.friend.memberId, ...invite }), `${friend.friend.nickname} 님에게 약속을 보냈어요`)
        }
        onRemove={(friend) => run(() => removeFriendship(friend.friendshipId), `${friend.friend.nickname} 님과 친구를 끊었어요`)}
      />

      {/* 안내가 떠 있는 탭 바 위에 보이게 그만큼 올려요 */}
      <Toast message={toast} onHide={() => setToast('')} bottom={12 + tabSpace} />
    </View>
  );
}

function paceLabel(sec: number) {
  return `${Math.floor(sec / 60)}분대`;
}

/** 프로필 사진. 사진이 없으면 닉네임 첫 글자를 보여 줘요 */
function Avatar({ member }: { member: MemberSimple }) {
  return (
    <View style={styles.avatar}>
      {member.profileImageUrl ? (
        <Image source={serverPhotoUrl(member.profileImageUrl)} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <Text style={styles.avatarText}>{member.nickname.slice(0, 1)}</Text>
      )}
    </View>
  );
}

// ───────────────────────── 약속 한 줄 ─────────────────────────

function InviteRow({ invite, onAccept, onReject, onCancel }: { invite: RunInvite; onAccept: () => void; onReject: () => void; onCancel: () => void }) {
  const past = isPast(invite.runAt);
  const accepted = invite.status === 'ACCEPTED';
  // 누가 보냈고 지금 어떤 상태인지
  const state = accepted ? '약속 확정' : invite.mine ? '답을 기다리는 중' : '약속을 받았어요';
  return (
    <View style={[styles.invite, past && styles.invitePast]}>
      {/* 글자 쪽을 누르면 일정 상세가 열려요 (내 정보 > 일정 > 다가오는 일정을 눌렀을 때와 같은 화면) */}
      <Pressable
        style={styles.inviteTexts}
        onPress={() => router.push({ pathname: '/schedule-detail', params: inviteScheduleParams(invite) })}
        accessibilityRole="button"
        accessibilityLabel="일정 상세 보기">
        <Text style={styles.inviteWhen}>{formatWhen(invite.runAt)}</Text>
        <Text style={styles.inviteDetail}>
          {invite.other.nickname} · {invite.meetingPlace || '장소 미정'}
          {invite.targetPaceSec ? ` · 1km ${paceLabel(invite.targetPaceSec)}` : ''}
        </Text>
        <Text style={styles.inviteState}>{past ? '지난 약속' : state}</Text>
      </Pressable>
      {past ? null : invite.mine ? (
        <SmallButton label="취소" onPress={onCancel} />
      ) : accepted ? null : (
        <View style={styles.inviteButtons}>
          <SmallButton label="거절" onPress={onReject} />
          <SmallButton label="수락" onPress={onAccept} />
        </View>
      )}
    </View>
  );
}

// ───────────────────────── 친구 추가 시트 ─────────────────────────

function AddFriendSheet({ visible, onClose, onSent }: { visible: boolean; onClose: () => void; onSent: (message: string) => void }) {
  const [text, setText] = useState('');
  const [found, setFound] = useState<MemberProfile[] | null>(null); // 닉네임으로 찾은 사람들. null이면 아직 안 찾음
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const value = text.trim();
  const isCode = FRIEND_CODE.test(value.toUpperCase());

  const close = () => {
    setText('');
    setFound(null);
    setError('');
    onClose();
  };

  // 요청 보내기. 성공하면 시트를 닫고 안내를 띄워요. 안내에는 상대 코드나 이름을 넣지 않아요 (친구 코드는 본인만 보는 값)
  const send = async (target: { friendCode: string } | { memberId: number }) => {
    setBusy(true);
    try {
      await sendFriendRequest(target);
      onSent('친구 요청을 보냈어요');
      close();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    setError('');
    if (isCode) return send({ friendCode: value.toUpperCase() });
    if (value.length < 2) return setError('친구 코드나 닉네임(2자 이상)을 입력해 주세요');
    setBusy(true);
    try {
      const list = await searchMembers(value);
      setFound(list);
      if (list.length === 0) setError('그 닉네임을 쓰는 사람을 찾지 못했어요');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormSheet
      visible={visible}
      onClose={close}
      title="친구 추가"
      subtitle="상대가 요청을 수락하면 친구가 돼요"
      footer={<PrimaryButton label={isCode ? '요청 보내기' : '찾기'} onPress={submit} disabled={value.length === 0 || busy} />}>
      <Field
        label="친구 코드 또는 닉네임"
        value={text}
        onChangeText={(t) => {
          setText(t);
          setFound(null);
          setError('');
        }}
        placeholder="RKK-1234 또는 닉네임"
        autoCapitalize="none"
        maxLength={12}
        error={error}
        hint="친구 코드는 친구의 이 화면 맨 위에 적혀 있어요"
      />
      {found?.map((m) => (
        <View key={m.memberId} style={styles.friend}>
          <Avatar member={m} />
          <View style={styles.friendTexts}>
            <Text style={styles.friendName}>{m.nickname}</Text>
          </View>
          <SmallButton label="요청 보내기" onPress={() => send({ memberId: m.memberId })} />
        </View>
      ))}
    </FormSheet>
  );
}

// ───────────────────────── 친구 시트 (같이 달리기 약속 · 친구 끊기) ─────────────────────────

type InviteInput = { runAt: number; meetingPlace: string; targetPaceSec: number | null };

type FriendSheetProps = {
  friend: Friend | null;
  onClose: () => void;
  onInvite: (friend: Friend, invite: InviteInput) => Promise<boolean>;
  onRemove: (friend: Friend) => Promise<boolean>;
};

function FriendSheet({ friend, onClose, onInvite, onRemove }: FriendSheetProps) {
  return (
    <FormSheet
      visible={friend !== null}
      onClose={onClose}
      title={friend ? `${friend.friend.nickname} 님과 같이 달리기` : ''}
      subtitle="언제, 어디서 만날지 정해서 보내요">
      {/* key: 다른 친구로 열 때마다 입력칸을 새로 만들어서 이전 값이 남지 않게 해요 */}
      {friend ? (
        <FriendForm
          key={friend.friendshipId}
          friend={friend}
          // 성공했을 때만 시트를 닫아요. 실패하면 안내를 보고 다시 고칠 수 있게 열어 둬요
          onInvite={async (invite) => (await onInvite(friend, invite)) && onClose()}
          onRemove={async () => (await onRemove(friend)) && onClose()}
        />
      ) : null}
    </FormSheet>
  );
}

function FriendForm({ friend, onInvite, onRemove }: { friend: Friend; onInvite: (invite: InviteInput) => void; onRemove: () => void }) {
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
        label="약속 보내기"
        disabled={past}
        onPress={() => onInvite({ runAt, meetingPlace: place.trim(), targetPaceSec: pace || null })}
      />

      {/* 친구 끊기: 실수로 누르지 않게 한 번 더 확인해요 */}
      <View style={styles.removeArea}>
        {confirmRemove ? (
          <>
            <Text style={styles.muted}>{friend.friend.nickname} 님과 친구를 끊어요. 다시 친구가 되려면 요청을 새로 보내야 해요.</Text>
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
  loading: {
    marginTop: 60,
  },
  myCode: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  myCodeLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.muted,
  },
  myCodeValue: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: Palette.ink,
  },
  myCodeRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  copyButton: {
    padding: 4,
  },
  friendOpen: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  inviteState: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '700',
    color: Palette.hint,
  },
  inviteButtons: {
    flexDirection: 'row',
    gap: 6,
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
    overflow: 'hidden',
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
