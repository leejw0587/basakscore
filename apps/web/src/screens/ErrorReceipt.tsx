import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { Paper, PaperHead } from '../components/Paper';
import { COMMON, ERROR_RETRY, ERRORS, type ErrorCode } from '../lib/copy';

/** 예외도 영수증 세계관 안에서: 짧은 영수증 + 다시 밟기 (DESIGN.md §5.4). alert·토스트 금지 */
export function ErrorReceipt({ code, onRetry }: { code: ErrorCode; onRetry: () => void }) {
  const e = ERRORS[code];
  return (
    <div className="mx-auto min-h-screen w-full max-w-[420px] px-4">
      <Header />
      <div className="py-12" role="alert">
        <Paper>
          <PaperHead brand={COMMON.headerVersion} />
          <h1 className="text-center font-galmuri11 text-lg font-bold">{e.title}</h1>
          <p className="mt-2 break-keep text-center text-sm">{e.detail}</p>
          {e.hint && <p className="mt-2 break-keep text-center text-sm">{e.hint}</p>}
          <hr className="my-3 border-0 border-t border-dashed border-ink" />
          <Button onClick={onRetry}>{ERROR_RETRY}</Button>
        </Paper>
      </div>
    </div>
  );
}
