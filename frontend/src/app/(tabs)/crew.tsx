/**
 * 크루 (탭)
 *
 * 처음에는 크루가 없는 빈 화면이에요. "크루 만들기"로 직접 입력한 크루만 보여요.
 * 크루를 만들면 (만든 사람 = 크루장)
 * - 맨 위 검정 칸: 크루 이름, 지역, 가입 방식, 인원, 소개, 태그. "정보 수정"으로 다시 고칠 수 있어요
 * - 다가오는 모임: 모임을 추가하고, 모임마다 참석 / 불참을 골라요. 지난 모임은 아래로 내려가 흐려져요
 * - 공지: 공지를 쓰고 지울 수 있어요. 최근에 쓴 공지가 위에 와요
 * - 맨 아래 "크루 해체하기"를 두 번 누르면 크루와 모임 · 공지가 모두 지워져요
 *
 * 다른 크루 둘러보기 · 가입 신청은 서버에 있는 다른 사람의 크루가 필요해서, 백엔드를 붙일 때 만들어요.
 * 데이터는 hooks/use-local-data.tsx에 있어요.
 */
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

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
import { useLocalData, type Crew, type JoinType, type Meetup } from '@/hooks/use-local-data';
import { formatAgo, formatClock, isPast, nextRoundTime, WEEK_DAYS } from '@/utils/when';

const JOIN_OPTIONS: { value: JoinType; label: string }[] = [
  { value: 'AUTO', label: '바로 가입' },
  { value: 'APPROVAL', label: '크루장 승인 후 가입' },
];

const CAPACITY_OPTIONS = [10, 20, 30, 50, 100].map((n) => ({ value: n, label: `${n}명` }));

const MAX_TAGS = 5;

