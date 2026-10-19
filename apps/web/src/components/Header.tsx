import { COMMON } from '../lib/copy';

export function Header() {
  return (
    <header className="flex items-center justify-between border-b border-ink py-3">
      <span className="font-galmuri11 text-base font-bold text-ink">{COMMON.headerTitle}</span>
      <span className="font-galmuri11 text-xs text-ink">{COMMON.headerVersion}</span>
    </header>
  );
}
