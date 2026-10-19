import { COMMON } from '../lib/copy';

/** home: 정적 페이지에서 제목을 첫 화면 링크로 쓴다. 결과 화면에서는 실수로 눌러 결과를 잃지 않게 링크로 만들지 않는다 */
export function Header({ home }: { home?: boolean }) {
  const title = <span className="font-galmuri11 text-base font-bold text-ink">{COMMON.headerTitle}</span>;
  return (
    <header className="flex items-center justify-between border-b border-ink py-3">
      {home ? <a href="/">{title}</a> : title}
      <span className="font-galmuri11 text-xs text-ink">{COMMON.headerVersion}</span>
    </header>
  );
}