export default function CrewScreen() {
  const { crew, meetups, notices, setAttendance, removeMeetup, removeNotice, deleteCrew } = useLocalData();
  const [crewSheet, setCrewSheet] = useState(false); // 크루 만들기 / 정보 수정 시트
  const [meetupSheet, setMeetupSheet] = useState(false);
  const [noticeSheet, setNoticeSheet] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [toast, setToast] = useState('');

  // 다가오는 모임은 가까운 순서, 지난 모임은 그 아래에 최근 순서
  const upcoming = meetups.filter((m) => !isPast(m.meetAt)).sort((a, b) => a.meetAt - b.meetAt);
  const past = meetups.filter((m) => isPast(m.meetAt)).sort((a, b) => b.meetAt - a.meetAt);

  return (
    <View style={styles.screen}>
      <TabHeader title="크루" />

      <ScrollView contentContainerStyle={styles.content}>
        {crew === null ? (
          <EmptyState
            title="아직 크루가 없어요"
            text={'함께 달릴 크루를 만들어 보세요.\n크루장이 되어 모임과 공지를 관리해요.'}
            actionLabel="크루 만들기"
            onAction={() => setCrewSheet(true)}
          />
        ) : (
          <>
            <CrewBanner crew={crew} onEdit={() => setCrewSheet(true)} />

            <SectionHeader title="다가오는 모임" actionLabel="모임 추가" onAction={() => setMeetupSheet(true)} />
            {upcoming.length === 0 ? (
              <Text style={styles.muted}>잡힌 모임이 없어요. 모임을 추가하면 날짜순으로 보여요.</Text>
            ) : (
              upcoming.map((m) => (
                <MeetupRow key={m.id} meetup={m} onAttend={(v) => setAttendance(m.id, v)} onRemove={() => removeMeetup(m.id)} />
              ))
            )}
            {past.length > 0 ? (
              <>
                <Text style={styles.subLabel}>지난 모임</Text>
                {past.map((m) => (
                  <MeetupRow key={m.id} meetup={m} onRemove={() => removeMeetup(m.id)} />
                ))}
              </>
            ) : null}

            <SectionHeader title="공지" actionLabel="공지 쓰기" onAction={() => setNoticeSheet(true)} />
            {notices.length === 0 ? (
              <Text style={styles.muted}>아직 공지가 없어요. 모임 규칙을 남겨 보세요.</Text>
            ) : (
              notices.map((n) => (
                <View key={n.id} style={styles.notice}>
                  <Text style={styles.noticeText}>{n.content}</Text>
                  <View style={styles.noticeFoot}>
                    <Text style={styles.noticeDate}>{formatAgo(n.createdAt)}</Text>
                    <Pressable onPress={() => removeNotice(n.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel="공지 지우기">
                      <Text style={styles.noticeDelete}>지우기</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}

            {/* 크루 해체: 실수로 누르지 않게 한 번 더 확인해요 */}
            <View style={styles.dangerArea}>
              {confirmDelete ? (
                <>
                  <Text style={styles.muted}>크루를 해체하면 모임과 공지도 모두 사라지고 되돌릴 수 없어요.</Text>
                  <View style={styles.dangerButtons}>
                    <SmallButton label="그대로 두기" onPress={() => setConfirmDelete(false)} />
                    <SmallButton
                      label="해체하기"
                      tone="danger"
                      onPress={() => {
                        deleteCrew();
                        setConfirmDelete(false);
                        setToast('크루를 해체했어요');
                      }}
                    />
                  </View>
                </>
              ) : (
                <Pressable onPress={() => setConfirmDelete(true)} hitSlop={8} accessibilityRole="button">
                  <Text style={styles.dangerText}>크루 해체하기</Text>
                </Pressable>
              )}
            </View>
          </>
        )}
      </ScrollView>

      <CrewSheet
        visible={crewSheet}
        crew={crew}
        onClose={() => setCrewSheet(false)}
        onSaved={(isNew) => setToast(isNew ? '크루를 만들었어요' : '크루 정보를 고쳤어요')}
      />
      <MeetupSheet visible={meetupSheet} onClose={() => setMeetupSheet(false)} onSaved={() => setToast('모임을 추가했어요')} />
      <NoticeSheet visible={noticeSheet} onClose={() => setNoticeSheet(false)} onSaved={() => setToast('공지를 올렸어요')} />

      <Toast message={toast} onHide={() => setToast('')} />
    </View>
  );
}

// ───────────────────────── 크루 정보 (맨 위 검정 칸) ─────────────────────────

function CrewBanner({ crew, onEdit }: { crew: Crew; onEdit: () => void }) {
  return (
    <View style={styles.banner}>
      <View style={styles.bannerTop}>
        <View style={styles.bannerTitle}>
          <Text style={styles.crewName}>{crew.name}</Text>
          <Text style={styles.crewMeta}>
            {crew.region} · {crew.joinType === 'AUTO' ? '바로 가입' : '승인 후 가입'}
          </Text>
        </View>
        <Pressable style={styles.editButton} onPress={onEdit} accessibilityRole="button">
          <Text style={styles.editText}>정보 수정</Text>
        </Pressable>
      </View>

      {/* 인원: 지금은 크루장(나) 한 명. 가입 기능이 생기면 서버의 멤버 수로 바꿔요 */}
      <View style={styles.memberRow}>
        <Text style={styles.memberCount}>1</Text>
        <Text style={styles.memberCapacity}>/ {crew.capacity}명</Text>
        <Text style={styles.memberRole}>나는 크루장</Text>
      </View>

      {crew.description ? <Text style={styles.description}>{crew.description}</Text> : null}
      {crew.tags.length > 0 ? <Text style={styles.tags}>{crew.tags.map((t) => `#${t}`).join('  ')}</Text> : null}
    </View>
  );
}

// ───────────────────────── 모임 한 줄 ─────────────────────────

function MeetupRow({ meetup, onAttend, onRemove }: { meetup: Meetup; onAttend?: (v: boolean) => void; onRemove: () => void }) {
  const d = new Date(meetup.meetAt);
  const ended = !onAttend; // 참석을 고를 수 없으면 지난 모임
  return (
    <View style={[styles.meetup, ended && styles.meetupEnded]}>
      {/* 왼쪽 날짜: 달력처럼 일(숫자)을 크게 */}
      <View style={styles.dateBlock}>
        <Text style={styles.dateMonth}>{d.getMonth() + 1}월</Text>
        <Text style={styles.dateDay}>{d.getDate()}</Text>
      </View>
      <View style={styles.meetupBody}>
        <Text style={styles.meetupTitle}>{meetup.title}</Text>
        <Text style={styles.meetupDetail}>
          {WEEK_DAYS[d.getDay()]}요일 {formatClock(meetup.meetAt)} · {meetup.place || '장소 미정'}
        </Text>
        {onAttend ? (
          <View style={styles.attendRow}>
            <AttendButton label="참석" active={meetup.attending === true} onPress={() => onAttend(true)} />
            <AttendButton label="불참" active={meetup.attending === false} onPress={() => onAttend(false)} />
            <Pressable onPress={onRemove} hitSlop={10} style={styles.meetupDelete} accessibilityRole="button" accessibilityLabel="모임 지우기">
              <Text style={styles.noticeDelete}>지우기</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.attendRow}>
            <Text style={styles.endedText}>
              {meetup.attending === true ? '참석함' : meetup.attending === false ? '불참함' : '응답 안 함'}
            </Text>
            <Pressable onPress={onRemove} hitSlop={10} style={styles.meetupDelete} accessibilityRole="button" accessibilityLabel="모임 지우기">
              <Text style={styles.noticeDelete}>지우기</Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

function AttendButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      style={[styles.attend, active && styles.attendActive]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}>
      <Text style={[styles.attendText, active && styles.attendTextActive]}>{label}</Text>
    </Pressable>
  );
}

// ───────────────────────── 크루 만들기 / 정보 수정 시트 ─────────────────────────

function CrewSheet({
  visible,
  crew,
  onClose,
  onSaved,
}: {
  visible: boolean;
  crew: Crew | null;
  onClose: () => void;
  onSaved: (isNew: boolean) => void;
}) {
  return (
    <FormSheet
      visible={visible}
      onClose={onClose}
      title={crew ? '크루 정보 수정' : '크루 만들기'}
      subtitle={crew ? undefined : '만든 사람이 크루장이 돼요'}>
      {/* key: 열 때마다 지금 크루 값으로 입력칸을 새로 채워요 */}
      {visible ? (
        <CrewForm
          key={String(visible)}
          crew={crew}
          onDone={() => {
            onSaved(crew === null);
            onClose();
          }}
        />
      ) : null}
    </FormSheet>
  );
}

function CrewForm({ crew, onDone }: { crew: Crew | null; onDone: () => void }) {
  const { saveCrew } = useLocalData();
  const [name, setName] = useState(crew?.name ?? '');
  const [region, setRegion] = useState(crew?.region ?? '');
  const [description, setDescription] = useState(crew?.description ?? '');
  const [joinType, setJoinType] = useState<JoinType>(crew?.joinType ?? 'APPROVAL');
  const [capacity, setCapacity] = useState(crew?.capacity ?? 20);
  const [tagText, setTagText] = useState(crew?.tags.join(', ') ?? '');
  const [tried, setTried] = useState(false);

  // 쉼표로 나눠서 태그 목록으로 만들어요. 앞의 #은 떼고, 빈 칸과 같은 태그는 빼요
  const tags = [...new Set(tagText.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean))];

  const errors = {
    name: name.trim().length < 2 ? '크루 이름을 2자 이상 입력해 주세요' : '',
    region: region.trim().length === 0 ? '주로 달리는 지역을 입력해 주세요' : '',
    tags: tags.length > MAX_TAGS ? `태그는 ${MAX_TAGS}개까지 넣을 수 있어요` : '',
  };
  const hasError = Object.values(errors).some(Boolean);

  const submit = () => {
    setTried(true);
    if (hasError) return;
    saveCrew({ name: name.trim(), region: region.trim(), description: description.trim(), joinType, capacity, tags });
    onDone();
  };

  return (
    <>
      <Field label="크루 이름" value={name} onChangeText={setName} placeholder="2~20자" maxLength={20} error={tried ? errors.name : ''} />
      <Field label="활동 지역" value={region} onChangeText={setRegion} placeholder="예: 송파구 석촌호수" maxLength={30} error={tried ? errors.region : ''} />
      <Field
        label="소개"
        optional
        multiline
        value={description}
        onChangeText={setDescription}
        placeholder="어떤 사람들이 언제 모여 달리는지 적어 주세요"
        maxLength={200}
      />
      <Choice label="가입 방식" options={JOIN_OPTIONS} value={joinType} onChange={setJoinType} />
      <Choice label="정원 (크루장 포함)" options={CAPACITY_OPTIONS} value={capacity} onChange={setCapacity} />
      <Field
        label="태그"
        optional
        value={tagText}
        onChangeText={setTagText}
        placeholder="예: 초보환영, 주말아침"
        hint={`쉼표(,)로 나눠서 ${MAX_TAGS}개까지 넣을 수 있어요`}
        error={tried ? errors.tags : ''}
      />
      <PrimaryButton label={crew ? '저장' : '크루 만들기'} onPress={submit} />
    </>
  );
}

// ───────────────────────── 모임 추가 시트 ─────────────────────────

function MeetupSheet({ visible, onClose, onSaved }: { visible: boolean; onClose: () => void; onSaved: () => void }) {
  return (
    <FormSheet visible={visible} onClose={onClose} title="모임 추가" subtitle="크루원들이 참석 여부를 고를 수 있어요">
      {visible ? (
        <MeetupForm
          onDone={() => {
            onSaved();
            onClose();
          }}
        />
      ) : null}
    </FormSheet>
  );
}

function MeetupForm({ onDone }: { onDone: () => void }) {
  const { addMeetup } = useLocalData();
  const [title, setTitle] = useState('');
  const [meetAt, setMeetAt] = useState(nextRoundTime);
  const [place, setPlace] = useState('');
  const [tried, setTried] = useState(false);

  const titleError = title.trim().length < 2 ? '모임 이름을 2자 이상 입력해 주세요' : '';
  const pastError = isPast(meetAt) ? '이미 지난 시간이에요. 다른 시간을 골라 주세요' : '';

  return (
    <>
      <Field label="모임 이름" value={title} onChangeText={setTitle} placeholder="예: 토요일 아침 5km" maxLength={30} error={tried ? titleError : ''} />
      <WhenPicker label="모이는 시간" value={meetAt} onChange={setMeetAt} />
      {pastError ? <Text style={styles.warn}>{pastError}</Text> : null}
      <Field label="모이는 곳" optional value={place} onChangeText={setPlace} placeholder="예: 석촌호수 동호 입구" maxLength={30} />
      <PrimaryButton
        label="모임 추가"
        disabled={!!pastError}
        onPress={() => {
          setTried(true);
          if (titleError) return;
          addMeetup({ title: title.trim(), meetAt, place: place.trim() });
          onDone();
        }}
      />
    </>
  );
}

// ───────────────────────── 공지 쓰기 시트 ─────────────────────────

function NoticeSheet({ visible, onClose, onSaved }: { visible: boolean; onClose: () => void; onSaved: () => void }) {
  const { addNotice } = useLocalData();
  const [content, setContent] = useState('');

  const close = () => {
    setContent('');
    onClose();
  };

  return (
    <FormSheet
      visible={visible}
      onClose={close}
      title="공지 쓰기"
      footer={
        <PrimaryButton
          label="올리기"
          disabled={content.trim().length === 0}
          onPress={() => {
            addNotice(content.trim());
            onSaved();
            close();
          }}
        />
      }>
      <Field label="내용" multiline value={content} onChangeText={setContent} placeholder="크루원에게 알릴 내용을 적어 주세요" maxLength={300} />
    </FormSheet>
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
  muted: {
    fontSize: 14,
    lineHeight: 20,
    color: Palette.muted,
  },
  subLabel: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '700',
    color: Palette.hint,
  },
  banner: {
    gap: 14,
    padding: 18,
    borderRadius: 16,
    backgroundColor: Palette.ink,
  },
  bannerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  bannerTitle: {
    flex: 1,
    gap: 4,
  },
  crewName: {
    fontSize: 24,
    fontWeight: '900',
    color: Palette.surface,
  },
  crewMeta: {
    fontSize: 13,
    color: '#C9CBD1',
  },
  editButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#3A3D44',
  },
  editText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.surface,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  memberCount: {
    fontSize: 32,
    fontWeight: '800',
    color: Palette.accent,
  },
  memberCapacity: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.surface,
  },
  memberRole: {
    marginLeft: 'auto',
    fontSize: 13,
    color: '#C9CBD1',
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    color: Palette.surface,
  },
  tags: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.accent,
  },
  meetup: {
    flexDirection: 'row',
    gap: 14,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  meetupEnded: {
    opacity: 0.6,
  },
  dateBlock: {
    width: 44,
    alignItems: 'center',
  },
  dateMonth: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.muted,
  },
  dateDay: {
    fontSize: 26,
    fontWeight: '900',
    color: Palette.ink,
  },
  meetupBody: {
    flex: 1,
    gap: 3,
  },
  meetupTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
  meetupDetail: {
    fontSize: 13,
    color: Palette.muted,
  },
  attendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  attend: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: '#FFFFFF',
  },
  attendActive: {
    borderColor: Palette.ink,
    backgroundColor: Palette.ink,
  },
  attendText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.muted,
  },
  attendTextActive: {
    color: Palette.accent,
  },
  meetupDelete: {
    marginLeft: 'auto',
  },
  endedText: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.muted,
  },
  notice: {
    gap: 8,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  noticeText: {
    fontSize: 15,
    lineHeight: 22,
    color: Palette.ink,
  },
  noticeFoot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  noticeDate: {
    fontSize: 12,
    color: Palette.hint,
  },
  noticeDelete: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.hint,
  },
  dangerArea: {
    gap: 10,
    marginTop: 24,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  dangerButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  dangerText: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.alert,
  },
  warn: {
    marginTop: -10,
    fontSize: 13,
    color: Palette.alert,
  },
});
