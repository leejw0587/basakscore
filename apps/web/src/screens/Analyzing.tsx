import { useEffect, useState } from 'react';
import { Header } from '../components/Header';
import { Paper, PaperHead } from '../components/Paper';
import { ANALYZING, COMMON } from '../lib/copy';

/** 분석 중: 영수증이 한 줄씩 인쇄된다. 줄은 실제 처리 단계와 1:1 (DESIGN.md §5.2) */
export function Analyzing({ lines }: { lines: string[] }) {
  // 3초 이상 걸리면 마지막 줄 뒤에 커서가 깜박인다
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 3000);
    return () => clearTimeout(id);
  }, []);

  return (
    <div className="mx-auto min-h-screen w-full max-w-[420px] px-4">
      <Header />
      <div className="py-12" role="status" aria-label={ANALYZING.label}>
        <Paper>
          <PaperHead brand={COMMON.headerVersion} />
          <div className="min-h-32 font-galmuri11 text-xs">
            {lines.map((line) => (
              <p key={line} className="print-line">
                {line}
              </p>
            ))}
            {slow && <span className="cursor">_</span>}
          </div>
        </Paper>
      </div>
    </div>
  );
}
