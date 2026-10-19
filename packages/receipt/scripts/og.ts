/**
 * OG 이미지 (COPY.md §7): 샘플 영수증(A+ 92.4점) 1200×630, 정적 파일.
 * 실행: pnpm og → apps/web/public/og.png
 * 영수증은 앱과 같은 renderReceipt()로 그린다. 폰트는 원본(docs/design/fonts)을 쓴다.
 */
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import wawoff2 from 'wawoff2';
import { receiptSize, renderReceipt, SAMPLE_RECEIPTS } from '../src/index';
import type { Ctx2D } from '../src/index';

const ROOT = resolve(import.meta.dirname, '../../..');
const FONTS = join(ROOT, 'docs/design/fonts');
const OUT = join(ROOT, 'apps/web/public/og.png');
const W = 1200;
const H = 630;
const BG = '#ECE8E1';
const INK = '#1D1B18';
const INK_SOFT = '#6B655C';
const HEADLINE = ['낙엽 밟고,', '점수 받고,', '자랑하기.']; // COPY.md §5.2

const tmp = mkdtempSync(join(tmpdir(), 'og-fonts-'));
for (const [file, family] of [
  ['Galmuri11', 'Galmuri11'],
  ['Galmuri11-Bold', 'Galmuri11'],
  ['Galmuri9', 'Galmuri9'],
  ['ibm-plex-mono-latin-600-normal', 'IBM Plex Mono'],
] as const) {
  const path = join(tmp, `${file}.ttf`);
  writeFileSync(path, await wawoff2.decompress(readFileSync(join(FONTS, `${file}.woff2`))));
  if (!GlobalFonts.registerFromPath(path, family)) throw new Error(`font register failed: ${file}`);
}

const data = SAMPLE_RECEIPTS.find((s) => s.name === 'grade-A+')!.data;
const { width, height } = receiptSize(data);
const receipt = createCanvas(width, height);
renderReceipt(receipt.getContext('2d') as unknown as Ctx2D, data, { transparent: true });

const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
ctx.fillStyle = BG;
ctx.fillRect(0, 0, W, H);

// 왼쪽: 헤드라인 (Galmuri11 66px = 11px의 6배)
ctx.textBaseline = 'top';
ctx.fillStyle = INK;
ctx.font = '700 66px Galmuri11';
HEADLINE.forEach((line, i) => ctx.fillText(line, 80, 150 + i * 90));
ctx.font = '400 22px Galmuri11';
ctx.fillStyle = INK_SOFT;
ctx.fillText('basakscore.online', 80, 500);

// 오른쪽: 영수증을 -3°로 기울여 아래로 잘리게 놓는다 (실제 결과 화면과 같은 기울기)
const scale = 0.62;
ctx.save();
ctx.translate(700, 50);
ctx.rotate((-3 * Math.PI) / 180);
ctx.shadowColor = 'rgba(0,0,0,0.18)';
ctx.shadowBlur = 18;
ctx.shadowOffsetY = 9;
ctx.drawImage(receipt, 0, 0, width * scale, height * scale);
ctx.restore();

writeFileSync(OUT, canvas.toBuffer('image/png'));
console.log(`저장: ${OUT} (${W}×${H})`);
