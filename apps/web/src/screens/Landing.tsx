import type { ChangeEvent } from 'react';
import { SAMPLE_RECEIPTS } from 'receipt';
import { buttonClass } from '../components/Button';
import { ChallengeBanner } from '../components/ChallengeBanner';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { ReceiptImage } from '../components/ReceiptImage';
import { parseChallenge } from '../lib/challenge';
import { LANDING } from '../lib/copy';
import { CRISP_LABEL } from 'scoring/src/version';
import { stickerBlob } from '../lib/share';
import { useBlobUrl } from '../lib/useBlobUrl';

const sample = { ...SAMPLE_RECEIPTS.find((s) => s.name === 'grade-A+')!.data, brand: CRISP_LABEL }; // 실제 렌더러로 그린 예시
const challenge = parseChallenge(location.search);

export function Landing({ onFile }: { onFile: (file: File, source: 'camera' | 'gallery') => void }) {
  const url = useBlobUrl(() => stickerBlob(sample), []);

  const pick = (source: 'camera' | 'gallery') => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onFile(file, source);
  };

  return (
    <div className="mx-auto min-h-screen w-full max-w-[420px] px-4">
      <Header />
      {challenge && <ChallengeBanner challenge={challenge} />}
      <h1 className="mt-6 font-galmuri11 text-2xl font-bold">
        {LANDING.headline.map((line) => (
          <span key={line} className="block">
            {line}
          </span>
        ))}
      </h1>
      <ReceiptImage src={url} alt={LANDING.sampleAlt} />
      <div className="flex flex-col gap-2">
        <label className={`${buttonClass('primary')} focus-ring-within`}>
          {LANDING.camera}
          <input type="file" accept="video/*" capture="environment" className="sr-only" onChange={pick('camera')} />
        </label>
        <label className={`${buttonClass('secondary')} focus-ring-within`}>
          {LANDING.gallery}
          <input type="file" accept="video/*" className="sr-only" onChange={pick('gallery')} />
        </label>
      </div>
      <p className="mt-3 text-center text-xs text-ink-soft">{LANDING.note}</p>
      <Footer />
    </div>
  );
}
