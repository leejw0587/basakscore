import type { ReactNode } from 'react';

const W = 250; // 영수증 기준 폭 (DESIGN.md §4.1)
const TOOTH = 10;
const H = 7;
const points = [`0,${H}`, ...Array.from({ length: W / TOOTH }, (_, i) => `${i * TOOTH + TOOTH / 2},0 ${(i + 1) * TOOTH},${H}`)].join(' ');

/** 지그재그 가장자리: 높이 7px, 간격 10px. 그라디언트 없이 SVG 다각형으로 그린다 */
function ZigZag({ flip }: { flip?: boolean }) {
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" className="block" style={flip ? { transform: 'scaleY(-1)' } : undefined}>
      <polygon points={points} fill="var(--paper)" />
    </svg>
  );
}

/** 분석 중·예외 화면의 종이 (HTML). 결과 영수증은 이 컴포넌트가 아니라 packages/receipt로 그린다 */
export function Paper({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto" style={{ width: W, filter: 'var(--shadow-receipt)' }}>
      <ZigZag />
      <div className="bg-paper px-4 py-4">{children}</div>
      <ZigZag flip />
    </div>
  );
}

/** 영수증 머리글: 브랜드 + 점선 */
export function PaperHead({ brand }: { brand: string }) {
  return (
    <>
      <p className="text-center font-galmuri11 text-base font-bold">{brand}</p>
      <hr className="my-3 border-0 border-t border-dashed border-ink" />
    </>
  );
}
