import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { Paper, PaperHead } from '../components/Paper';
import { COMMON, NOT_FOUND } from '../lib/copy';

/** 없는 주소: 예외 영수증 형태 (ErrorReceipt와 같은 모양) */
export function NotFound() {
  return (
    <div className="mx-auto min-h-screen w-full max-w-[420px] px-4">
      <Header />
      <div className="py-12">
        <Paper>
          <PaperHead brand={COMMON.headerVersion} />
          <h1 className="text-center font-galmuri11 text-lg font-bold">{NOT_FOUND.title}</h1>
          <p className="mt-2 text-center text-sm">{NOT_FOUND.detail}</p>
          <hr className="my-3 border-0 border-t border-dashed border-ink" />
          <Button onClick={() => location.assign('/')}>{NOT_FOUND.home}</Button>
        </Paper>
      </div>
    </div>
  );
}
