/**
 * 러닝 기록 공유 (Figma: 러닝 결과(성공) - 공유하기, 공유하기 - 이미지 저장)
 *
 * 결과 화면의 "공유하기"를 누르면 아래에서 올라오는 시트예요.
 * - 가운데 공유 카드(검은 카드): RUNKK · 날짜 · 지도 · 제목 · 거리 · 시간 · 페이스
 *   지도는 결과 화면 지도를 찍은 사진(mapPhoto)을 넣어요. 사진이 없으면(웹 · 찍기 실패) 경로 선만 그려요.
 * - 이미지 저장: 카드를 그림(PNG)으로 찍어서 앨범에 저장해요 (expo-media-library, "저장만" 권한)
 * - 공유하기: 카드 그림을 폰의 공유 창으로 보내요 (expo-sharing). 카카오톡 · 인스타 등은 공유 창에서 골라요.
 *   (Expo Go에서는 카카오톡 · 인스타 스토리를 바로 열 수 없어서 Figma의 버튼 4개 대신 2개로 했어요)
 *   그림 공유가 안 되는 기기(웹 등)는 예전처럼 글자로 공유해요.
 * 저장 · 공유가 끝나면 시트를 닫고, 결과 화면이 안내(Toast)를 띄워요 (onNotice).
 */
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Image, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';

import { BottomSheet } from '@/components/common/bottom-sheet';
import { DownloadIcon, ShareIcon } from '@/components/common/icons';
import { Palette } from '@/constants/theme';
import type { LatLng } from '@/utils/geo';
import { projectRoute } from '@/utils/route-project';

// Figma 공유 카드 색
const CARD_LABEL = '#B8BCC6'; // 날짜 · 거리/시간/페이스 글자
const MAP_W = 204;
const MAP_H = 161;

export type ShareInfo = {
  title: string; // "여의도 한바퀴 완주!"
  date: Date | null; // 달리기 시작한 날
  distance: string; // "4.80km"
  time: string; // "28:41"
  pace: string; // 5'59"
  route: LatLng[]; // 지도 사진이 없을 때 그릴 경로 (코스 러닝은 코스, 아니면 지나온 길)
  textMessage: string; // 그림을 못 보내는 기기에서 대신 보낼 글자
};

/** 2026.10.02 */
function formatCardDate(date: Date) {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}.${two(date.getMonth() + 1)}.${two(date.getDate())}`;
}

/** 지도 사진 주소: 아이폰은 "/var/..."처럼 앞에 file://이 없이 와서 붙여 줘요 */
const toFileUri = (uri: string) => (uri.startsWith('/') ? `file://${uri}` : uri);

