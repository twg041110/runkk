/**
 * 크루 (탭) — 서버와 연결돼 있어요 (lib/crews.ts)
 *
 * 내 상태에 따라 세 가지 화면이 나와요.
 * 1. 크루가 없을 때: "크루 만들기"와, 지금 멤버를 모집하는 다른 사람의 크루 목록(가입하기). 줄을 누르면 그 크루 상세(app/crew/info.tsx?id=크루번호)
 *    - 남의 크루에 가입하려면 1km 이상 러닝 기록이 5번 필요해요 (서버 규칙). 모자라면 몇 번 남았는지 알려 줘요
 * 2. 가입 신청을 보내고 기다리는 중: 신청한 크루와 "신청 취소"
 * 3. 가입한 크루가 있을 때
 *    - 맨 위 검정 칸: 크루 이름, 지역, 가입 방식, 인원, 소개, 태그. 누르면 크루 상세(app/crew/info.tsx)
 *    - 다가오는 모임: 모임마다 참석 / 불참을 골라요. 모임 줄을 누르면 모임 상세(app/crew/meetup/[id].tsx)
 *    - 공지: 최근에 쓴 공지가 위에 와요. 글은 두 줄까지만 보이고, 누르면 공지 상세(app/crew/notice/[id].tsx)
 *    - 모임 · 공지 제목 줄의 화살표(> 접힘, ∨ 펼침)를 누르면 접었다 펴요. 접으면 가장 가까운 모임 · 가장 최근 공지 하나만 보여요 (처음엔 접혀 있어요)
 *    - 크루장만: 정보 수정, 가입 신청 승인 · 거절, 모임 추가, 공지 쓰기, 크루 해체. 모임 · 공지 지우기는 각 상세 화면에서 해요
 *    - 크루원: 크루 탈퇴
 *
 * 지난 모임은 서버가 주지 않아서 다가오는 모임만 보여요.
 * 계정 없이 들어오면 로그인 안내만 보여요.
 */
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTabBarSpace } from '@/components/common/tab-bar-space';
import { ChevronDownIcon, ChevronRightIcon } from '@/components/common/icons';
import { useLoginGate } from '@/components/common/login-sheet';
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
import { takeCrewNotice } from '@/lib/crew-detail';
import {
  addMeetup,
  addNotice,
  approveApplicant,
  disbandCrew,
  fetchCrewScreen,
  joinCrew,
  leaveCrew,
  rejectApplicant,
  saveCrew,
  setAttendance,
  type CrewDetail,
  type CrewForm as CrewFormValues,
  type CrewSummary,
  type JoinType,
  type Meetup,
} from '@/lib/crews';
import { formatAgo, formatClock, isPast, nextRoundTime, WEEK_DAYS } from '@/utils/when';

const JOIN_OPTIONS: { value: JoinType; label: string }[] = [
  { value: 'AUTO', label: '바로 가입' },
  { value: 'APPROVAL', label: '크루장 승인 후 가입' },
];

const CAPACITY_OPTIONS = [10, 20, 30, 50, 100].map((n) => ({ value: n, label: `${n}명` }));

const MAX_TAGS = 5;

/** 서버에 무언가 바꾸는 일. 성공하면 true (시트를 닫을지 정할 때 써요) */
type Run = (action: () => Promise<unknown>, done: string) => Promise<boolean>;

