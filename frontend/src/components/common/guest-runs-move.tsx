/**
 * "계정 없이 달린 기록을 내 계정으로 옮길까요?" 팝업
 *
 * app/_layout.tsx가 로그인된 동안(회원가입 · 로그인 · 로그인 유지로 앱을 켰을 때) 한 번 그려요.
 * 계정으로 로그인했고 폰에 계정 없이 달린 기록이 있으면 물어봐요.
 * - 옮기기: 서버로 옮기고(lib/guest-runs.ts) 아래에 "러닝 기록 N개를 옮겼어요" 안내
 * - 나중에: 폰에 그대로 두고, 다음에 로그인할 때(앱을 다시 켤 때 포함) 다시 물어봐요
 * 폰을 같이 쓰는 사람의 기록이 남의 계정으로 가지 않게, 자동으로 옮기지 않고 꼭 물어봐요.
 */
import { useEffect, useState } from 'react';

import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { Toast } from '@/components/common/toast';
import { hasToken } from '@/lib/api';
import { moveGuestRuns } from '@/lib/guest-runs';
import { getRunRecords } from '@/utils/runStorage';

export function GuestRunsMove() {
  const [count, setCount] = useState(0); // 폰에 남은 기록 수 (0이면 팝업 없음)
  const [notice, setNotice] = useState('');

  // 처음 그려질 때(= 로그인했을 때) 폰에 남은 기록이 있는지 봐요. "계정 없이 시작하기"면 토큰이 없어서 안 물어봐요
  useEffect(() => {
    if (!hasToken()) return;
    getRunRecords().then((records) => setCount(records.length));
  }, []);

  const move = async () => {
    setCount(0);
    const { moved, left } = await moveGuestRuns();
    setNotice(
      left === 0
        ? `러닝 기록 ${moved}개를 내 계정으로 옮겼어요`
        : `러닝 기록 ${left}개를 옮기지 못했어요. 다음에 로그인할 때 다시 물어볼게요`,
    );
  };

  return (
    <>
      <ConfirmDialog
        visible={count > 0}
        title={`이 폰에 저장된 러닝 기록 ${count}개를 내 계정으로 옮길까요?`}
        message="계정 없이 달린 기록이에요. 옮기면 내 계정 기록에 들어가고, 이 폰에서는 지워져요."
        confirmLabel="옮기기"
        cancelLabel="나중에"
        onConfirm={move}
        onCancel={() => setCount(0)}
      />
      <Toast message={notice} onHide={() => setNotice('')} bottom={100} />
    </>
  );
}
