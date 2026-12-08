/**
 * 글쓰기 · 글 수정 (Figma: 글쓰기, 글쓰기 / 러닝 팁 · 장비 · 부상, 게시판 선택 오버레이)
 *
 * - 왼쪽 위 X: 닫기 / 오른쪽 위 등록 (제목과 내용을 다 쓰면 진해져요)
 * - 게시판 버튼을 누르면 아래에서 "게시판 선택" 시트가 올라와요
 * - 주소에 board가 있으면 그 게시판으로 시작해요 (예: /posts/write?board=TIP)
 * - 주소에 id가 있으면 그 글을 고치는 화면이에요 (글 상세 ··· → 수정하기). 원래 글을 채워 두고, 버튼은 "저장"
 * - 러닝 기록 첨부: 내 러닝 기록 목록 시트에서 하나를 골라 붙여요 (붙인 기록은 X로 뗄 수 있어요)
 * - 사진 추가: 앨범에서 여러 장 골라요 (최대 10장). 버튼 아래 작은 사진들, 오른쪽 위 X로 빼요
 *   등록할 때 새 사진만 줄여서 서버에 올리고(lib/photos.ts), 올린 주소들을 글과 같이 저장해요
 *
 * 서버 연결: 글쓰기 POST /api/posts, 수정 PUT /api/posts/{id}, 원래 글 GET /api/posts/{id}, 내 기록 GET /api/runs,
 *   사진 올리기 POST /api/uploads
 */
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/common/bottom-sheet';
import { ChevronDownIcon, CloseIcon, ImageIcon, TrendIcon } from '@/components/common/icons';
import { LoadState } from '@/components/common/load-state';
import { BOARDS, findBoard, type BoardKey } from '@/constants/community';
import { Palette } from '@/constants/theme';
import { api, errorMessage } from '@/lib/api';
import { MAX_PHOTOS, isUploaded, photoUrl, pickPhotos, uploadPhoto } from '@/lib/photos';
import { fetchPost, savePost, type Page, type RunSummary } from '@/lib/posts';

/** 붙인 사진 하나. 서버에 올린 사진은 uri가 "/uploads/…", 아직 안 올린 사진은 폰 안 주소 + 크기 */
type Photo = { uri: string; width: number; height: number };

