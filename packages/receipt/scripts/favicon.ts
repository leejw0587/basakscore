/**
 * favicon 래스터 파일 만들기. 원본은 apps/web/public/favicon.svg (이지원이 만든 디자인)다.
 * 실행: pnpm favicon → favicon.ico(16·32·48), apple-touch-icon.png(180)
 * 아이폰 홈 화면 아이콘은 iOS가 모서리를 직접 깎으므로 둥근 모서리를 뺀 정사각형으로 그린다.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';

const PUBLIC = resolve(import.meta.dirname, '../../../apps/web/public');
const svg = readFileSync(join(PUBLIC, 'favicon.svg'), 'utf8');
const square = svg.replace(/ rx="112"/, '');

async function png(source: string, size: number): Promise<Buffer> {
  const img = await loadImage(Buffer.from(source));
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, size, size);
  return canvas.toBuffer('image/png');
}

// ICO: PNG를 그대로 담는다
const sizes = [16, 32, 48];
const pngs = await Promise.all(sizes.map((s) => png(svg, s)));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
sizes.forEach((s, i) => {
  const e = 6 + 16 * i;
  head[e] = s;
  head[e + 1] = s;
  head.writeUInt16LE(1, e + 4);
  head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(pngs[i]!.length, e + 8);
  head.writeUInt32LE(offset, e + 12);
  offset += pngs[i]!.length;
});
writeFileSync(join(PUBLIC, 'favicon.ico'), Buffer.concat([head, ...pngs]));
writeFileSync(join(PUBLIC, 'apple-touch-icon.png'), await png(square, 180));
// 미리보기 (저장소에 넣지 않는다): 큰 것과 16px·32px 실제 크기
writeFileSync('/tmp/favicon-preview.png', await png(svg, 256));
writeFileSync('/tmp/favicon-16.png', pngs[0]!);
writeFileSync('/tmp/favicon-32.png', pngs[1]!);
console.log('저장: favicon.ico, apple-touch-icon.png');
