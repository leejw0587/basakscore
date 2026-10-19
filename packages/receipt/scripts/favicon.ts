/**
 * favicon: 감열지 한 장(종이색 바탕 + 잉크 테두리)에 낙엽 한 장. 16×16 픽셀로 그리고 정수배로 키운다.
 * 색은 DESIGN.md §3.1 토큰만 쓴다 (종이 --paper, 잉크 --ink, 낙엽 --leaf).
 * 실행: pnpm favicon → apps/web/public/favicon.svg, favicon.ico, apple-touch-icon.png
 */
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';

const OUT = resolve(import.meta.dirname, '../../../apps/web/public');
const N = 16;
const COLOR = { paper: '#F5F2EB', ink: '#1D1B18', leaf: '#D9692B' } as const;
type C = keyof typeof COLOR;

// 16×16 격자: 테두리 → 낙엽(회전한 타원) → 잎맥·줄기
const grid: C[][] = Array.from({ length: N }, (_, y) =>
  Array.from({ length: N }, (_, x): C => (x === 0 || y === 0 || x === N - 1 || y === N - 1 ? 'ink' : 'paper')),
);
const R = Math.SQRT1_2;
for (let y = 1; y < N - 1; y++) {
  for (let x = 1; x < N - 1; x++) {
    const dx = x + 0.5 - 8.4;
    const dy = y + 0.5 - 7.6;
    const m = dx * R - dy * R; // 낙엽의 긴 축 (왼쪽 아래 → 오른쪽 위)
    const n = (dx + dy) * R; // 짧은 축
    if ((m / 6) ** 2 + (n / 3.3) ** 2 <= 1) grid[y]![x] = Math.abs(n) < 0.55 && m > -4.8 ? 'ink' : 'leaf';
  }
}
for (const [x, y] of [[4, 11], [3, 12], [2, 13]] as const) grid[y]![x] = 'ink'; // 줄기

// SVG: 같은 색끼리 가로로 묶은 사각형
const rects: string[] = [];
for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; ) {
    const c = grid[y]![x]!;
    let w = 1;
    while (x + w < N && grid[y]![x + w] === c) w++;
    if (c !== 'paper') rects.push(`<rect x="${x}" y="${y}" width="${w}" height="1" fill="${COLOR[c]}"/>`);
    x += w;
  }
}
writeFileSync(
  join(OUT, 'favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${N} ${N}" shape-rendering="crispEdges"><rect width="${N}" height="${N}" fill="${COLOR.paper}"/>${rects.join('')}</svg>\n`,
);

function png(size: number): Buffer {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const k = size / N;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    ctx.fillStyle = COLOR[grid[y]![x]!];
    ctx.fillRect(Math.round(x * k), Math.round(y * k), Math.ceil(k), Math.ceil(k));
  }
  return canvas.toBuffer('image/png');
}

// ICO: PNG를 그대로 담는다 (16·32·48)
const sizes = [16, 32, 48];
const pngs = sizes.map(png);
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
writeFileSync(join(OUT, 'favicon.ico'), Buffer.concat([head, ...pngs]));
writeFileSync(join(OUT, 'apple-touch-icon.png'), png(180));
// 미리보기(저장소에는 넣지 않는다)
writeFileSync('/tmp/favicon-preview.png', png(256));
console.log('저장: favicon.svg, favicon.ico, apple-touch-icon.png');
