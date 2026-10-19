import { useEffect, useRef, useState } from 'react';
import {
  BADGE_SIZE,
  RECEIPT_FONTS,
  receiptSize,
  renderBadge,
  renderReceipt,
  SAMPLE_RECEIPTS,
} from 'receipt';
import type { ReceiptData } from 'receipt';

/** 개발 전용: 모든 영수증 변형을 한 화면에 그린다. 프로덕션 빌드에서는 제외된다. */

function ReceiptCanvas({ data }: { data: ReceiptData }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const { width, height } = receiptSize(data);
    canvas.width = width;
    canvas.height = height;
    renderReceipt(canvas.getContext('2d')!, data, { transparent: true });
  }, [data]);
  return <canvas ref={ref} style={{ width: 250, filter: 'var(--shadow-receipt)' }} />;
}

function BadgeCanvas({ data }: { data: ReceiptData }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    canvas.width = BADGE_SIZE.width;
    canvas.height = BADGE_SIZE.height;
    renderBadge(canvas.getContext('2d')!, data, { transparent: true });
  }, [data]);
  return <canvas ref={ref} style={{ width: BADGE_SIZE.width / 3 }} />;
}

export function DevReceipts() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void Promise.all(RECEIPT_FONTS.map((f) => document.fonts.load(f, '바삭점수 CRISP 0123456789'))).then(() =>
      setReady(true),
    );
  }, []);
  if (!ready) return null;
  return (
    <main style={{ padding: 32 }}>
      <h1 style={{ fontFamily: 'var(--font-galmuri11)', fontWeight: 700, fontSize: 24 }}>/dev/receipts</h1>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 32, alignItems: 'flex-start', marginTop: 24 }}>
        {SAMPLE_RECEIPTS.map(({ name, data }) => (
          <figure key={name} data-variant={name} style={{ margin: 0 }}>
            <figcaption style={{ fontSize: 'var(--text-xs)', marginBottom: 8 }}>{name}</figcaption>
            <ReceiptCanvas data={data} />
          </figure>
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 32 }}>
        {SAMPLE_RECEIPTS.filter((s) => ['grade-A+', 'gold', 'grade-S'].includes(s.name)).map(({ name, data }) => (
          <BadgeCanvas key={name} data={data} />
        ))}
      </div>
    </main>
  );
}
