/**
 * 사진 (글 사진 · 프로필 사진): 앨범에서 고르기 · 줄이기 · 서버에 올리기 · 화면에 보일 주소 만들기
 *
 * - 고르기: expo-image-picker (폰 기본 사진 고르기 창. 요즘 폰은 이 창으로 고를 때 사진 권한을 따로 묻지 않아요)
 * - 줄이기: expo-image-manipulator로 긴 쪽을 1080px로 줄이고 JPG로 바꿔요 (한 장에 보통 0.3MB 정도)
 * - 올리기: POST /api/uploads (폼 칸 이름 file) → 서버가 "/uploads/파일이름"을 줘요. 이 주소를 글의 imageUrls에 넣어요
 *   폰: expo-file-system의 File을 넣어요. Expo 58은 fetch가 expo/fetch로 바뀌어 있어서, 예전 React Native 방식
 *   { uri, name, type }을 넣으면 "Unsupported FormDataPart" 오류가 나요 (화면에는 "서버에 연결할 수 없어요"로 보였어요)
 * - 보기: 서버 주소는 "/uploads/…"처럼 앞부분이 없어서 photoUrl()로 서버 주소를 붙여요 (서버 IP가 바뀌어도 그대로 쓸 수 있게)
 */
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { API_URL } from '@/constants/api';
import { api } from '@/lib/api';

export const MAX_PHOTOS = 10; // 글 하나에 붙일 수 있는 사진 수 (서버도 10장까지)
const LONG_SIDE = 1080; // 줄인 사진의 긴 쪽 길이
export const PROFILE_SIDE = 400; // 프로필 사진은 동그라미가 작아서(가장 큰 곳도 88) 더 작게 줄여요

/** 사진 고르기 창을 열어요. 고른 사진의 폰 안 주소들 (취소하면 빈 목록) */
export async function pickPhotos(limit: number): Promise<{ uri: string; width: number; height: number }[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    orderedSelection: true, // 고른 순서대로
    quality: 1, // 줄이기는 올릴 때 한 번만 해요
  });
  return result.canceled ? [] : result.assets.slice(0, limit).map((a) => ({ uri: a.uri, width: a.width, height: a.height }));
}

/**
 * 프로필 사진 하나 고르기: 앨범에서 고르거나(library) 카메라로 찍어요(camera). 정사각형으로 잘라요
 * 카메라는 처음에 권한을 물어봐요. 권한을 안 주면 'denied', 취소하면 null
 */
export async function pickProfilePhoto(
  from: 'library' | 'camera',
): Promise<{ uri: string; width: number; height: number } | 'denied' | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 };
  if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return 'denied';
  const result = await (from === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
  if (result.canceled) return null;
  const a = result.assets[0];
  return { uri: a.uri, width: a.width, height: a.height };
}

/** 이미 서버에 올라간 사진인지 ("/uploads/…") */
export function isUploaded(photo: string) {
  return photo.startsWith('/uploads/');
}

/** 화면에 보여 줄 주소: 서버 사진이면 서버 주소를 앞에 붙여요 (프로필 사진처럼 없을 수도 있는 값은 null 그대로) */
export function photoUrl(photo: string): string;
export function photoUrl(photo: string | null): string | null;
export function photoUrl(photo: string | null) {
  return photo && isUploaded(photo) ? `${API_URL}${photo}` : photo;
}

/**
 * 서버에서 받은 글 사진 주소를 보여 줄 때 써요: 우리 서버에 올린 사진("/uploads/…")만 주소를 만들고, 그 밖의 주소는 null.
 * 서버도 글 사진으로 /uploads/ 주소만 받지만, 예전에 들어간 값이 있어도 보는 사람의 폰이 바깥 주소에 접속하지 않게 한 번 더 막아요
 */
export function serverPhotoUrl(photo: string | null) {
  return photo && isUploaded(photo) ? `${API_URL}${photo}` : null;
}

/** 폰 안 사진을 긴 쪽 longSide(기본 1080px)로 줄여서 서버에 올리고 "/uploads/…" 주소를 돌려줘요 */
export async function uploadPhoto(photo: { uri: string; width: number; height: number }, longSide = LONG_SIDE): Promise<string> {
  const context = ImageManipulator.manipulate(photo.uri);
  // 긴 쪽만 정해 주면 다른 쪽은 비율대로 맞춰져요. 크기를 모르거나(0) 이미 작으면 그대로 둬요
  if (Math.max(photo.width, photo.height) > longSide) {
    context.resize(photo.width >= photo.height ? { width: longSide } : { height: longSide });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });

  const form = new FormData();
  if (Platform.OS === 'web') {
    // 웹은 파일 내용을 직접 넣어야 해요
    form.append('file', await (await fetch(saved.uri)).blob(), 'photo.jpg');
  } else {
    // 폰은 줄여서 저장한 파일을 File로 넣어요. fetch가 파일 내용 · 이름(.jpg) · 종류(image/jpeg)를 읽어서 보내요
    form.append('file', new File(saved.uri) as unknown as Blob);
  }
  return (await api<{ url: string }>('POST', '/api/uploads', form)).url;
}
