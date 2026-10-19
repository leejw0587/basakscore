import { COMMON } from '../lib/copy';

/** center: 첫 화면에서 가운데 정렬 */
export function Footer({ center }: { center?: boolean }) {
  return (
    <footer className={`mt-8 flex flex-wrap gap-x-3 gap-y-1 border-t border-ink py-3 text-xs text-ink-soft ${center ? 'justify-center' : ''}`}>
      {COMMON.footerLinks.map((l, i) => (
        <span key={l.href} className="flex gap-3">
          {i > 0 && <span aria-hidden="true">·</span>}
          <a href={l.href} className="underline">
            {l.label}
          </a>
        </span>
      ))}
    </footer>
  );
}
