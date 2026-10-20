import { useState } from 'react';
import type { ScoreOk } from '../lib/receipt-data';
import type { ReceiptData } from 'receipt';
import { AdSlot } from '../components/AdSlot';
import { Button, buttonClass } from '../components/Button';
import { Header } from '../components/Header';
import { ReceiptImage } from '../components/ReceiptImage';
import { scoreBucket, track } from '../lib/analytics';
import { challengeUrl } from '../lib/challenge';
import { challengeCopyText, challengeMessage, FEEDBACK, receiptAlt, RESULT } from '../lib/copy';
import { chromeIntentUrl, detectEnv } from '../lib/env';
import { feedbackEnabled, hasAnswered, rememberAnswer, type Rating } from '../lib/feedback';
import { badgeBlob, copyImage, copyText, shareFile, stickerBlob, stickerFileName } from '../lib/share';
import { useBlobUrl } from '../lib/useBlobUrl';

const env = detectEnv();

export function Result({ data, analysis, onAgain }: { data: ReceiptData; analysis: ScoreOk; onAgain: () => void }) {
  const url = useBlobUrl(() => stickerBlob(data), [data]);
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [longPress, setLongPress] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [answered, setAnswered] = useState(() => hasAnswered(data.hash));
  const alt = receiptAlt(data);
  const scoreText = data.score.toFixed(1);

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

  function sendFeedback(rating: Rating) {
    rememberAnswer(data.hash);
    setAnswered(true);
    track('score_feedback', {
      rating,
      score: analysis.score,
      score_bucket: scoreBucket(analysis.score),
      grade: analysis.grade,
      calib_version: analysis.calibVersion,
      f_crisp: analysis.raw.crisp,
      f_impact: analysis.raw.impact,
      f_density: analysis.raw.density,
      f_decay: analysis.raw.decay,
      valid_steps: analysis.validSteps,
      platform: env.platform,
      in_app: env.inApp,
    });
  }

  async function sendChallenge() {
    const text = challengeMessage(scoreText, data.grade === 'S');
    const url = challengeUrl(data.score);
    const created = () => track('challenge_created', { score_bucket: scoreBucket(data.score) });
    try {
      if (navigator.share) {
        await navigator.share({ text, url });
        return created();
      }
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return;
    }
    if (await copyText(challengeCopyText(text, url))) {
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
        <Button variant="secondary" onClick={sendChallenge}>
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
      {feedbackEnabled() && (
        <div className="mt-6 border-t border-dashed border-ink pt-4 text-center text-sm" data-feedback>
          {answered ? (
            <p>{FEEDBACK.thanks}</p>
          ) : (
            <>
              <p className="mb-2">{FEEDBACK.question}</p>
              <div className="grid grid-cols-3 gap-2">
                <Button variant="secondary" onClick={() => sendFeedback('low')}>{FEEDBACK.low}</Button>
                <Button variant="secondary" onClick={() => sendFeedback('ok')}>{FEEDBACK.ok}</Button>
                <Button variant="secondary" onClick={() => sendFeedback('high')}>{FEEDBACK.high}</Button>
              </div>
            </>
          )}
        </div>
      )}
      <p className="mt-6 border-t border-ink pt-4 text-center text-sm break-keep">
        {RESULT.howTo.map((line) => (
          <span key={line} className="block">
            {line}
          </span>
        ))}
      </p>
      <div className="mt-12">
        <AdSlot slot="result" />
      </div>
    </div>
  );
}
