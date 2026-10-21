import { COMMON } from '../lib/copy';

/** 제목을 누르면 첫 화면으로 간다 (페이지를 새로 불러오므로 분석 중·결과 화면에서는 진행이 끝난다) */
export function Header() {
  return (
    <header className="flex items-center justify-between border-b border-ink py-3">
      <a href="/" className="-my-2 inline-block py-2 font-galmuri11 text-base font-bold text-ink">
        {COMMON.headerTitle}
      </a>
      <a href="/updates" aria-label={`${COMMON.headerVersion} ${COMMON.updatesLabel}`} className="-my-2 inline-block py-2 font-galmuri11 text-xs text-ink">
        {COMMON.headerVersion}
      </a>
    </header>
  );
}
