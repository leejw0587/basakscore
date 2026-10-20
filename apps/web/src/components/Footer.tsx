import { COMMON } from '../lib/copy';

export function Footer() {
  return (
    <footer
      className="mt-8 flex flex-wrap justify-center gap-x-3 gap-y-1 border-t border-ink pt-1 text-xs text-ink-soft"
      // iOS 홈 인디케이터 영역(약 34px)과 겹치지 않게 아래를 넉넉히 비운다
      style={{ paddingBottom: 'calc(2.5rem + env(safe-area-inset-bottom))' }}
    >
      {COMMON.footerLinks.map((l, i) => (
        <span key={l.href} className="flex items-center gap-3">
          {i > 0 && <span aria-hidden="true">·</span>}
          <a href={l.href} className="inline-block py-2 underline">
            {l.label}
          </a>
        </span>
      ))}
    </footer>
  );
}