/** 러닝 기록 한 줄: "12월 3일 · 5.2 km · 31분" */
function recordLabel(r: RunSummary) {
  const d = new Date(r.startedAt);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 · ${r.distanceKm} km · ${Math.round(r.durationSec / 60)}분`;
}

export default function WriteScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ board?: string; id?: string }>();
  const editId = params.id ? Number(params.id) : undefined; // 있으면 수정
  const [board, setBoard] = useState<BoardKey>(findBoard(params.board)?.key ?? 'FREE');
  const [pickBoard, setPickBoard] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [record, setRecord] = useState<RunSummary | null>(null); // 붙인 러닝 기록
  const [place, setPlace] = useState<string | null>(null); // 달린 곳 (입력칸은 없고, 수정할 때 원래 값을 지키려고 둬요)
  const [loaded, setLoaded] = useState(editId === undefined); // 수정이면 원래 글을 받은 뒤 true
  const [loadError, setLoadError] = useState('');
  const [tries, setTries] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [photos, setPhotos] = useState<Photo[]>([]); // 붙인 사진 (보이는 순서 = 글에 저장되는 순서)
  const [uploading, setUploading] = useState(''); // "사진 올리는 중 1/3" (올리는 동안만)

  // 러닝 기록 고르기 시트
  const [pickRecord, setPickRecord] = useState(false);
  const [records, setRecords] = useState<RunSummary[] | null>(null);
  const [recordsError, setRecordsError] = useState('');

  // 수정이면 원래 글을 받아 칸을 채워요
  useEffect(() => {
    if (editId === undefined) return;
    let cancelled = false;
    fetchPost(editId)
      .then((p) => {
        if (cancelled) return;
        setBoard(p.board);
        setTitle(p.title);
        setContent(p.content);
        setRecord(p.record);
        setPlace(p.place);
        setPhotos(p.photos.map((uri) => ({ uri, width: 0, height: 0 })));
        setLoaded(true);
      })
      .catch((e) => !cancelled && setLoadError(errorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [editId, tries]);

  // 기록 시트를 열 때 내 러닝 기록을 받아요 (최근 50개)
  const openRecords = () => {
    setPickRecord(true);
    setRecordsError('');
    api<Page<RunSummary>>('GET', '/api/runs?size=50')
      .then((page) => setRecords(page.content))
      .catch((e) => setRecordsError(errorMessage(e)));
  };

  const addPhotos = async () => {
    const picked = await pickPhotos(MAX_PHOTOS - photos.length);
    if (picked.length > 0) setPhotos((now) => [...now, ...picked].slice(0, MAX_PHOTOS));
  };

  const canPost = loaded && title.trim() !== '' && content.trim() !== '' && !saving;

  const submit = async () => {
    if (!canPost) return;
    setSaving(true);
    setSaveError('');
    try {
      // 아직 안 올린 사진만 하나씩 올려요. 올린 사진은 바로 서버 주소로 바꿔 둬서, 실패 뒤 다시 눌러도 또 올리지 않아요
      const urls: string[] = [];
      const total = photos.filter((p) => !isUploaded(p.uri)).length;
      let done = 0;
      for (const photo of photos) {
        if (isUploaded(photo.uri)) {
          urls.push(photo.uri);
          continue;
        }
        done += 1;
        setUploading(`사진 올리는 중 ${done}/${total}`);
        const url = await uploadPhoto(photo);
        urls.push(url);
        setPhotos((now) => now.map((p) => (p === photo ? { ...p, uri: url } : p)));
      }
      setUploading('');
      const id = await savePost(
        {
          boardType: board,
          title: title.trim(),
          content: content.trim(),
          runLocation: place,
          recordId: record?.recordId ?? null,
          imageUrls: urls,
        },
        editId,
      );
      if (editId) router.back(); // 글 상세로 돌아가면 고친 글을 다시 받아요
      else router.replace({ pathname: '/posts/[id]', params: { id: String(id) } }); // 새 글은 그 글 상세로
    } catch (e) {
      setUploading('');
      setSaveError(errorMessage(e));
      setSaving(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.topBar}>
        <Pressable style={styles.iconButton} onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="닫기">
          <CloseIcon color={Palette.ink} size={24} />
        </Pressable>
        <Text style={styles.topTitle}>{editId ? '글 수정' : '글쓰기'}</Text>
        <Pressable
          style={[styles.postButton, !canPost && styles.postButtonOff]}
          onPress={submit}
          disabled={!canPost}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canPost, busy: saving }}>
          <Text style={styles.postLabel}>{editId ? '저장' : '등록'}</Text>
        </Pressable>
      </View>

      {!loaded ? (
        <LoadState
          error={loadError}
          onRetry={() => {
            setLoadError('');
            setTries((t) => t + 1);
          }}
        />
      ) : (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]} keyboardShouldPersistTaps="handled">
          <Pressable style={styles.boardButton} onPress={() => setPickBoard(true)} accessibilityRole="button" accessibilityLabel="게시판 고르기">
            <Text style={styles.boardLabel}>{findBoard(board)?.name} 게시판</Text>
            <ChevronDownIcon color={Palette.accent} size={18} />
          </Pressable>

          <TextInput
            style={[styles.box, styles.titleInput]}
            value={title}
            onChangeText={setTitle}
            placeholder="제목을 입력하세요"
            placeholderTextColor={Palette.hint}
            maxLength={100}
          />
          <TextInput
            style={[styles.box, styles.bodyInput]}
            value={content}
            onChangeText={setContent}
            placeholder="러너들과 나누고 싶은 이야기를 적어보세요. 운동 기록을 함께 올리면 더 많은 응원을 받을 수 있어요."
            placeholderTextColor={Palette.hint}
            multiline
            textAlignVertical="top"
            maxLength={10000}
          />

          {/* 붙인 러닝 기록 */}
          {record && (
            <View style={styles.recordChip}>
              <TrendIcon color={Palette.accent} size={16} />
              <Text style={styles.recordChipText} numberOfLines={1}>
                {recordLabel(record)}
              </Text>
              <Pressable onPress={() => setRecord(null)} hitSlop={8} accessibilityRole="button" accessibilityLabel="러닝 기록 떼기">
                <CloseIcon color={Palette.background} size={14} />
              </Pressable>
            </View>
          )}

          <View style={styles.attach}>
            <Pressable style={styles.attachButton} onPress={openRecords} accessibilityRole="button">
              <TrendIcon color={Palette.ink} size={18} />
              <Text style={styles.attachLabel}>{record ? '다른 기록 고르기' : '러닝 기록 첨부'}</Text>
            </Pressable>
            <Pressable
              style={[styles.attachButton, photos.length >= MAX_PHOTOS && styles.attachOff]}
              onPress={addPhotos}
              disabled={photos.length >= MAX_PHOTOS || saving}
              accessibilityRole="button">
              <ImageIcon color={Palette.ink} size={18} />
              <Text style={styles.attachLabel}>사진 추가{photos.length > 0 ? ` ${photos.length}/${MAX_PHOTOS}` : ''}</Text>
            </Pressable>
          </View>

          {/* 붙인 사진: 작은 네모들, 오른쪽 위 X로 빼요 */}
          {photos.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoRow}>
              {photos.map((p, i) => (
                <View key={`${p.uri}-${i}`} style={styles.photoBox}>
                  <Image source={{ uri: photoUrl(p.uri) }} style={styles.photo} contentFit="cover" accessibilityLabel={`사진 ${i + 1}`} />
                  {!saving && (
                    <Pressable
                      style={styles.photoRemove}
                      onPress={() => setPhotos((now) => now.filter((x) => x !== p))}
                      hitSlop={6}
                      accessibilityRole="button"
                      accessibilityLabel={`사진 ${i + 1} 빼기`}>
                      <CloseIcon color={Palette.surface} size={12} />
                    </Pressable>
                  )}
                </View>
              ))}
            </ScrollView>
          )}
          {uploading !== '' && <Text style={styles.uploading}>{uploading}</Text>}
          {saveError !== '' && <Text style={styles.error}>{saveError}</Text>}
          <Text style={styles.notice}>커뮤니티 이용 규칙을 지켜주세요. 비방·광고성 글은 삭제될 수 있어요.</Text>
        </ScrollView>
      )}

      {/* 게시판 선택 시트 */}
      <BottomSheet visible={pickBoard} onClose={() => setPickBoard(false)}>
        <Text style={styles.sheetTitle}>게시판 선택</Text>
        <View style={styles.sheetList}>
          {BOARDS.map((b) => (
            <Pressable
              key={b.key}
              style={styles.sheetRow}
              onPress={() => {
                setBoard(b.key);
                setPickBoard(false);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: b.key === board }}>
              <View style={[styles.sheetIcon, { backgroundColor: b.color }]}>
                <Text style={styles.sheetIconText}>{b.short}</Text>
              </View>
              <Text style={styles.sheetName}>{b.name} 게시판</Text>
            </Pressable>
          ))}
        </View>
      </BottomSheet>

      {/* 러닝 기록 고르기 시트 */}
      <BottomSheet visible={pickRecord} onClose={() => setPickRecord(false)}>
        <Text style={styles.sheetTitle}>러닝 기록 고르기</Text>
        <ScrollView style={styles.recordList}>
          {recordsError !== '' ? (
            <LoadState error={recordsError} onRetry={openRecords} />
          ) : records === null ? (
            <ActivityIndicator style={styles.recordLoading} color={Palette.ink} />
          ) : records.length === 0 ? (
            <Text style={styles.recordEmpty}>아직 저장한 러닝 기록이 없어요</Text>
          ) : (
            records.map((r) => (
              <Pressable
                key={r.recordId}
                style={styles.sheetRow}
                onPress={() => {
                  setRecord(r);
                  setPickRecord(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: r.recordId === record?.recordId }}>
                <TrendIcon color={Palette.ink} size={18} />
                <Text style={styles.recordRowText}>{recordLabel(r)}</Text>
                {r.courseName && <Text style={styles.recordCourse}>{r.courseName}</Text>}
              </Pressable>
            ))
          )}
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Palette.ink,
  },
  postButton: {
    paddingVertical: 9,
    paddingHorizontal: 18,
    marginRight: 8,
    borderRadius: 999,
    backgroundColor: Palette.accent,
  },
  postButtonOff: {
    opacity: 0.45,
  },
  postLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  content: {
    gap: 16,
    paddingTop: 8,
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  boardButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingLeft: 16,
    paddingRight: 12,
    borderRadius: 999,
    backgroundColor: Palette.ink,
  },
  boardLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.accent,
  },
  box: {
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    fontSize: 15,
    color: Palette.ink,
    backgroundColor: Palette.surface,
  },
  titleInput: {
    height: 52,
    fontSize: 17,
    fontWeight: '700',
  },
  bodyInput: {
    height: 260,
    paddingTop: 16,
    lineHeight: 22,
  },
  attach: {
    flexDirection: 'row',
    gap: 8,
  },
  attachButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  attachOff: {
    opacity: 0.45,
  },
  photoRow: {
    gap: 8,
    paddingTop: 6, // X 버튼이 위로 조금 튀어나와서
    paddingRight: 6,
  },
  photoBox: {
    width: 72,
    height: 72,
  },
  photo: {
    width: 72,
    height: 72,
    borderRadius: 12,
    backgroundColor: Palette.border,
  },
  photoRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.ink,
  },
  uploading: {
    fontSize: 13,
    color: Palette.muted,
  },
  attachLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
  },
  recordChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '100%',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: Palette.ink,
  },
  recordChipText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '700',
    color: Palette.accent,
  },
  error: {
    fontSize: 13,
    color: Palette.alert,
  },
  recordList: {
    maxHeight: 360,
  },
  recordLoading: {
    paddingVertical: 40,
  },
  recordEmpty: {
    paddingVertical: 40,
    textAlign: 'center',
    fontSize: 14,
    color: Palette.hint,
  },
  recordRowText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  recordCourse: {
    fontSize: 12,
    color: Palette.muted,
  },
  notice: {
    fontSize: 12,
    color: Palette.muted,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Palette.ink,
  },
  sheetList: {
    paddingVertical: 8,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  sheetIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetIconText: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  sheetName: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.ink,
  },
});
