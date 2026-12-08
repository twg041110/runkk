/**
 * 신고: 서버 요청 (backend/API.md의 POST /api/reports)
 *
 * 글 · 댓글 · 코스 후기 · 회원을 신고할 때 같이 써요. 같은 것을 두 번 신고하면 서버가 "이미 신고했어요"라고 알려 줘요.
 */
import { api } from '@/lib/api';

export type ReportTarget = 'POST' | 'COMMENT' | 'COURSE_REVIEW' | 'MEMBER';

/** 글 · 댓글 · 후기를 신고할 때 고르는 이유 */
export const CONTENT_REPORT_REASONS = ['스팸 · 광고', '욕설 · 비방', '음란 · 불쾌한 내용', '개인정보 노출', '기타'];

export const sendReport = (targetType: ReportTarget, targetId: number, reason: string) =>
  api('POST', '/api/reports', { targetType, targetId, reason });
