import { useEffect, useState } from 'react';
import { SAMPLE_RECEIPTS } from 'receipt';
import { Header } from '../components/Header';
import { chromeIntentUrl, detectEnv } from '../lib/env';
import { badgeBlob, copyImage, copyText, shareFile, stickerBlob, stickerFileName } from '../lib/share';

/**
 * 작업 03 임시 화면(/check): 샘플 영수증으로 저장·공유 경로를 실기기에서 검증한다.
 * 작업 07에서 실제 결과 화면으로 대체된다.
 */

const data = SAMPLE_RECEIPTS.find((s) => s.name === 'grade-A+')!.data;
const CAPTION = `내 낙엽 ${data.score}점 나옴 #바삭점수`; // COPY.md §6 A+
const env = detectEnv();

const btn = 'flex-1 rounded-control px-3 py-3 text-base font-bold border border-ink';
const primary = `${btn} bg-ink text-paper`;
const secondary = `${btn} bg-paper text-ink`;

export function Check() {
  const [url, setUrl] = useState<string>();
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [longPress, setLongPress] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  useEffect(() => {
    let u: string | undefined;
    void stickerBlob(data).then((b) => setUrl((u = URL.createObjectURL(b))));
    return () => {
      if (u) URL.revokeObjectURL(u);
    };
  }, []);

  const flash = (key: string, text: string) => {
    setLabels((l) => ({ ...l, [key]: text }));
    setTimeout(() => setLabels((l) => ({ ...l, [key]: '' })), 2000);
  };

  async function save(blob: Blob, name: string, key: string) {
    const r = await shareFile(blob, name);
    if (r === 'webshare') flash(key, '저장됨');
    else if (r === null) setLongPress(true); // 2순위: 이미지를 길게 눌러 저장
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-[420px] px-4 pb-12">
      <Header />
      <div className="flex justify-center py-6">
        {url && <img src={url} alt="영수증" style={{ width: 250, transform: 'rotate(-3deg)', filter: 'var(--shadow-receipt)' }} />}
      </div>
      <div className="flex gap-2">
        <button className={primary} onClick={async () => url && save(await stickerBlob(data), stickerFileName(data), 'sticker')}>
          {labels.sticker || '스티커 저장'}
        </button>
        <button
          className={primary}
          onClick={async () => {
            const ok = await copyImage(await stickerBlob(data));
            setCopyFailed(!ok);
            if (ok) flash('copy', '복사됨');
          }}
        >
          {labels.copy || '이미지 복사'}
        </button>
      </div>
      <div className="mt-2 flex gap-2">
        <button className={secondary} onClick={async () => save(await badgeBlob(data), `basakscore-badge-${data.receiptNo}.png`, 'badge')}>
          {labels.badge || '미니 배지 저장'}
        </button>
        <button className={secondary} onClick={async () => (await copyText(CAPTION)) && flash('caption', '복사됨')}>
          {labels.caption || '캡션 복사'}
        </button>
      </div>
      {copyFailed && <p className="mt-3 text-sm text-ink-soft">복사가 안 되면 스티커 저장을 이용하세요</p>}
      {(longPress || env.inApp) && (
        <div className="mt-4 border-y border-dashed border-ink py-3 text-sm">
          {longPress && <p>이미지를 길게 눌러 저장하세요</p>}
          {env.inApp && env.platform === 'ios' && <p>저장이 안 되면: 오른쪽 위 ··· → 외부 브라우저에서 열기</p>}
          {env.inApp && env.platform === 'android' && (
            <a className={`${secondary} mt-2 block text-center`} href={chromeIntentUrl()}>
              저장이 안 되면 Chrome에서 열기
            </a>
          )}
        </div>
      )}
      <p className="mt-6 text-sm">
        이미지 복사 후 스토리·릴스 편집 화면에서 붙여넣기, 또는 스티커 → 사진 → 저장한 영수증 선택
      </p>
    </div>
  );
}
