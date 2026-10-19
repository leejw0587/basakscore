import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import wawoff2 from 'wawoff2';
import { beforeAll, describe, expect, it } from 'vitest';
import { BADGE_SIZE, receiptSize, renderBadge, renderReceipt, SAMPLE_RECEIPTS } from '../src/index';
import type { Ctx2D, ReceiptData } from '../src/index';

// 앱의 public/fonts는 COPY 기준 서브셋이라, 테스트는 원본 폰트를 쓴다
const FONTS = resolve(__dirname, '../../../docs/design/fonts');

// Node 캔버스(skia)가 Galmuri woff2를 직접 읽지 못해 TTF로 풀어서 등록한다 (테스트 전용).
beforeAll(async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'receipt-fonts-'));
  const list: [string, string][] = [
    ['Galmuri11', 'Galmuri11'],
    ['Galmuri11-Bold', 'Galmuri11'],
    ['Galmuri9', 'Galmuri9'],
    ['ibm-plex-mono-latin-600-normal', 'IBM Plex Mono'],
  ];
  for (const [file, family] of list) {
    const ttf = await wawoff2.decompress(readFileSync(`${FONTS}/${file}.woff2`));
    const path = `${tmp}/${file}.ttf`;
    writeFileSync(path, ttf);
    if (!GlobalFonts.registerFromPath(path, family)) throw new Error(`font register failed: ${file}`);
  }
});

function receiptPng(d: ReceiptData, transparent = true) {
  const { width, height } = receiptSize(d);
  const canvas = createCanvas(width, height);
  renderReceipt(canvas.getContext('2d') as unknown as Ctx2D, d, { transparent });
  return canvas.toBuffer('image/png');
}

function badgePng(d: ReceiptData) {
  const canvas = createCanvas(BADGE_SIZE.width, BADGE_SIZE.height);
  renderBadge(canvas.getContext('2d') as unknown as Ctx2D, d, { transparent: true });
  return canvas.toBuffer('image/png');
}

const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');

describe('renderReceipt', () => {
  it('같은 데이터 → 같은 PNG 해시', () => {
    for (const { data } of SAMPLE_RECEIPTS) {
      expect(sha(receiptPng(data))).toBe(sha(receiptPng(data)));
    }
  });

  it('다른 데이터 → 다른 PNG', () => {
    const [a, b] = SAMPLE_RECEIPTS;
    expect(sha(receiptPng(a!.data))).not.toBe(sha(receiptPng(b!.data)));
  });

  it('폭 750px, 높이 약 1,450~1,650px', () => {
    for (const { data } of SAMPLE_RECEIPTS) {
      const { width, height } = receiptSize(data);
      expect(width).toBe(750);
      expect(height).toBeGreaterThan(1450);
      expect(height).toBeLessThan(1650);
    }
  });

  it('PNG 1장 1.5MB 이하', () => {
    for (const { name, data } of SAMPLE_RECEIPTS) {
      expect(receiptPng(data).length, name).toBeLessThan(1.5 * 1024 * 1024);
      expect(receiptPng(data, false).length, `${name} opaque`).toBeLessThan(1.5 * 1024 * 1024);
    }
  });
});

describe('renderBadge', () => {
  it('같은 데이터 → 같은 PNG, 1.5MB 이하', () => {
    for (const { data } of SAMPLE_RECEIPTS) {
      expect(sha(badgePng(data))).toBe(sha(badgePng(data)));
      expect(badgePng(data).length).toBeLessThan(1.5 * 1024 * 1024);
    }
  });
});

// DUMP_DIR=/path pnpm --filter receipt test 로 눈으로 확인할 PNG를 내보낸다.
describe.skipIf(!process.env.DUMP_DIR)('dump', () => {
  it('PNG 내보내기', () => {
    const dir = process.env.DUMP_DIR!;
    mkdirSync(dir, { recursive: true });
    for (const { name, data } of SAMPLE_RECEIPTS) {
      writeFileSync(`${dir}/${name}.png`, receiptPng(data));
      writeFileSync(`${dir}/badge-${name}.png`, badgePng(data));
    }
  });
});
