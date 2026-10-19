import { useState } from 'react';
import type { ReceiptData } from 'receipt';
import { AdSlot } from '../components/AdSlot';
import { Button, buttonClass } from '../components/Button';
import { Header } from '../components/Header';
import { ReceiptImage } from '../components/ReceiptImage';
import { scoreBucket, track } from '../lib/analytics';
import { challengeUrl } from '../lib/challenge';
import { caption, challengeShareText, receiptAlt, RESULT } from '../lib/copy';
import { chromeIntentUrl, detectEnv } from '../lib/env';
import { badgeBlob, copyImage, copyText, shareFile, stickerBlob, stickerFileName } from '../lib/share';
import { useBlobUrl } from '../lib/useBlobUrl';

const env = detectEnv();

export function Result({ data, onAgain }: { data: ReceiptData; onAgain: () => void }) {
  const url = useBlobUrl(() => stickerBlob(data), [data]);
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [longPress, setLongPress] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const alt = receiptAlt(data);
  const scoreText = data.score === null ? null : data.score.toFixed(1);

  const flash = (key: string, text: string) => {
    setLabels((l) => ({ ...l, [key]: text }));
    setTimeout(() => setLabels((l) => ({ ...l, [key]: '' })), 2000);
  };

  /** 저장·공유: 1순위 Web Share 파일, 불가하면 길게 눌러 저장 안내 (ARCHITECTURE.md §5) */
  async function save(make: () => Promise<Blob>, name: string, key: string, type: 'receipt' | 'badge') {
    const r = await shareFile(await make(), name);
    if (r === 'webshare') {
      flash(key, RESULT.saved);
      track('sticker_saved', { sticker_type: type, share_method: 'share_api' });
    } else if (r === null) {
      setLongPress(true);
      track('sticker_saved', { sticker_type: type, share_method: 'long_press' }); // 성공 추정: 안내를 띄운 시점
    }
  }

  async function sendChallenge() {
    const text = challengeShareText(scoreText, challengeUrl(data.score));
    const created = () => track('challenge_created', { score_bucket: scoreBucket(data.score) });
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return created();
      }
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return;
    }
    if (await copyText(text)) {
      flash('challenge', RESULT.copied);
      created();
    }
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-[420px] px-4 pb-12">
      <Header />
      {data.reappraisal && <p className="mt-4 text-center text-sm">{RESULT.reappraisal}</p>}
      <ReceiptImage src={url} alt={alt} />
      <p className="sr-only">{alt}</p>
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => save(() => stickerBlob(data), stickerFileName(data), 'sticker', 'receipt')}>{labels.sticker || RESULT.saveSticker}</Button>
        <Button
          onClick={async () => {
            const ok = await copyImage(await stickerBlob(data));
            setCopyFailed(!ok);
            if (ok) {
              flash('copy', RESULT.copied);
              track('sticker_saved', { sticker_type: 'receipt', share_method: 'clipboard' });
            }
          }}
        >
          {labels.copy || RESULT.copyImage}
        </Button>
        <Button variant="secondary" onClick={() => save(() => badgeBlob(data), `basakscore-badge-${data.receiptNo}.png`, 'badge', 'badge')}>
          {labels.badge || RESULT.saveBadge}
        </Button>
        <Button
          variant="secondary"
          onClick={async () => {
            if (!(await copyText(caption(data.grade, scoreText ?? '', data.isGold)))) return;
            flash('caption', RESULT.copied);
            track('caption_copied', {});
          }}
        >
          {labels.caption || RESULT.copyCaption}
        </Button>
        <Button variant="secondary" className="col-span-2" onClick={sendChallenge}>
          {labels.challenge || RESULT.challenge}
        </Button>
      </div>
      {copyFailed && <p className="mt-3 text-sm text-ink-soft">{RESULT.copyFailed}</p>}
      {(longPress || env.inApp) && (
        <div className="mt-4 border-y border-dashed border-ink py-3 text-sm">
          {longPress && <p>{RESULT.longPress}</p>}
          {env.inApp && env.platform === 'ios' && <p>{RESULT.externalIos}</p>}
          {env.inApp && env.platform === 'android' && (
            <a className={`${buttonClass('secondary')} mt-2`} href={chromeIntentUrl()}>
              {RESULT.externalAndroid}
            </a>
          )}
        </div>
      )}
      <button type="button" className="mt-6 ml-auto block text-base font-bold underline" onClick={onAgain}>
        {RESULT.again}
      </button>
      <p className="mt-6 border-t border-ink pt-4 text-sm">{RESULT.howTo}</p>
      <div className="mt-12">
        <AdSlot slot="result" />
      </div>
    </div>
  );
}
