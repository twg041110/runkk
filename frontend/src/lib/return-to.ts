/**
 * 로그인하고 나서 돌아갈 화면
 *
 * 계정 없이 둘러보다가 "로그인이 필요해요" 시트에서 로그인 · 회원가입을 누르면, 그때 보던 화면 주소를 여기에 적어 둬요.
 * 로그인이 끝나면 app/_layout.tsx가 꺼내서 그 화면을 다시 열어요 (홈에서 다시 찾아 들어가지 않게).
 */
let returnTo: string | null = null;

/** 보던 화면 주소를 적어 둬요. 러닝 · 검색 화면은 다시 열어도 하던 상태가 남아 있지 않아서 적지 않아요 */
export function setReturnTo(path: string) {
  returnTo = path === '/' || path.startsWith('/run') || path.startsWith('/search') ? null : path;
}

/** 적어 둔 주소를 꺼내고 비워요 (한 번만 써요) */
export function takeReturnTo() {
  const path = returnTo;
  returnTo = null;
  return path;
}
