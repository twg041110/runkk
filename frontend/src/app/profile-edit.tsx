/**
 * 프로필 수정 (Figma: 프로필 수정)
 * 들어오는 곳: 내 정보 → 프로필 수정 (로그인한 사람만)
 *
 * - 사진 (Figma: 프로필 수정 - 사진 변경): 동그라미를 누르면 "프로필 사진" 시트
 *   앨범에서 선택 · 사진 찍기(정사각형으로 잘라요) · 기본 이미지로 변경(사진 없이 닉네임 첫 글자 동그라미)
 *   고른 사진은 "저장"을 누를 때 400px로 줄여서 서버에 올려요(POST /api/uploads). 옛 사진 파일은 서버가 지워요
 * - 닉네임: 2~12자. 지금 닉네임과 다르면 0.4초 뒤 서버에 쓸 수 있는지 물어봐요 (회원가입과 같은 방식)
 * - 한 줄 소개: 30자까지
 * - 활동 지역: 누르면 활동 지역 화면(profile-region.tsx). 고르고 돌아오면 칸에 들어가요
 * - 키 · 몸무게: 칼로리 계산에만 써요. 다른 사람이 보는 프로필에는 나오지 않아요 (서버가 나에게만 줘요)
 * - 오른쪽 위 "저장": 서버에 저장(PATCH /api/members/me)하고 내 정보로 돌아가서 "프로필을 저장했어요"
 */