export default function CrewScreen() {
  const tabSpace = useTabBarSpace(); // 떠 있는 하단 탭 바에 가려지지 않게 아래에 비워 둘 높이
  const signedIn = hasToken();
  const gate = useLoginGate();
  const { data, loading, error, reload } = useServerData(fetchCrewScreen, signedIn);
  const [crewSheet, setCrewSheet] = useState(false); // 크루 만들기 / 정보 수정 시트
  const [meetupSheet, setMeetupSheet] = useState(false);
  const [noticeSheet, setNoticeSheet] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false); // 해체 · 탈퇴를 한 번 눌렀는지
  const [toast, setToast] = useState('');
  // 모임 · 공지 목록을 펼쳤는지. 처음엔 접혀 있어서 하나씩만 보여요
  const [meetupsOpen, setMeetupsOpen] = useState(false);
  const [noticesOpen, setNoticesOpen] = useState(false);

  // 상세 화면 열기. as Href: 새 화면 주소는 npx expo start가 주소 목록을 다시 만들기 전까지 타입 검사가 몰라서 알려 줘요
  const open = (path: string) => router.push(path as Href);

  // 상세 화면에서 무언가 하고 돌아오면(공지 지우기 · 크루 가입 등), 거기서 맡겨 둔 안내를 띄워요
  useFocusEffect(
    useCallback(() => {
      const notice = takeCrewNotice();
      if (notice) setToast(notice);
    }, []),
  );

  /** 서버에 무언가 바꾸고 → 안내를 띄우고 → 화면을 다시 받아요. 실패하면 서버가 준 이유를 보여 줘요 */
  const run: Run = async (action, done) => {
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
        <TabHeader title="크루" />
        <View style={styles.content}>
          <EmptyState
            title="로그인이 필요해요"
            text={'로그인하면 크루를 만들거나\n다른 크루에 가입할 수 있어요.'}
            actionLabel="로그인하기"
            onAction={gate.check}
          />
        </View>
        {gate.sheet}
      </View>
    );
  }

  const myCrew = data && data.state !== 'none' ? data.crew : null;
  const isLeader = myCrew?.iAmLeader ?? false;

  return (
    <View style={styles.screen}>
      <TabHeader title="크루" />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 40 + tabSpace }]}>
        {data === null ? (
          loading ? (
            <ActivityIndicator style={styles.loading} color={Palette.muted} />
          ) : (
            <EmptyState title="크루 정보를 불러오지 못했어요" text={error} actionLabel="다시 시도" onAction={reload} />
          )
        ) : data.state === 'none' ? (
          <>
            <EmptyState
              title="아직 크루가 없어요"
              text={'함께 달릴 크루를 만들거나,\n아래에서 마음에 드는 크루에 가입해 보세요.'}
              actionLabel="크루 만들기"
              onAction={() => setCrewSheet(true)}
            />
            <SectionHeader title="멤버를 모집하는 크루" />
            {!data.eligible ? (
              <Text style={styles.muted}>
                크루에 가입하려면 1km 이상 러닝 기록이 {data.required}번 필요해요. 지금 {data.runCount}번 달렸어요.
              </Text>
            ) : null}
            {data.crews.length === 0 ? (
              <Text style={styles.muted}>지금 모집 중인 크루가 없어요. 첫 크루를 만들어 보세요.</Text>
            ) : (
              data.crews.map((c) => (
                <CrewRow
                  key={c.crewId}
                  crew={c}
                  onOpen={() => open(`/crew/info?id=${c.crewId}`)}
                  onJoin={() => run(() => joinCrew(c.crewId), c.joinType === 'AUTO' ? `${c.name}에 가입했어요` : `${c.name}에 가입을 신청했어요`)}
                />
              ))
            )}
          </>
        ) : data.state === 'pending' ? (
          <>
            {/* 승인을 기다리는 동안에도 칸을 누르면 그 크루의 정보 · 멤버를 볼 수 있어요 */}
            <CrewBanner crew={data.crew} onOpen={() => open('/crew/info')} />
            <Text style={styles.muted}>가입 신청을 보냈어요. 크루장이 승인하면 모임과 공지를 볼 수 있어요.</Text>
            <View style={styles.dangerButtons}>
              <SmallButton
                label="신청 취소"
                tone="danger"
                onPress={() => run(() => leaveCrew(data.crew.crew.crewId), '가입 신청을 취소했어요')}
              />
            </View>
          </>
        ) : (
          <>
            <CrewBanner crew={data.crew} onOpen={() => open('/crew/info')} onEdit={isLeader ? () => setCrewSheet(true) : undefined} />

            {/* 가입 신청: 크루장에게만, 신청이 있을 때만 보여요 */}
            {data.applicants.length > 0 ? (
              <>
                <SectionHeader title={`가입 신청 ${data.applicants.length}명`} />
                {data.applicants.map((a) => (
                  <View key={a.crewMemberId} style={styles.applicant}>
                    <Text style={styles.applicantName}>{a.member.nickname}</Text>
                    <SmallButton
                      label="거절"
                      onPress={() => run(() => rejectApplicant(data.crew.crew.crewId, a.crewMemberId), '신청을 거절했어요')}
                    />
                    <SmallButton
                      label="승인"
                      onPress={() => run(() => approveApplicant(data.crew.crew.crewId, a.crewMemberId), `${a.member.nickname} 님이 크루원이 됐어요`)}
                    />
                  </View>
                ))}
              </>
            ) : null}

            <FoldHeader
              title="다가오는 모임"
              count={data.meetups.length}
              open={meetupsOpen}
              onToggle={() => setMeetupsOpen((v) => !v)}
              actionLabel={isLeader ? '모임 추가' : undefined}
              onAction={() => setMeetupSheet(true)}
            />
            {data.meetups.length === 0 ? (
              <Text style={styles.muted}>
                {isLeader ? '잡힌 모임이 없어요. 모임을 추가하면 날짜순으로 보여요.' : '잡힌 모임이 없어요. 크루장이 모임을 만들면 여기에 보여요.'}
              </Text>
            ) : (
              // 가까운 모임부터. 접혀 있으면 가장 가까운 모임 하나만 보여요
              [...data.meetups]
                .sort((a, b) => a.meetAt - b.meetAt)
                .slice(0, meetupsOpen ? undefined : 1)
                .map((m) => (
                  <MeetupRow
                    key={m.meetupId}
                    meetup={m}
                    onOpen={() => open(`/crew/meetup/${m.meetupId}`)}
                    onAttend={(v) => run(() => setAttendance(m.meetupId, v), v ? '참석으로 표시했어요' : '불참으로 표시했어요')}
                  />
                ))
            )}

            <FoldHeader
              title="공지"
              count={data.notices.length}
              open={noticesOpen}
              onToggle={() => setNoticesOpen((v) => !v)}
              actionLabel={isLeader ? '공지 쓰기' : undefined}
              onAction={() => setNoticeSheet(true)}
            />
            {data.notices.length === 0 ? (
              <Text style={styles.muted}>{isLeader ? '아직 공지가 없어요. 모임 규칙을 남겨 보세요.' : '아직 공지가 없어요.'}</Text>
            ) : (
              // 최근 공지부터. 접혀 있으면 가장 최근 공지 하나만 보여요. 칸을 누르면 공지 상세(지우기도 거기서 해요)
              [...data.notices]
                .sort((a, b) => b.createdAt - a.createdAt)
                .slice(0, noticesOpen ? undefined : 1)
                .map((n) => (
                  <Pressable
                    key={n.noticeId}
                    style={styles.notice}
                    onPress={() => open(`/crew/notice/${n.noticeId}`)}
                    accessibilityLabel={`공지 ${n.title} 자세히 보기`}>
                    <Text style={styles.noticeTitle}>{n.title}</Text>
                    <Text style={styles.noticeText} numberOfLines={2}>
                      {n.content}
                    </Text>
                    <Text style={styles.noticeDate}>{formatAgo(n.createdAt)}</Text>
                  </Pressable>
                ))
            )}

            {/* 크루 해체(크루장) / 탈퇴(크루원): 실수로 누르지 않게 한 번 더 확인해요 */}
            <View style={styles.dangerArea}>
              {confirmLeave ? (
                <>
                  <Text style={styles.muted}>
                    {isLeader ? '크루를 해체하면 모임과 공지도 모두 사라지고 되돌릴 수 없어요.' : '크루를 탈퇴하면 모임과 공지를 볼 수 없어요.'}
                  </Text>
                  <View style={styles.dangerButtons}>
                    <SmallButton label="그대로 두기" onPress={() => setConfirmLeave(false)} />
                    <SmallButton
                      label={isLeader ? '해체하기' : '탈퇴하기'}
                      tone="danger"
                      onPress={async () => {
                        const id = data.crew.crew.crewId;
                        const ok = isLeader
                          ? await run(() => disbandCrew(id), '크루를 해체했어요')
                          : await run(() => leaveCrew(id), '크루를 탈퇴했어요');
                        if (ok) setConfirmLeave(false);
                      }}
                    />
                  </View>
                </>
              ) : (
                <Pressable onPress={() => setConfirmLeave(true)} hitSlop={8} accessibilityRole="button">
                  <Text style={styles.dangerText}>{isLeader ? '크루 해체하기' : '크루 탈퇴하기'}</Text>
                </Pressable>
              )}
            </View>
          </>
        )}
      </ScrollView>

      <CrewSheet
        visible={crewSheet}
        crew={data?.state === 'joined' ? data.crew : null}
        onClose={() => setCrewSheet(false)}
        run={run}
      />
      {myCrew ? (
        <>
          <MeetupSheet visible={meetupSheet} crewId={myCrew.crew.crewId} onClose={() => setMeetupSheet(false)} run={run} />
          <NoticeSheet visible={noticeSheet} crewId={myCrew.crew.crewId} onClose={() => setNoticeSheet(false)} run={run} />
        </>
      ) : null}

      {/* 안내가 떠 있는 탭 바 위에 보이게 그만큼 올려요 */}
      <Toast message={toast} onHide={() => setToast('')} bottom={12 + tabSpace} />
    </View>
  );
}

