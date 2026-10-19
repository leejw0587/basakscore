import { lazy, Suspense, useEffect, useState } from 'react';
import type { ReceiptData } from 'receipt';
import { analyze } from './lib/analyze';
import { ANALYZING, type ErrorCode } from './lib/copy';
import { decodeVideo } from './lib/decode';
import { checkAndRemember } from './lib/history';
import { createPrinter } from './lib/printer';
import { buildReceiptData, type ScoreOk } from './lib/receipt-data';
import { Analyzing } from './screens/Analyzing';
import { ErrorReceipt } from './screens/ErrorReceipt';
import { Landing } from './screens/Landing';
import { Result } from './screens/Result';

// DEV일 때만 import가 남고, 프로덕션 빌드에서는 청크째 제거된다.
const DevReceipts = import.meta.env.DEV
  ? lazy(() => import('./screens/DevReceipts').then((m) => ({ default: m.DevReceipts })))
  : null;

/** landing → analyzing → result | error (ARCHITECTURE.md §3) */
type View = { name: 'landing' } | { name: 'analyzing' } | { name: 'result'; data: ReceiptData } | { name: 'error'; code: ErrorCode };

export function App() {
  const [view, setView] = useState<View>({ name: 'landing' });
  const [lines, setLines] = useState<string[]>([]);
  const [ready, setReady] = useState<ScoreOk | null>(null); // 감정 끝, 사용자가 결과 확인 버튼을 누르길 기다리는 결과
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view.name]);

  if (DevReceipts && location.pathname === '/dev/receipts') {
    return (
      <Suspense fallback={null}>
        <DevReceipts />
      </Suspense>
    );
  }

  async function run(file: File) {
    setLines([]);
    setReady(null);
    setView({ name: 'analyzing' });
    const printer = createPrinter(setLines, matchMedia('(prefers-reduced-motion: reduce)').matches);
    const fail = (code: ErrorCode) => setView({ name: 'error', code });

    printer.push(ANALYZING.extract);
    const decoded = await decodeVideo(file, () => printer.push(ANALYZING.fallback));
    if (!decoded.ok) return fail(decoded.code);

    let result;
    try {
      result = await analyze(decoded.samples, (m) => {
        if (m.stage === 'floor') printer.push(ANALYZING.floor);
        else if (m.stage === 'onsets') printer.push(ANALYZING.onsets(m.validSteps ?? 0));
        else if (m.stage === 'subjects') printer.push(ANALYZING.subjects);
        else printer.push(ANALYZING.done);
      });
    } catch (e) {
      console.info('[analyze] failed', e);
      return fail('DECODE_FAILED');
    }
    if (!result.ok) return fail(result.code);

    await printer.finish(); // 줄 인쇄 + 최소 표시 시간 뒤 결과 확인 버튼을 연다
    setReady(result);
  }

  /** 버튼을 누른 때 영수증을 만든다. 재감정 이력도 결과를 실제로 본 뒤에 남는다 */
  const showResult = (r: ScoreOk) => setView({ name: 'result', data: buildReceiptData(r, new Date(), checkAndRemember(r.hash)) });

  const again = () => setView({ name: 'landing' });
  switch (view.name) {
    case 'analyzing':
      return <Analyzing lines={lines} onConfirm={ready ? () => showResult(ready) : undefined} />;
    case 'result':
      return <Result data={view.data} onAgain={again} />;
    case 'error':
      return <ErrorReceipt code={view.code} onRetry={again} />;
    default:
      return <Landing onFile={run} />;
  }
}
