import type { ReactNode } from 'react';
import Svg, { Circle, G, Path } from 'react-native-svg';

type IconProps = { color: string; size?: number };

function LineIcon({ color, size = 22, children }: IconProps & { children: ReactNode }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        {children}
      </G>
    </Svg>
  );
}

export function BellIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z" />
      <Path d="M10 20.5a2 2 0 0 0 4 0" />
    </LineIcon>
  );
}

// 위치 꺼짐 (위치 핀 + 사선)
export function LocationOffIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 12.2-3.1" />
      <Path d="M18.4 11.5c-1.1 4.5-6.4 9.5-6.4 9.5" />
      <Path d="M4 4l16 16" />
    </LineIcon>
  );
}

// 현재 위치 (과녁 모양)
export function LocateIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Circle cx={12} cy={12} r={6.5} />
      <Circle cx={12} cy={12} r={2} />
      <Path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
    </LineIcon>
  );
}

// 깃발 (크루 탭)
export function FlagIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M6 21V4" />
      <Path d="M6 4h11l-2.5 4 2.5 4H6" />
    </LineIcon>
  );
}

/** 달리는 사람 (내 러닝 기록 빈 화면) */
export function RunnerIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Circle cx={14.5} cy={4.5} r={1.8} />
      <Path d="M9 21l2.5-5 2.5 2v3M7 11.5l3-3h4l2.5 3 2.5 1M11.5 16L13 8.5" />
    </LineIcon>
  );
}

// 해 (홈 화면 날씨)
export function SunIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Circle cx={12} cy={12} r={4} />
      <Path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </LineIcon>
  );
}

// ── 날씨 (홈 이번 주 러닝 카드, 해 아이콘과 같은 선 굵기) ──

// 달 (밤에 맑을 때)
export function MoonIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M19.5 14.5A7.5 7.5 0 1 1 9.5 4.5a6 6 0 0 0 10 10Z" />
    </LineIcon>
  );
}

// 구름
export function CloudIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 11.5a3.5 3.5 0 0 0 0 7Z" />
    </LineIcon>
  );
}

// 구름 조금 (해 + 구름)
export function PartlyCloudyIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M8.2 9.6A3.5 3.5 0 0 1 14 7.6" />
      <Path d="M9 2.5v1.5M3.5 8H5M4.8 3.8l1 1M13.2 3.8l-1 1" />
      <Path d="M8.5 20h8.5a3.5 3.5 0 0 0 .5-6.96A4.8 4.8 0 0 0 8.5 14a3 3 0 0 0 0 6Z" />
    </LineIcon>
  );
}

// 비 (구름 + 빗줄기)
export function RainIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M7 15h10a3.8 3.8 0 0 0 .6-7.55A5.2 5.2 0 0 0 7 8.2a3.4 3.4 0 0 0 0 6.8Z" />
      <Path d="M8.5 18l-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5" />
    </LineIcon>
  );
}

// 눈 (눈송이)
export function SnowIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" />
      <Path d="M10 4.5l2 1.5 2-1.5M10 19.5l2-1.5 2 1.5" />
    </LineIcon>
  );
}

export function CommunityIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M4 12a7 7 0 0 1 7-7h2a7 7 0 0 1 0 14h-6l-4 3 1-4.2A6.98 6.98 0 0 1 4 12Z" />
    </LineIcon>
  );
}

export function CourseIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M9 4 4 6v14l5-2 6 2 5-2V4l-5 2-6-2Z" />
      <Path d="M9 4v14M15 6v14" />
    </LineIcon>
  );
}

export function FriendsIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Circle cx={9} cy={8} r={3} />
      <Path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
      <Circle cx={17} cy={9} r={2.3} />
      <Path d="M14.5 19c.3-2.2 1.8-3.8 3.7-4" />
    </LineIcon>
  );
}

export function ProfileIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Circle cx={12} cy={8} r={3.4} />
      <Path d="M5 20c0-3.9 3.1-6.5 7-6.5s7 2.6 7 6.5" />
    </LineIcon>
  );
}

export function EyeIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <Circle cx={12} cy={12} r={3} />
    </LineIcon>
  );
}

// 화면 왼쪽 위 뒤로가기 화살표 (<)
export function ChevronLeftIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M15 5l-7 7 7 7" />
    </LineIcon>
  );
}

// 목록 줄 오른쪽의 "더 들어갈 수 있음" 화살표 (>)
export function ChevronRightIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M9 5l7 7-7 7" />
    </LineIcon>
  );
}

// 체크 표시 (조건 충족, 체크박스, 완료 화면)
export function CheckIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M5 12.5l4.5 4.5L19 7.5" />
    </LineIcon>
  );
}

