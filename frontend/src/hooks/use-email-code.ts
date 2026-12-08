/**
 * 이메일 인증 코드 칸의 상태 (회원가입 1단계, 비밀번호 찾기에서 같이 써요)
 *
 * - send(purpose): 서버에 "이 이메일로 코드 메일을 보내 줘"라고 요청하고(POST /api/auth/send-code),
 *   보냈으면 5분 타이머 · 남은 횟수(5번)를 새로 시작해요. 실패하면 ApiError를 던져요 (화면이 안내를 띄워요)
 *   - 가입용(SIGNUP)인데 이미 가입한 이메일이면 409, 비밀번호 찾기용(RESET)인데 가입 안 한 이메일이면 404
 *   - 다시 받기는 1분 간격 · 하루 10번까지 (서버가 막고 안내 문구를 줘요)
 *   - 메일 설정이 없는 서버(내 PC local)는 메일을 안 보내고 000000 하나만 통과해요
 * - change(): 숫자만 6자리까지 받아요. 6자리가 되면 서버에 맞는지 물어봐요 (POST /api/auth/verify-code).
 * - 틀리면 "인증 코드가 맞지 않아요. (남은 횟수 4회)", 5번 다 틀리거나 5분이 지나면 코드를 다시 받아야 해요.
 */
import { useEffect, useState } from 'react';

import { api, ApiError, errorMessage } from '@/lib/api';

const CODE_SECONDS = 5 * 60; // 인증 코드 유효 시간 5분
const MAX_TRIES = 5; // 틀릴 수 있는 횟수

export function useEmailCode(email: string) {
  const [sent, setSent] = useState(false); // 코드를 받았는지 (인증 요청 · 재설정 코드 보내기를 눌렀는지)
  const [code, setCode] = useState('');
  const [expiresAt, setExpiresAt] = useState(0); // 코드가 끝나는 시각 (ms)
  const [now, setNow] = useState(() => Date.now());
  const [triesLeft, setTriesLeft] = useState(MAX_TRIES);
  const [verified, setVerified] = useState(false);
  const [checking, setChecking] = useState(false);
  const [wrong, setWrong] = useState(''); // 틀렸을 때 안내

  // 남은 시간 = 끝나는 시각 - 지금. 1초마다 지금 시각을 새로 읽어요
  // (메일 앱을 보느라 이 앱이 잠깐 멈춰도, 돌아오면 실제로 지난 시간만큼 줄어 있어요)
  const secondsLeft = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  useEffect(() => {
    if (!sent || verified || secondsLeft <= 0) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [sent, verified, secondsLeft]);

  // 서버에 코드 메일을 보내 달라고 하고, 보냈으면 타이머를 새로 시작해요
  const send = async (purpose: 'SIGNUP' | 'RESET') => {
    await api('POST', '/api/auth/send-code', { email: email.trim(), purpose });
    setSent(true);
    setCode('');
    const t = Date.now();
    setNow(t);
    setExpiresAt(t + CODE_SECONDS * 1000);
    setTriesLeft(MAX_TRIES);
    setVerified(false);
    setWrong('');
  };

  // 이메일을 바꾸면 인증을 처음부터 다시 받아요
  const reset = () => {
    setSent(false);
    setCode('');
    setVerified(false);
    setWrong('');
  };

  const expired = sent && !verified && secondsLeft === 0;
  const locked = expired || triesLeft <= 0; // 코드를 다시 받아야 하는 상태

  const change = async (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 6); // 숫자만, 6자리까지
    setCode(digits);
    setWrong('');
    if (digits.length < 6 || locked || checking) return;
    setChecking(true);
    try {
      await api('POST', '/api/auth/verify-code', { email: email.trim(), code: digits });
      setVerified(true);
    } catch (e) {
      // 400 = 코드가 틀림 → 남은 횟수를 하나 줄여요. 그 밖의 오류(서버 연결 등)는 횟수를 줄이지 않아요
      if (e instanceof ApiError && e.status === 400) {
        const left = triesLeft - 1;
        setTriesLeft(left);
        setWrong(left > 0 ? `${e.message} (남은 횟수 ${left}회)` : '남은 횟수를 다 썼어요.');
      } else {
        setWrong(errorMessage(e));
      }
    } finally {
      setChecking(false);
    }
  };

  return {
    sent,
    code,
    secondsLeft,
    verified,
    checking,
    locked,
    error: expired ? '인증 시간이 지났어요.' : wrong,
    send,
    reset,
    change,
  };
}

export type EmailCode = ReturnType<typeof useEmailCode>;

/** 4:58 처럼 분:초 */
export function formatTimer(sec: number) {
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}
