/**
 * 크루장이 모임 · 공지를 고치는 시트 (모임 상세 · 공지 상세가 써요)
 *
 * 입력칸은 크루 탭의 "모임 추가" · "공지 쓰기" 시트와 같고, 지금 값이 미리 채워져 있어요.
 * onSave가 true를 돌려주면(저장 성공) 시트를 닫아요.
 */
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Field, FormSheet, PrimaryButton, WhenPicker } from '@/components/form/form-parts';
import { Palette } from '@/constants/theme';
import type { CrewNotice, Meetup } from '@/lib/crews';
import { isPast } from '@/utils/when';

type MeetupValues = { title: string; meetAt: number; place: string };

export function MeetupEditSheet({
  visible,
  meetup,
  onClose,
  onSave,
}: {
  visible: boolean;
  meetup: Meetup;
  onClose: () => void;
  onSave: (values: MeetupValues) => Promise<boolean>;
}) {
  return (
    <FormSheet visible={visible} onClose={onClose} title="모임 고치기" subtitle="참석 표시는 그대로 남아요">
      {/* 열 때마다 지금 모임 값으로 입력칸을 새로 채워요 */}
      {visible ? <MeetupEditForm meetup={meetup} onSubmit={async (v) => (await onSave(v)) && onClose()} /> : null}
    </FormSheet>
  );
}

function MeetupEditForm({ meetup, onSubmit }: { meetup: Meetup; onSubmit: (values: MeetupValues) => void }) {
  const [title, setTitle] = useState(meetup.title);
  const [meetAt, setMeetAt] = useState(meetup.meetAt);
  const [place, setPlace] = useState(meetup.place);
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
        label="저장"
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

export function NoticeEditSheet({
  visible,
  notice,
  onClose,
  onSave,
}: {
  visible: boolean;
  notice: CrewNotice;
  onClose: () => void;
  onSave: (title: string, content: string) => Promise<boolean>;
}) {
  return (
    <FormSheet visible={visible} onClose={onClose} title="공지 고치기">
      {visible ? <NoticeEditForm notice={notice} onSubmit={async (t, c) => (await onSave(t, c)) && onClose()} /> : null}
    </FormSheet>
  );
}

function NoticeEditForm({ notice, onSubmit }: { notice: CrewNotice; onSubmit: (title: string, content: string) => void }) {
  const [title, setTitle] = useState(notice.title);
  const [content, setContent] = useState(notice.content);

  return (
    <>
      <Field label="제목" value={title} onChangeText={setTitle} placeholder="예: 이번 주 모임 장소 변경" maxLength={40} />
      <Field label="내용" multiline value={content} onChangeText={setContent} placeholder="크루원에게 알릴 내용을 적어 주세요" maxLength={300} />
      <PrimaryButton
        label="저장"
        disabled={title.trim().length === 0 || content.trim().length === 0}
        onPress={() => onSubmit(title.trim(), content.trim())}
      />
    </>
  );
}

const styles = StyleSheet.create({
  warn: {
    marginTop: -10,
    fontSize: 13,
    color: Palette.alert,
  },
});
