import { lazy, Suspense, useEffect, useState } from 'react';
import type { ReceiptData } from 'receipt';
import { analyze } from './lib/analyze';
import { initAnalytics, scoreBucket, track } from './lib/analytics';
import { parseChallenge } from './lib/challenge';
import { ANALYZING, type ErrorCode } from './lib/copy';
import { decodeVideo, type DecodePath } from './lib/decode';
import { detectEnv } from './lib/env';
import { checkAndRemember } from './lib/history';
import { createPrinter } from './lib/printer';
import { buildReceiptData, type ScoreOk } from './lib/receipt-data';
import { Analyzing } from './screens/Analyzing';
import { ErrorReceipt } from './screens/ErrorReceipt';
import { Landing } from './screens/Landing';
import { NotFound } from './screens/NotFound';
import { Result } from './screens/Result';
import { About, Contact, Privacy, Terms, Updates } from './screens/StaticPage';

// DEV일 때만 import가 남고, 프로덕션 빌드에서는 청크째 제거된다.
const DevReceipts = import.meta.env.DEV
  ? lazy(() => import('./screens/DevReceipts').then((m) => ({ default: m.DevReceipts })))
  : null;

let challengeOpenedSent = false; // StrictMode 이중 실행·재마운트에도 한 번만

const STATIC_PAGES: Record<string, () => JSX.Element> = { '/about': About, '/privacy': Privacy, '/terms': Terms, '/updates': Updates, '/contact': Contact };

/** landing → analyzing → result | error (ARCHITECTURE.md §3) */
type View = { name: 'landing' } | { name: 'analyzing' } | { name: 'result'; data: ReceiptData; analysis: ScoreOk } | { name: 'error'; code: ErrorCode };

export function App() {
  const [view, setView] = useState<View>({ name: 'landing' });
  const [lines, setLines] = useState<string[]>([]);
  const [ready, setReady] = useState<ScoreOk | null>(null); // 감정 끝, 사용자가 결과 확인 버튼을 누르길 기다리는 결과
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view.name]);
  // 첫 화면이 그려진 뒤에 GA4를 불러온다. ?vs= 도전 링크로 들어왔으면 challenge_opened
  useEffect(() => {
    const id = setTimeout(() => {
      initAnalytics();
      const c = parseChallenge(location.search);
      if (c && location.pathname === '/' && !challengeOpenedSent) {
        challengeOpenedSent = true;
        track('challenge_opened', { score_bucket: scoreBucket(Number(c.score)) });
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const StaticPage = STATIC_PAGES[location.pathname.replace(/\/+$/, '')];
  if (StaticPage) return <StaticPage />;
  if (DevReceipts && location.pathname === '/dev/receipts') {
    return (
      <Suspense fallback={null}>
        <DevReceipts />
      </Suspense>
    );
  }
  if (location.pathname !== '/') return <NotFound />;

  async function run(file: File, source: 'camera' | 'gallery') {
    const env = detectEnv();
    const common = { platform: env.platform, in_app: env.inApp };
    const t0 = performance.now();
    track('analyze_start', { source, ...common });
    setLines([]);
    setReady(null);
    setView({ name: 'analyzing' });
    const printer = createPrinter(setLines, matchMedia('(prefers-reduced-motion: reduce)').matches);
    const fail = (code: ErrorCode, decodePath: DecodePath) => {
      track('analyze_fail', { fail_reason: code, decode_path: decodePath, ...common });
      setView({ name: 'error', code });
    };

    printer.push(ANALYZING.extract);
    const decoded = await decodeVideo(file, () => printer.push(ANALYZING.fallback));
    if (!decoded.ok) return fail(decoded.code, decoded.decodePath);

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
      return fail('DECODE_FAILED', decoded.decodePath);
    }
    if (!result.ok) return fail(result.code, decoded.decodePath);
    // 분석이 끝난 시점에 보낸다 (결과 확인 버튼을 누르지 않고 떠나는 경우도 포함). proc_ms는 인쇄 연출 대기를 뺀 처리 시간
    track('analyze_success', {
      ...common,
      score: result.score,
      score_bucket: scoreBucket(result.score),
      grade: result.grade,
      is_gold: result.isGold,
      calib_version: result.calibVersion,
      decode_path: decoded.decodePath,
      proc_ms: Math.round(performance.now() - t0),
      f_crisp: result.raw.crisp,
      f_impact: result.raw.impact,
      f_density: result.raw.density,
      f_decay: result.raw.decay,
      valid_steps: result.validSteps,
    });

    await printer.finish(); // 줄 인쇄 + 최소 표시 시간 뒤 결과 확인 버튼을 연다
    setReady(result);
  }

  /** 버튼을 누른 때 영수증을 만든다. 재감정 이력도 결과를 실제로 본 뒤에 남는다 */
  const showResult = (r: ScoreOk) => setView({ name: 'result', data: buildReceiptData(r, new Date(), checkAndRemember(r.hash)), analysis: r });

  const again = () => setView({ name: 'landing' });
  switch (view.name) {
    case 'analyzing':
      return <Analyzing lines={lines} onConfirm={ready ? () => showResult(ready) : undefined} />;
    case 'result':
      return <Result data={view.data} analysis={view.analysis} onAgain={again} />;
    case 'error':
      return <ErrorReceipt code={view.code} onRetry={again} />;
    default:
      return <Landing onFile={run} />;
  }
}