import { router, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/common/bottom-sheet';
import { CameraIcon, ChevronRightIcon, ImageIcon, ProfileIcon } from '@/components/common/icons';
import { ScreenHeader } from '@/components/common/screen-header';
import { Palette } from '@/constants/theme';
import { api, errorMessage, type AvailableResponse } from '@/lib/api';
import { fetchMe, setProfileNotice, takePickedRegion, updateMe, type Me } from '@/lib/me';
import { PROFILE_SIDE, photoUrl, pickProfilePhoto, uploadPhoto } from '@/lib/photos';

const NICK_MAX = 12;
const BIO_MAX = 30;
const SHEET_CLOSE_MS = 400; // 시트가 다 내려간 뒤에 사진 창을 열어요 (아이폰은 창 두 개가 겹치면 안 열려요)

type LocalPhoto = { uri: string; width: number; height: number };

/** 숫자 칸: 비었으면 null, 아니면 범위 안인지 */
function numberIn(text: string, min: number, max: number) {
  if (text === '') return { value: null, ok: true };
  const value = Number(text);
  return { value, ok: value >= min && value <= max };
}

export default function ProfileEditScreen() {
  const insets = useSafeAreaInsets();
  const [me, setMe] = useState<Me | null>(null); // 서버에 저장된 값 (받기 전엔 null)
  const [loadError, setLoadError] = useState('');
  const [nickname, setNickname] = useState('');
  const [bio, setBio] = useState('');
  const [region, setRegion] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [photo, setPhoto] = useState<string | null>(null); // 보이는 사진: 서버 주소("/uploads/…") · 새로 고른 폰 사진 · null(기본)
  const [newPhoto, setNewPhoto] = useState<LocalPhoto | null>(null); // 새로 고른 사진 (저장할 때 올려요)
  const [photoSheet, setPhotoSheet] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    fetchMe()
      .then((m) => {
        setMe(m);
        setNickname(m.nickname);
        setPhoto(m.profileImageUrl);
        setBio(m.bio ?? '');
        setRegion(m.region ?? '');
        setHeight(m.heightCm == null ? '' : String(Number(m.heightCm)));
        setWeight(m.weightKg == null ? '' : String(Number(m.weightKg)));
      })
      .catch((e) => setLoadError(errorMessage(e)));
  }, []);

  // 활동 지역 화면에서 고르고 돌아오면 칸에 넣어요
  useFocusEffect(
    useCallback(() => {
      const picked = takePickedRegion();
      if (picked) setRegion(picked);
    }, []),
  );

  // 닉네임: 지금 닉네임 그대로면 확인할 필요가 없어요
  const nick = nickname.trim();
  const nicknameOk = nick.length >= 2 && nick.length <= NICK_MAX;
  const sameNick = me !== null && nick === me.nickname;
  const [nickCheck, setNickCheck] = useState<{ name: string; available: boolean | null; error?: string } | null>(null);
  const nickResult = nicknameOk && !sameNick && nickCheck?.name === nick ? nickCheck : null;
  const nickTaken = nickResult?.available === false;

  useEffect(() => {
    if (!nicknameOk || sameNick) return;
    let cancelled = false; // 기다리는 사이 닉네임이 바뀌면 옛 결과는 버려요
    const timer = setTimeout(async () => {
      try {
        const res = await api<AvailableResponse>('GET', `/api/auth/check-nickname?nickname=${encodeURIComponent(nick)}`);
        if (!cancelled) setNickCheck({ name: nick, available: res.available });
      } catch (e) {
        if (!cancelled) setNickCheck({ name: nick, available: null, error: errorMessage(e) });
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [nick, nicknameOk, sameNick]);

  const heightIn = numberIn(height, 50, 250);
  const weightIn = numberIn(weight, 20, 300);
  const canSave =
    me !== null && nicknameOk && (sameNick || nickResult?.available === true) && heightIn.ok && weightIn.ok && !saving;

  const choosePhoto = (from: 'library' | 'camera' | 'default') => {
    setPhotoSheet(false);
    if (from === 'default') {
      setPhoto(null);
      setNewPhoto(null);
      return;
    }
    setTimeout(async () => {
      try {
        const picked = await pickProfilePhoto(from);
        if (picked === 'denied') {
          setSaveError('카메라 권한이 필요해요. 폰 설정에서 런크크의 카메라를 허용해 주세요.');
        } else if (picked) {
          setPhoto(picked.uri);
          setNewPhoto(picked);
          setSaveError('');
        }
      } catch {
        setSaveError('사진을 가져오지 못했어요. 다시 시도해 주세요.');
      }
    }, SHEET_CLOSE_MS);
  };

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    setSaveError('');
    try {
      // 사진: 새로 골랐으면 올린 주소, 기본 이미지로 바꿨으면 빈 글자, 그대로면 보내지 않아요
      const profileImageUrl = newPhoto ? await uploadPhoto(newPhoto, PROFILE_SIDE) : photo === me?.profileImageUrl ? undefined : '';
      // 비운 칸: 소개 · 지역은 빈 글자로 지우고, 키 · 몸무게는 보내지 않아요(서버는 안 보낸 칸을 그대로 둬요)
      await updateMe({
        ...(profileImageUrl !== undefined && { profileImageUrl }),
        nickname: nick,
        bio: bio.trim(),
        region,
        ...(heightIn.value !== null && { heightCm: heightIn.value }),
        ...(weightIn.value !== null && { weightKg: weightIn.value }),
      });
      setProfileNotice('프로필을 저장했어요');
      router.back();
    } catch (e) {
      setSaveError(errorMessage(e)); // 예: 그 사이 다른 사람이 같은 닉네임을 쓴 경우
      setSaving(false);
    }
  };

  const nickError =
    nick !== '' && !nicknameOk
      ? `닉네임은 2~${NICK_MAX}자로 정해 주세요.`
      : nickTaken
        ? '이미 사용 중인 닉네임이에요. 다른 이름을 써 주세요.'
        : (nickResult?.error ?? '');

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="프로필 수정"
        right={
          <Pressable onPress={save} disabled={!canSave} hitSlop={8} accessibilityRole="button" accessibilityState={{ disabled: !canSave }}>
            {saving ? (
              <ActivityIndicator color={Palette.ink} />
            ) : (
              <Text style={[styles.saveLabel, !canSave && styles.saveLabelOff]}>저장</Text>
            )}
          </Pressable>
        }
      />
      {me === null ? (
        loadError !== '' && <Text style={[styles.error, styles.center]}>{loadError}</Text>
      ) : (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
          <Pressable style={styles.avatarBox} onPress={() => setPhotoSheet(true)} accessibilityRole="button" accessibilityLabel="프로필 사진 변경">
            <View>
              <View style={styles.avatar}>
                {photo ? (
                  <Image source={photoUrl(photo)} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel="프로필 사진" />
                ) : (
                  <Text style={styles.avatarText}>{nick.slice(0, 1)}</Text>
                )}
              </View>
              <View style={styles.cameraBadge}>
                <CameraIcon color={Palette.ink} size={14} />
              </View>
            </View>
            <Text style={styles.avatarLabel}>사진 변경</Text>
          </Pressable>

          <EditField label="닉네임" error={nickError}>
            <TextInput style={styles.input} value={nickname} onChangeText={setNickname} maxLength={NICK_MAX} placeholder="2~12자" placeholderTextColor={Palette.hint} />
            <Text style={styles.side}>
              {nickname.length}/{NICK_MAX}
            </Text>
          </EditField>

          <EditField label="한 줄 소개">
            <TextInput style={styles.input} value={bio} onChangeText={setBio} maxLength={BIO_MAX} placeholder="나를 한 줄로 소개해 주세요" placeholderTextColor={Palette.hint} />
            <Text style={styles.side}>
              {bio.length}/{BIO_MAX}
            </Text>
          </EditField>

          <Pressable onPress={() => router.push({ pathname: '/profile-region', params: { region } })} accessibilityRole="button" accessibilityLabel="활동 지역 고르기">
            <EditField label="활동 지역">
              <Text style={[styles.input, styles.inputText, region === '' && styles.placeholder]}>{region || '지역을 골라 주세요'}</Text>
              <ChevronRightIcon color={Palette.hint} size={18} />
            </EditField>
          </Pressable>

          <View style={styles.pair}>
            <View style={styles.flex}>
              <EditField label="키" error={heightIn.ok ? '' : '50~250cm로 써 주세요.'}>
                <TextInput
                  style={styles.input}
                  value={height}
                  onChangeText={(t) => setHeight(t.replace(/\D/g, '').slice(0, 3))}
                  placeholder="170"
                  placeholderTextColor={Palette.hint}
                  keyboardType="number-pad"
                />
                <Text style={styles.unit}>cm</Text>
              </EditField>
            </View>
            <View style={styles.flex}>
              <EditField label="몸무게" error={weightIn.ok ? '' : '20~300kg으로 써 주세요.'}>
                <TextInput
                  style={styles.input}
                  value={weight}
                  onChangeText={(t) => setWeight(t.replace(/\D/g, '').slice(0, 3))}
                  placeholder="60"
                  placeholderTextColor={Palette.hint}
                  keyboardType="number-pad"
                />
                <Text style={styles.unit}>kg</Text>
              </EditField>
            </View>
          </View>
          <Text style={styles.caption}>키와 몸무게는 칼로리 계산에만 쓰이고 다른 사람에게 보이지 않아요.</Text>
          {saveError !== '' && <Text style={[styles.error, styles.center]}>{saveError}</Text>}
        </ScrollView>
      )}

      <BottomSheet visible={photoSheet} onClose={() => setPhotoSheet(false)}>
        <Text style={styles.sheetTitle}>프로필 사진</Text>
        <SheetRow icon={<ImageIcon color={Palette.ink} size={20} />} label="앨범에서 선택" onPress={() => choosePhoto('library')} />
        <SheetRow icon={<CameraIcon color={Palette.ink} size={20} />} label="사진 찍기" onPress={() => choosePhoto('camera')} />
        <SheetRow icon={<ProfileIcon color={Palette.ink} size={20} />} label="기본 이미지로 변경" onPress={() => choosePhoto('default')} />
      </BottomSheet>
    </View>
  );
}

/** 프로필 사진 시트의 한 줄 (회색 네모 아이콘 + 글자) */
function SheetRow({ icon, label, onPress }: { icon: ReactNode; label: string; onPress: () => void }) {
  return (
    <Pressable style={styles.sheetRow} onPress={onPress} accessibilityRole="button">
      <View style={styles.sheetIcon}>{icon}</View>
      <Text style={styles.sheetLabel}>{label}</Text>
    </Pressable>
  );
}

/** 이름표 + 입력 칸 + (있으면) 빨간 안내 */
function EditField({ label, error = '', children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, error !== '' && styles.boxError]}>{children}</View>
      {error !== '' && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

// Figma 크기 · 색 그대로
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    gap: 12,
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  saveLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  saveLabelOff: {
    color: Palette.hint,
  },
  avatarBox: {
    alignSelf: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.ink,
  },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Palette.background,
    backgroundColor: '#ECEEF1',
  },
  avatarLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.muted,
  },
  sheetTitle: {
    marginBottom: 8,
    fontSize: 18,
    fontWeight: '700',
    color: Palette.ink,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
  },
  sheetIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F4F5F7',
  },
  sheetLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: Palette.ink,
  },
  avatarText: {
    fontSize: 34,
    fontWeight: '900',
    color: Palette.accent,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.muted,
  },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 50,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  boxError: {
    borderWidth: 1.5,
    borderColor: Palette.alert,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    fontSize: 15,
    fontWeight: '500',
    color: Palette.ink,
  },
  inputText: {
    height: 'auto',
  },
  placeholder: {
    color: Palette.hint,
  },
  side: {
    fontSize: 12,
    fontWeight: '500',
    color: Palette.hint,
  },
  unit: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.hint,
  },
  pair: {
    flexDirection: 'row',
    gap: 10,
  },
  caption: {
    fontSize: 12,
    color: Palette.hint,
  },
  error: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.alert,
  },
  center: {
    textAlign: 'center',
    paddingTop: 24,
  },
});