export function ShareSheet({
  visible,
  info,
  mapPhoto,
  onClose,
  onNotice,
}: {
  visible: boolean;
  info: ShareInfo;
  mapPhoto: string | null;
  onClose: () => void;
  onNotice: (message: string) => void;
}) {
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);
  // 지도 사진이 다 그려지기 전에 카드를 찍으면 지도가 비어 나와서, 그려진 뒤에 버튼이 눌리게 해요
  const [photoShown, setPhotoShown] = useState<string | null>(null);
  const ready = !busy && (mapPhoto === null || photoShown === mapPhoto);

  /** 카드를 PNG 그림 파일로 찍어요 */
  const captureCard = () => captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile' });

  const finish = (message: string) => {
    setBusy(false);
    onClose();
    onNotice(message);
  };

  const save = async () => {
    setBusy(true);
    try {
      const permission = await MediaLibrary.requestPermissionsAsync(true); // 저장만 (사진 보기 권한은 안 받아요)
      if (!permission.granted) return finish('이미지를 저장하려면 사진 권한이 필요해요');
      await MediaLibrary.Asset.create(await captureCard());
      finish('이미지를 앨범에 저장했어요');
    } catch {
      finish('이 기기에서는 이미지를 저장할 수 없어요');
    }
  };

  const share = async () => {
    setBusy(true);
    try {
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(await captureCard(), { mimeType: 'image/png', dialogTitle: '기록 공유하기' });
      } else {
        await Share.share({ message: info.textMessage });
      }
      setBusy(false);
      onClose();
    } catch {
      finish('이 기기에서는 공유할 수 없어요');
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text style={styles.title}>기록 공유하기</Text>

      {/* 공유 카드: 이 부분만 그림으로 찍혀요 (collapsable={false}: 안드로이드가 이 View를 없애지 않게) */}
      <View ref={cardRef} collapsable={false} style={styles.card}>
        <View style={styles.cardTop}>
          <Text style={styles.brand}>RUNKK</Text>
          {info.date && <Text style={styles.cardDate}>{formatCardDate(info.date)}</Text>}
        </View>
        <View style={styles.map}>
          {mapPhoto ? (
            <Image source={{ uri: toFileUri(mapPhoto) }} style={styles.mapPhoto} resizeMode="cover" onLoad={() => setPhotoShown(mapPhoto)} />
          ) : (
            <RouteSketch route={info.route} />
          )}
        </View>
        {/* 코스 이름이 길면 두 줄까지 (Figma는 한 줄이지만 실제 코스 이름이 더 길어요) */}
        <Text style={styles.cardTitle} numberOfLines={2}>
          {info.title}
        </Text>
        <View style={styles.stats}>
          <Stat label="거리" value={info.distance} />
          <Stat label="시간" value={info.time} />
          <Stat label="페이스" value={info.pace} />
        </View>
      </View>

      <View style={styles.actions}>
        <Action label="이미지 저장" onPress={save} disabled={!ready} icon={<DownloadIcon color={Palette.ink} size={24} />} />
        <Action label="공유하기" onPress={share} disabled={!ready} icon={<ShareIcon color={Palette.ink} size={24} />} />
      </View>
    </BottomSheet>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function Action({ label, icon, onPress, disabled }: { label: string; icon: ReactNode; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable
      style={[styles.action, disabled && styles.actionOff]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}>
      <View style={styles.actionIcon}>{icon}</View>
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

/** 지도 사진이 없을 때: 연한 바탕에 경로 선만 (노란 선 + 검은 테두리) */
function RouteSketch({ route }: { route: LatLng[] }) {
  if (route.length < 2) return null;
  const toXY = projectRoute(route, MAP_W, MAP_H, 24);
  const line = route
    .map(toXY)
    .map((p) => `${p.x},${p.y}`)
    .join(' ');
  return (
    <Svg width={MAP_W} height={MAP_H}>
      <Polyline points={line} fill="none" stroke={Palette.ink} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
      <Polyline points={line} fill="none" stroke={Palette.accent} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

// Figma 크기 · 색 그대로 (공유 카드 240 × 301)
const styles = StyleSheet.create({
  title: {
    paddingTop: 16,
    paddingBottom: 16,
    fontSize: 18,
    fontWeight: '700',
    color: Palette.ink,
  },
  card: {
    alignSelf: 'center',
    width: 240,
    paddingTop: 16,
    paddingBottom: 18,
    paddingHorizontal: 18,
    borderRadius: 20,
    backgroundColor: Palette.ink,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    fontSize: 12,
    fontWeight: '900',
    color: Palette.accent,
  },
  cardDate: {
    fontSize: 11,
    fontWeight: '500',
    color: CARD_LABEL,
  },
  map: {
    width: MAP_W,
    height: MAP_H,
    marginTop: 12,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#F3F4F6',
  },
  mapPhoto: {
    width: MAP_W,
    height: MAP_H,
  },
  cardTitle: {
    marginTop: 14,
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  stats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  stat: {
    gap: 2,
  },
  statLabel: {
    fontSize: 10,
    color: CARD_LABEL,
  },
  statValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 40,
    marginTop: 24,
  },
  action: {
    width: 72,
    alignItems: 'center',
    gap: 8,
  },
  actionOff: {
    opacity: 0.4,
  },
  actionIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.background,
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: Palette.ink,
  },
});