export function PlayIcon({ color, size = 18 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"
        fill={color}
      />
    </Svg>
  );
}
// ───────── 러닝 화면에서 쓰는 아이콘 ─────────

export function PauseIcon({ color, size = 18 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M7 5h3.2v14H7zM13.8 5H17v14h-3.2z" fill={color} />
    </Svg>
  );
}

export function StopIcon({ color, size = 18 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M7 8.5A1.5 1.5 0 0 1 8.5 7h7A1.5 1.5 0 0 1 17 8.5v7a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 15.5z" fill={color} />
    </Svg>
  );
}

export function LockIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M6 11h12v9H6z" />
      <Path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
    </LineIcon>
  );
}

export function ShareIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M12 15V4M8 8l4-4 4 4" />
      <Path d="M5 13v6h14v-6" />
    </LineIcon>
  );
}

/** 복사 (겹친 종이 두 장). 친구 코드 복사 버튼 */
export function CopyIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1z" />
      <Path d="M16 5.5V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h.5" />
    </LineIcon>
  );
}

/** 이미지 저장 (아래 화살표 + 받침) */
export function DownloadIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M12 4v11M8 11l4 4 4-4" />
      <Path d="M5 19h14" />
    </LineIcon>
  );
}

/** 북마크 (코스 저장). filled면 노랗게 채워요 (저장됨) */
export function BookmarkIcon({ color, size = 22, filled }: IconProps & { filled?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M7 4h10v16l-5-3.6L7 20V4Z" fill={filled ? '#EEFF4A' : 'none'} stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    </Svg>
  );
}

/** 번개 (알림: 같이 달리기 초대) */
export function BoltIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z" />
    </LineIcon>
  );
}

export function TrophyIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M8 4h8v5a4 4 0 0 1-8 0z" />
      <Path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" />
      <Path d="M12 13v4M9 20h6" />
    </LineIcon>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M6 6l12 12M18 6L6 18" />
    </LineIcon>
  );
}

// ── 커뮤니티 ──

// 돋보기 (검색)
export function SearchIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Circle cx={10.5} cy={10.5} r={6} />
      <Path d="M15 15l5 5" />
    </LineIcon>
  );
}

// 더하기 (+)
export function PlusIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M12 5v14M5 12h14" />
    </LineIcon>
  );
}

// 빼기 (−)
export function MinusIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M5 12h14" />
    </LineIcon>
  );
}

// 연필 (글쓰기)
export function PencilIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M15.5 4.5l4 4L8 20H4v-4L15.5 4.5Z" />
    </LineIcon>
  );
}

// 하트 (좋아요). filled면 속을 채워요
export function HeartIcon({ color, size = 22, filled }: IconProps & { filled?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z"
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

// 점 세 개 (더 보기 메뉴)
export function MoreIcon({ color, size = 22 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G fill={color}>
        <Circle cx={5} cy={12} r={1.8} />
        <Circle cx={12} cy={12} r={1.8} />
        <Circle cx={19} cy={12} r={1.8} />
      </G>
    </Svg>
  );
}

// 오른쪽 화살표 (보내기)
export function ArrowRightIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M4 12h15M13 6l6 6-6 6" />
    </LineIcon>
  );
}

// 아래쪽 꺾쇠 (고르기 열기)
export function ChevronDownIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M6 9l6 6 6-6" />
    </LineIcon>
  );
}

// 꺾은선 (러닝 기록 첨부)
export function TrendIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M4 17l5-5 4 3 7-8" />
    </LineIcon>
  );
}

// 사진 (사진 추가)
export function ImageIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11Z" />
      <Circle cx={9} cy={9.5} r={1.5} />
      <Path d="M20 15l-4.5-4.5L6 20" />
    </LineIcon>
  );
}

// 카메라 (프로필 사진 찍기 · 바꾸기)
export function CameraIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H8l1.5-2h5L16 6h1.5A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-8Z" />
      <Circle cx={12} cy={12.5} r={3.5} />
    </LineIcon>
  );
}

// 별 (코스 평가). filled면 fill 색으로 채워요 (고른 별: 노랑 채움 + 진한 테두리, 안 고른 별: 연회색)
export function StarIcon({ color, size = 22, fill = 'none' }: IconProps & { fill?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 16.6l-5.3 2.9 1.1-5.9-4.4-4.1 6-.8L12 3.2Z"
        fill={fill}
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

// 위아래 화살표 (눌러서 서로 바꾸기, 친구 초대 시간 · 목표 페이스)
export function SwapIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <Path d="M8 20V4M4 8l4-4 4 4" />
      <Path d="M16 4v16M12 16l4 4 4-4" />
    </LineIcon>
  );
}
