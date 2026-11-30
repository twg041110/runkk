/**
 * 날짜 · 시각을 화면에 보여 주는 글자로 바꾸는 도우미
 *
 * 앱 안에서는 날짜를 "밀리초 숫자"(Date.getTime())로 저장해요.
 * 서버(API)에 보낼 때는 new Date(값).toISOString()으로 바꾸면 돼요.
 */

const DAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 오늘 0시 0분 (날짜 비교용) */
function startOfDay(time: number) {
  const d = new Date(time);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** 12월 5일 (토) */
export function formatDate(time: number) {
  const d = new Date(time);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DAYS[d.getDay()]})`;
}

/** 오전 7:00 */
export function formatClock(time: number) {
  const d = new Date(time);
  const h = d.getHours();
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h < 12 ? '오전' : '오후'} ${h12}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** 오늘 · 내일이면 그 말로, 아니면 날짜로 보여 줘요. 예: "내일 오전 7:00", "12월 5일 (토) 오전 7:00" */
export function formatWhen(time: number) {
  const diff = Math.round((startOfDay(time) - startOfDay(Date.now())) / 86_400_000);
  const day = diff === 0 ? '오늘' : diff === 1 ? '내일' : formatDate(time);
  return `${day} ${formatClock(time)}`;
}

/** 공지 · 후기처럼 "언제 썼는지"를 짧게 보여 줘요. 예: "방금", "3시간 전", "12월 5일" */
export function formatAgo(time: number) {
  const minutes = Math.floor((Date.now() - time) / 60_000);
  if (minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}시간 전`;
  const d = new Date(time);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

/** 지나간 시각인지 */
export function isPast(time: number) {
  return time < Date.now();
}

/** 다음 정각(또는 30분)으로 맞춘 기본 약속 시각. 시트를 처음 열었을 때 휠에 들어가는 값이에요 */
export function nextRoundTime() {
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60);
  return d.getTime();
}

export { DAYS as WEEK_DAYS, startOfDay };
