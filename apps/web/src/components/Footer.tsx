import { COMMON } from '../lib/copy';

export function Footer() {
  return (
    <footer className="mt-8 flex flex-wrap justify-center gap-x-3 gap-y-1 border-t border-ink py-1 text-xs text-ink-soft">
      {COMMON.footerLinks.map((l, i) => (
        <span key={l.href} className="flex gap-3">
          {i > 0 && <span aria-hidden="true">·</span>}
          <a href={l.href} className="inline-block py-2 underline">
            {l.label}
          </a>
        </span>
      ))}
    </footer>
  );
}