// ───────────────────────── 크루 정보 (맨 위 검정 칸) ─────────────────────────

function joinLabel(joinType: JoinType) {
  return joinType === 'AUTO' ? '바로 가입' : '승인 후 가입';
}

function CrewBanner({ crew: detail, onOpen, onEdit }: { crew: CrewDetail; onOpen?: () => void; onEdit?: () => void }) {
  const crew = detail.crew;
  return (
    // 칸을 누르면 크루 상세. 안쪽 "정보 수정"은 따로 눌려요. onOpen이 없으면 안 눌려요
    <Pressable style={styles.banner} onPress={onOpen} disabled={!onOpen} accessibilityLabel={`${crew.name} 크루 정보 보기`}>
      <View style={styles.bannerTop}>
        <View style={styles.bannerTitle}>
          <Text style={styles.crewName}>{crew.name}</Text>
          <Text style={styles.crewMeta}>
            {[crew.region, joinLabel(crew.joinType)].filter(Boolean).join(' · ')}
          </Text>
        </View>
        {onEdit ? (
          <Pressable style={styles.editButton} onPress={onEdit} accessibilityRole="button">
            <Text style={styles.editText}>정보 수정</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.memberRow}>
        <Text style={styles.memberCount}>{crew.memberCount}</Text>
        <Text style={styles.memberCapacity}>/ {crew.maxMembers}명</Text>
        <Text style={styles.memberRole}>{detail.iAmLeader ? '나는 크루장' : `크루장 ${detail.leader?.nickname ?? ''}`}</Text>
      </View>

      {crew.intro ? <Text style={styles.description}>{crew.intro}</Text> : null}
      {crew.tags.length > 0 ? <Text style={styles.tags}>{crew.tags.map((t) => `#${t}`).join('  ')}</Text> : null}
    </Pressable>
  );
}

// ───────────────────────── 접었다 펴는 제목 줄 ─────────────────────────

/**
 * 목록 제목 줄 + 접기 / 펼치기. 왼쪽 화살표가 > 이면 접힌 것(하나만 보임), ∨ 이면 펼친 것(전부 보임)
 * 목록이 하나 이하면 접을 것이 없어서 화살표 없이 제목만 보여요. 오른쪽 글자 버튼(모임 추가 등)은 따로 눌려요
 */
function FoldHeader({
  title,
  count,
  open,
  onToggle,
  actionLabel,
  onAction,
}: {
  title: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const canFold = count > 1;
  return (
    <View style={styles.foldHeader}>
      <Pressable
        style={styles.foldTitle}
        onPress={onToggle}
        disabled={!canFold}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title} ${count}개 ${open ? '접기' : '펼치기'}`}>
        {canFold ? open ? <ChevronDownIcon color={Palette.ink} size={18} /> : <ChevronRightIcon color={Palette.ink} size={18} /> : null}
        <Text style={styles.foldText}>{title}</Text>
        {count > 0 ? <Text style={styles.foldCount}>{count}</Text> : null}
        {canFold && !open ? <Text style={styles.foldMore}>· {count - 1}개 더 있어요</Text> : null}
      </Pressable>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button">
          <Text style={styles.foldAction}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// ───────────────────────── 둘러보는 크루 한 줄 ─────────────────────────

function CrewRow({ crew, onOpen, onJoin }: { crew: CrewSummary; onOpen: () => void; onJoin: () => void }) {
  const full = crew.memberCount >= crew.maxMembers;
  return (
    // 줄을 누르면 크루 상세(멤버 · 모이는 때 등). 오른쪽 가입 버튼은 따로 눌려요
    <Pressable style={styles.crewRow} onPress={onOpen} accessibilityLabel={`${crew.name} 크루 자세히 보기`}>
      <View style={styles.meetupBody}>
        <Text style={styles.meetupTitle}>{crew.name}</Text>
        <Text style={styles.meetupDetail}>
          {[crew.region, `${crew.memberCount} / ${crew.maxMembers}명`, joinLabel(crew.joinType)].filter(Boolean).join(' · ')}
        </Text>
        {crew.intro ? (
          <Text style={styles.crewRowIntro} numberOfLines={2}>
            {crew.intro}
          </Text>
        ) : null}
        {crew.tags.length > 0 ? <Text style={styles.crewRowTags}>{crew.tags.map((t) => `#${t}`).join('  ')}</Text> : null}
      </View>
      {full ? <Text style={styles.endedText}>정원 마감</Text> : <SmallButton label={crew.joinType === 'AUTO' ? '가입' : '가입 신청'} onPress={onJoin} />}
    </Pressable>
  );
}

// ───────────────────────── 모임 한 줄 ─────────────────────────

function MeetupRow({ meetup, onOpen, onAttend }: { meetup: Meetup; onOpen: () => void; onAttend: (v: boolean) => void }) {
  const d = new Date(meetup.meetAt);
  return (
    // 줄을 누르면 모임 상세. 안쪽 참석 / 불참 버튼은 따로 눌려요
    <Pressable style={styles.meetup} onPress={onOpen} accessibilityLabel={`${meetup.title} 모임 자세히 보기`}>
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
        <View style={styles.attendRow}>
          <AttendButton label="참석" active={meetup.attending === true} onPress={() => onAttend(true)} />
          <AttendButton label="불참" active={meetup.attending === false} onPress={() => onAttend(false)} />
          <Text style={[styles.endedText, styles.meetupDelete]}>{meetup.attendingCount}명 참석</Text>
        </View>
      </View>
    </Pressable>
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

function CrewSheet({ visible, crew, onClose, run }: { visible: boolean; crew: CrewDetail | null; onClose: () => void; run: Run }) {
  return (
    <FormSheet
      visible={visible}
      onClose={onClose}
      title={crew ? '크루 정보 수정' : '크루 만들기'}
      subtitle={crew ? undefined : '만든 사람이 크루장이 돼요'}>
      {/* 열 때마다 지금 크루 값으로 입력칸을 새로 채워요 */}
      {visible ? (
        <CrewForm
          crew={crew}
          // 성공했을 때만 시트를 닫아요 (같은 이름의 크루가 있으면 서버가 거절해요)
          onSubmit={async (form) => (await run(() => saveCrew(form, crew ?? undefined), crew ? '크루 정보를 고쳤어요' : '크루를 만들었어요')) && onClose()}
        />
      ) : null}
    </FormSheet>
  );
}

function CrewForm({ crew, onSubmit }: { crew: CrewDetail | null; onSubmit: (form: CrewFormValues) => void }) {
  const [name, setName] = useState(crew?.crew.name ?? '');
  const [region, setRegion] = useState(crew?.crew.region ?? '');
  const [description, setDescription] = useState(crew?.crew.intro ?? '');
  const [joinType, setJoinType] = useState<JoinType>(crew?.crew.joinType ?? 'APPROVAL');
  const [capacity, setCapacity] = useState(crew?.crew.maxMembers ?? 20);
  const [tagText, setTagText] = useState(crew?.crew.tags.join(', ') ?? '');
  const [tried, setTried] = useState(false);

  // 쉼표로 나눠서 태그 목록으로 만들어요. 앞의 #은 떼고, 빈 칸과 같은 태그는 빼요
  const tags = [...new Set(tagText.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean))];

  const errors = {
    name: name.trim().length < 2 ? '크루 이름을 2자 이상 입력해 주세요' : '',
    region: region.trim().length === 0 ? '주로 달리는 지역을 입력해 주세요' : '',
    tags: tags.length > MAX_TAGS ? `태그는 ${MAX_TAGS}개까지 넣을 수 있어요` : tags.some((t) => t.length > 20) ? '태그 하나는 20자까지 쓸 수 있어요' : '',
  };
  const hasError = Object.values(errors).some(Boolean);

  const submit = () => {
    setTried(true);
    if (hasError) return;
    onSubmit({ name: name.trim(), region: region.trim(), intro: description.trim(), joinType, maxMembers: capacity, tags });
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

// ───────────────────────── 모임 추가 시트 (크루장) ─────────────────────────

function MeetupSheet({ visible, crewId, onClose, run }: { visible: boolean; crewId: number; onClose: () => void; run: Run }) {
  return (
    <FormSheet visible={visible} onClose={onClose} title="모임 추가" subtitle="크루원들이 참석 여부를 고를 수 있어요">
      {visible ? (
        <MeetupForm onSubmit={async (meetup) => (await run(() => addMeetup(crewId, meetup), '모임을 추가했어요')) && onClose()} />
      ) : null}
    </FormSheet>
  );
}

function MeetupForm({ onSubmit }: { onSubmit: (meetup: { title: string; meetAt: number; place: string }) => void }) {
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
          onSubmit({ title: title.trim(), meetAt, place: place.trim() });
        }}
      />
    </>
  );
}

// ───────────────────────── 공지 쓰기 시트 (크루장) ─────────────────────────

function NoticeSheet({ visible, crewId, onClose, run }: { visible: boolean; crewId: number; onClose: () => void; run: Run }) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const close = () => {
    setTitle('');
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
          disabled={title.trim().length === 0 || content.trim().length === 0}
          onPress={async () => (await run(() => addNotice(crewId, title.trim(), content.trim()), '공지를 올렸어요')) && close()}
        />
      }>
      <Field label="제목" value={title} onChangeText={setTitle} placeholder="예: 이번 주 모임 장소 변경" maxLength={40} />
      <Field label="내용" multiline value={content} onChangeText={setContent} placeholder="크루원에게 알릴 내용을 적어 주세요" maxLength={300} />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  foldHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  foldTitle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  foldText: {
    fontSize: 17,
    fontWeight: '800',
    color: Palette.ink,
  },
  foldCount: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.muted,
  },
  foldMore: {
    fontSize: 13,
    color: Palette.hint,
  },
  foldAction: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.muted,
    textDecorationLine: 'underline',
  },
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    gap: 10,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  loading: {
    marginTop: 60,
  },
  applicant: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  applicantName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  crewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  crewRowIntro: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 19,
    color: Palette.ink,
  },
  crewRowTags: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '600',
    color: Palette.muted,
  },
  noticeTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  muted: {
    fontSize: 14,
    lineHeight: 20,
    color: Palette.muted,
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
  noticeDate: {
    fontSize: 12,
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
