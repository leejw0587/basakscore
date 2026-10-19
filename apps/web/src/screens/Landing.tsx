import { useState } from 'react';
import { Header } from '../components/Header';
import { decodeVideo } from '../lib/decode';

const btn = 'flex-1 rounded-control border border-ink px-3 py-3 text-center text-base font-bold';
const debug = new URLSearchParams(location.search).has('debug');

/** 작업 04: 입력·디코딩만 연결. 이후 흐름(분석 화면·결과)은 작업 07 */
export function Landing() {
  const [log, setLog] = useState('');

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const r = await decodeVideo(file);
    setLog(r.ok ? `ok path=${r.decodePath} samples=${r.samples.length} ms=${r.decodeMs}` : `fail ${r.code} path=${r.decodePath}`);
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-[420px] px-4">
      <Header />
      <div className="mt-6 flex gap-2">
        <label className={`${btn} bg-ink text-paper`}>
          바로 찍기
          <input type="file" accept="video/*" capture="environment" className="hidden" onChange={onFile} />
        </label>
        <label className={`${btn} bg-paper text-ink`}>
          앨범에서 선택
          <input type="file" accept="video/*" className="hidden" onChange={onFile} />
        </label>
      </div>
      <p className="mt-3 text-sm text-ink-soft">영상은 기기 밖으로 나가지 않습니다</p>
      {debug && <p className="mt-4 break-all font-plex-mono text-xs">{log}</p>}
    </div>
  );
}
