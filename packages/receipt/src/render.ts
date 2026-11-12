import { ANNIVERSARY_NAMES, RECEIPT_TEXT as T } from './text';
import type { Ctx2D, ReceiptData, RenderOptions } from './types';

/** 기준 폭 250 CSS px × 3 = 750px PNG (DESIGN.md §4.4) */
export const RECEIPT_SCALE = 3;
const W = 250;
export const BADGE_SIZE = { width: 660, height: 140 } as const;

// DESIGN.md §3.1 토큰. 렌더러는 CSS 변수를 읽지 않으므로 값을 그대로 둔다.
const C = {
  bg: '#ECE8E1',
  paper: '#F5F2EB',
  ink: '#1D1B18',
  stamp: '#C2381F',
  stampBlue: '#2E4A8C',
  goldPaper: '#E7CF8A',
  goldInk: '#3B2A10',
};

const G11 = 'Galmuri11, monospace';
const G9 = 'Galmuri9, monospace';
const MONO = '"IBM Plex Mono", monospace';
const font = (weight: number, size: number, family: string) => `${weight} ${size}px ${family}`;

/** Canvas에 그리기 전에 document.fonts.load()로 불러올 폰트 (DESIGN.md §3.2) */
export const RECEIPT_FONTS = [
  font(400, 11, G11),
  font(700, 15, G11),
  font(400, 9, G9),
  font(600, 11, MONO),
] as const;

export function receiptSize(d: ReceiptData): { width: number; height: number } {
  return { width: W * RECEIPT_SCALE, height: Math.ceil(layout(d).h * RECEIPT_SCALE) };
}

// ---- 레이아웃 (CSS px). 시안(receipt-variants.html)의 마진 겹침까지 같게 맞춘 값 ----

function layout(d: ReceiptData) {
  let y = 18;
  const brand = y + 11.625;
  y += 23.25;
  const sub = y + 6.975;
  y += 13.95;
  y += 8;
  const dash1 = y;
  y += 9;
  const no = y + 6.975;
  y += 13.95;
  let note = 0;
  if (d.reappraisal) {
    y += 4;
    note = y;
    y += 20;
  }
  y += 8;
  const dash2 = y;
  y += 9;
  const rows: number[] = [];
  for (let i = 0; i < 4; i++) {
    rows.push(y);
    y += 30.05;
  }
  y += 4; // 마지막 막대 아래 5px 여백이 이중선 위 9px 여백과 겹침
  const dbl = y;
  y += 12;
  const label = y + 8.525;
  y += 17.05 + 6;
  const total = y + 28;
  y += 56 + 4;
  const tier = y + 9.3;
  y += 18.6 + 8;
  const dash3 = y;
  y += 9;
  const memo = y;
  y += 50.4 + 8;
  const dash4 = y;
  y += 9;
  const barcode = y;
  y += 34;
  const hashtag = y + 6.975;
  y += 13.95 + 5;
  const fine = y + 6;
  y += 12 + 16;
  return { brand, sub, dash1, no, note, dash2, rows, dbl, label, total, tier, dash3, memo, dash4, barcode, hashtag, fine, h: y };
}

// ---- 도구 ----

function lcg(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function textWidth(ctx: Ctx2D, s: string, f: string, sp = 0) {
  ctx.font = f;
  if (!sp) return ctx.measureText(s).width;
  let w = 0;
  for (const ch of s) w += ctx.measureText(ch).width + sp;
  return w;
}

/** 글자 간격은 ctx.letterSpacing(Safari 미지원)을 쓰지 않고 한 글자씩 그린다. */
function text(
  ctx: Ctx2D,
  s: string,
  x: number,
  y: number,
  f: string,
  opt: { sp?: number; align?: 'left' | 'center' | 'right'; base?: 'middle' | 'alphabetic' } = {},
) {
  const sp = opt.sp ?? 0;
  const w = textWidth(ctx, s, f, sp);
  let cx = opt.align === 'center' ? x - w / 2 : opt.align === 'right' ? x - w : x;
  ctx.font = f;
  ctx.textAlign = 'left';
  ctx.textBaseline = opt.base ?? 'middle';
  if (!sp) {
    ctx.fillText(s, cx, y);
  } else {
    for (const ch of s) {
      ctx.fillText(ch, cx, y);
      cx += ctx.measureText(ch).width + sp;
    }
  }
  return w;
}

function hline(ctx: Ctx2D, x1: number, x2: number, y: number, dash: number[], alpha: number) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x1, y + 0.5);
  ctx.lineTo(x2, y + 0.5);
  ctx.stroke();
  ctx.restore();
}

// ---- 막대 (DESIGN.md §4.2). 글리프 없이 사각형으로 그린다 ----

function bar(ctx: Ctx2D, x0: number, y: number, v: number) {
  const full = Math.floor(v / 10);
  const rem = v - full * 10;
  for (let i = 0; i < 10; i++) {
    const x = x0 + i * 10;
    if (i < full) {
      ctx.fillRect(x, y, 9, 7);
    } else if (i === full && rem >= 5) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, 9, 7);
      ctx.clip();
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let t = -7; t < 10; t += 3.54) {
        ctx.moveTo(x + t, y);
        ctx.lineTo(x + t + 7, y + 7);
      }
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, 8, 6);
      ctx.restore();
    }
  }
}

// ---- 도장 (DESIGN.md §4.3) ----

/** 잉크 번짐: 선을 3px 조각으로 쪼개 ±0.25px 흔들고 약 8%를 비운다. 난수는 해시 시드. */
function inkLine(ctx: Ctx2D, rnd: () => number, x1: number, y1: number, x2: number, y2: number, lw: number) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(1, Math.round(len / 5));
  const nx = -(y2 - y1) / len;
  const ny = (x2 - x1) / len;
  // 꼭짓점을 공유해 끊김 없이 이어지는 흔들림, 조각 일부만 비운다
  const j = Array.from({ length: n + 1 }, () => (rnd() - 0.5) * 0.5);
  const pt = (i: number) => [x1 + ((x2 - x1) * i) / n + nx * j[i]!, y1 + ((y2 - y1) * i) / n + ny * j[i]!] as const;
  ctx.lineWidth = lw;
  for (let i = 0; i < n; i++) {
    if (rnd() < 0.08) continue;
    const [ax, ay] = pt(i);
    const [bx, by] = pt(i + 1);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
}

function inkRect(ctx: Ctx2D, rnd: () => number, x: number, y: number, w: number, h: number, lw: number) {
  inkLine(ctx, rnd, x - lw / 2, y, x + w + lw / 2, y, lw);
  inkLine(ctx, rnd, x + w, y, x + w, y + h, lw);
  inkLine(ctx, rnd, x + w + lw / 2, y + h, x - lw / 2, y + h, lw);
  inkLine(ctx, rnd, x, y + h, x, y, lw);
}

function inkCircle(ctx: Ctx2D, rnd: () => number, r: number, lw: number) {
  const n = Math.max(8, Math.round((2 * Math.PI * r) / 5));
  const j = Array.from({ length: n }, () => (rnd() - 0.5) * 0.5);
  const pt = (i: number) => {
    const a = (i / n) * 2 * Math.PI;
    const rr = r + j[i % n]!;
    return [Math.cos(a) * rr, Math.sin(a) * rr] as const;
  };
  ctx.lineWidth = lw;
  for (let i = 0; i < n; i++) {
    if (rnd() < 0.08) continue;
    const [ax, ay] = pt(i);
    const [bx, by] = pt(i + 1);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
}

function stampSpace(ctx: Ctx2D, cx: number, cy: number, deg: number, alpha: number, color: string, fn: () => void) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.setLineDash([]);
  fn();
  ctx.restore();
}

/** k: 크기 배율 (영수증 1, 미니 배지 작게) */
function gradeStamp(ctx: Ctx2D, d: ReceiptData, cx: number, cy: number, k = 1) {
  const rnd = lcg(d.hash + 11);
  stampSpace(ctx, cx, cy, -10, 0.85, C.stamp, () => {
    ctx.scale(k, k);
    inkRect(ctx, rnd, -28 + 1.25, -28 + 1.25, 53.5, 53.5, 2.5);
    inkRect(ctx, rnd, -28 + 5, -28 + 5, 46, 46, 1);
    text(ctx, d.grade, 0, -5, font(600, 28, MONO), { align: 'center' });
    text(ctx, 'GRADE', 0, 15.5, font(600, 7, MONO), { align: 'center', sp: 1.4 });
  });
}

function rareStamp(ctx: Ctx2D, d: ReceiptData, top: number) {
  const f = font(600, 11, MONO);
  const sp = 1.54;
  const tw = textWidth(ctx, 'RARE', f, sp);
  const w = tw + 16 + 5;
  const h = 17.05 + 5 + 5;
  const rnd = lcg(d.hash + 23);
  stampSpace(ctx, W - 8 - w / 2, top + h / 2, 10, 0.82, C.stamp, () => {
    inkRect(ctx, rnd, -w / 2 + 1.25, -h / 2 + 1.25, w - 2.5, h - 2.5, 2.5);
    inkRect(ctx, rnd, -w / 2 + 4.5, -h / 2 + 4.5, w - 9, h - 9, 1);
    text(ctx, 'RARE', -w / 2 + 2.5 + 8, -h / 2 + 14, f, { sp });
  });
}

function dateStamp(ctx: Ctx2D, d: ReceiptData, cx: number, cy: number) {
  const key = d.anniversary!;
  const rnd = lcg(d.hash + 37);
  stampSpace(ctx, cx, cy, -12, 0.8, C.stampBlue, () => {
    inkCircle(ctx, rnd, 25, 2);
    inkCircle(ctx, rnd, 20.5, 1);
    text(ctx, key, 0, -5, font(600, 12, MONO), { align: 'center' });
    text(ctx, ANNIVERSARY_NAMES[key], 0, 7.5, font(400, 8, G9), { align: 'center' });
  });
}

// ---- 종이 ----

function zigzag(ctx: Ctx2D, h: number) {
  const t = 7;
  const st = 10;
  ctx.beginPath();
  for (let x = 0; x <= W; x += st) {
    const y = (x / st) % 2 ? 0 : t;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let x = W; x >= 0; x -= st) ctx.lineTo(x, h - ((x / st) % 2 ? 0 : t));
  ctx.closePath();
}

/** CSS linear-gradient(115deg, ...)와 같은 방향의 Canvas 그라디언트 */
function cssGradient(ctx: Ctx2D, deg: number, w: number, h: number) {
  const a = (deg * Math.PI) / 180;
  const dx = Math.sin(a);
  const dy = -Math.cos(a);
  const len = Math.abs(w * dx) + Math.abs(h * dy);
  return ctx.createLinearGradient(w / 2 - (dx * len) / 2, h / 2 - (dy * len) / 2, w / 2 + (dx * len) / 2, h / 2 + (dy * len) / 2);
}

/** 금박 광택 (DESIGN.md §6.2, 유일한 그라디언트 예외) */
function goldSheen(ctx: Ctx2D, h: number) {
  const bands: [number, number, number, number][] = [
    [0.3, 0.46, 0.6, 0.55],
    [0.62, 0.7, 0.78, 0.3],
  ];
  for (const [s, m, e, a] of bands) {
    const g = cssGradient(ctx, 115, W, h);
    g.addColorStop(s, 'rgba(255,250,225,0)');
    g.addColorStop(m, `rgba(255,250,225,${a})`);
    g.addColorStop(e, 'rgba(255,250,225,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, h);
  }
}

/**
 * 종이 질감: 타일 PNG 대신 고정 시드 점 노이즈를 곱하기로 겹친다.
 * 에셋·캔버스 팩토리가 필요 없고 PNG 용량이 작다. 시드는 고정이라 모든 영수증이 같은 결을 가진다.
 */
function grain(ctx: Ctx2D, h: number) {
  const rnd = lcg(0x5eed);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = 'rgb(140,133,120)';
  const n = Math.round(W * h * 0.02);
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = 0.04 + rnd() * 0.1;
    ctx.fillRect(Math.floor(rnd() * W * 2) / 2, Math.floor(rnd() * h * 2) / 2, 1, 1);
  }
  ctx.restore();
}

// ---- 영수증 ----

export function renderReceipt(ctx: Ctx2D, d: ReceiptData, options: RenderOptions): void {
  const L = layout(d);
  const k = d.isGold ? C.goldInk : C.ink;
  const p = d.isGold ? C.goldPaper : C.paper;

  ctx.save();
  ctx.setTransform(RECEIPT_SCALE, 0, 0, RECEIPT_SCALE, 0, 0);
  if (!options.transparent) {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, Math.ceil(L.h * RECEIPT_SCALE) / RECEIPT_SCALE);
  }
  zigzag(ctx, L.h);
  ctx.clip();
  ctx.fillStyle = p;
  ctx.fillRect(0, 0, W, L.h);
  if (d.isGold) goldSheen(ctx, L.h);

  ctx.fillStyle = k;
  ctx.strokeStyle = k;
  ctx.setLineDash([]);
  const cx = W / 2;
  const x0 = 16;
  const x1 = W - 16;

  text(ctx, d.brand ?? T.brand, cx, L.brand, font(700, 15, G11), { align: 'center', sp: 0.9 });
  text(ctx, d.isGold ? T.subtitleGold : T.subtitle, cx, L.sub, font(400, 9, G9), { align: 'center', sp: 0.36 });
  hline(ctx, x0, x1, L.dash1, [3, 3], 0.8);

  text(ctx, `NO. ${d.receiptNo}`, x0, L.no, font(400, 9, G9), { sp: 0.36 });
  text(ctx, d.dateTime, x1, L.no, font(400, 9, G9), { align: 'right', sp: 0.36 });
  if (d.reappraisal) {
    const nf = font(400, 9, G9);
    const bw = textWidth(ctx, T.reappraisal, nf) + 14;
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - bw / 2 + 0.5, L.note + 0.5, bw - 1, 19);
    text(ctx, T.reappraisal, cx, L.note + 10, nf, { align: 'center' });
  }
  hline(ctx, x0, x1, L.dash2, [3, 3], 0.8);

  const vals = [d.subjects.crisp, d.subjects.impact, d.subjects.density, d.subjects.decay];
  vals.forEach((v, i) => {
    const y = L.rows[i]!;
    const lf = font(400, 11, G11);
    const lw = text(ctx, T.subjects[i]!, x0, y + 8.525, lf);
    const num = v.toFixed(1);
    const nw = text(ctx, num, x1, y + 8.525, font(600, 11, MONO), { align: 'right' });
    ctx.save();
    ctx.setLineDash([1, 1]);
    hline(ctx, x0 + lw + 6, x1 - nw - 6, y + 12.5, [1, 1], 0.6);
    ctx.restore();
    bar(ctx, x0, y + 18.05, v);
  });

  ctx.lineWidth = 1;
  hline(ctx, x0, x1, L.dbl, [], 1);
  hline(ctx, x0, x1, L.dbl + 2, [], 1);
  text(ctx, T.totalLabel, cx, L.label, font(400, 11, G11), { align: 'center', sp: 1.1 });

  // 총점 + 등급 도장 (한 줄, 가운데 정렬, 도장이 숫자를 가리지 않음)
  const big = d.score.toFixed(1) + (d.overCap ? '+' : '');
  const bigFont = font(700, 46, G11);
  const bigSp = -0.92;
  const unitFont = font(700, 18, G11);
  const bw = textWidth(ctx, big, bigFont, bigSp);
  const uw = textWidth(ctx, '점', unitFont) + 2;
  const gw = bw + uw + 10 + 56;
  const gx = cx - gw / 2;
  text(ctx, big, gx, L.total, bigFont, { sp: bigSp });
  text(ctx, '점', gx + bw + 2, L.total + 9.8, unitFont);
  const stampX = gx + bw + uw + 10 + 28;

  text(ctx, d.title, cx, L.tier, font(700, 12, G11), { align: 'center' });
  hline(ctx, x0, x1, L.dash3, [3, 3], 0.8);
  d.comments.forEach((c, i) => text(ctx, `> ${c}`, x0, L.memo + 8.4 + 16.8 * i, font(400, 10.5, G11)));
  hline(ctx, x0, x1, L.dash4, [3, 3], 0.8);

  // 장식용 바코드: 해시 시드 LCG (스캔용 아님)
  let s = (d.hash % 2147483646) + 1;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  let bx = 30;
  while (bx < 220) {
    const bwid = 1 + Math.floor(r() * 3);
    const gap = 1 + Math.floor(r() * 2.4);
    if (bx + bwid > 220) break;
    ctx.fillRect(bx, L.barcode, bwid, 30);
    bx += bwid + gap;
  }
  text(ctx, d.hashtag ?? T.hashtag, cx, L.hashtag, font(400, 9, G9), { align: 'center', sp: 0.36 });
  ctx.globalAlpha = 0.7;
  text(ctx, T.fine, cx, L.fine, font(400, 8, G9), { align: 'center' });
  ctx.globalAlpha = 1;

  gradeStamp(ctx, d, stampX, L.total);
  if (d.isGold) rareStamp(ctx, d, 18);
  if (d.anniversary) {
    // 골드와 겹치면 날짜 도장을 바코드 왼쪽 위로 옮긴다 (DESIGN.md §4.3)
    if (d.isGold) dateStamp(ctx, d, 44, L.barcode + 2);
    else dateStamp(ctx, d, W - 8 - 26, 8 + 26);
  }

  grain(ctx, L.h);
  ctx.restore();
}

// ---- 미니 배지 (DESIGN.md §4.4) ----

/** 폭·높이는 BADGE_SIZE 고정. 글이 길면 비율을 줄여 맞춘다. 배지는 사각형이라 transparent 옵션은 영향이 없다. */
export function renderBadge(ctx: Ctx2D, d: ReceiptData, _options: RenderOptions): void {
  const w = BADGE_SIZE.width / RECEIPT_SCALE;
  const h = BADGE_SIZE.height / RECEIPT_SCALE;
  const k = d.isGold ? C.goldInk : C.ink;
  const bigF = font(700, 18, G11);
  const smallF = font(400, 12, G11);
  // 점수 → 등급 도장 → 칭호 순. 도장 칸 폭은 도장(56 × 배율)에 회전 여유를 더한 값
  const STAMP_K = 0.62;
  const stampW = 56 * STAMP_K + 4;
  const parts: [string, string][] = [
    [`${d.score.toFixed(1)}${d.overCap ? '+' : ''}점`, bigF],
    [`${d.grade === 'S' ? T.overloadBadge : d.title} · ${d.isGold ? 'GOLD' : 'CRISP'}`, smallF],
  ];
  const gap = 8;
  const widths = parts.map(([s, f]) => textWidth(ctx, s, f));
  const tw = widths[0]! + stampW + widths[1]! + gap * 2;
  const fit = Math.min(1, (w - 26) / tw);

  ctx.save();
  ctx.setTransform(RECEIPT_SCALE, 0, 0, RECEIPT_SCALE, 0, 0);
  ctx.fillStyle = d.isGold ? C.goldPaper : C.paper;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = k;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  ctx.setLineDash([]);
  ctx.fillStyle = k;
  ctx.translate(w / 2, h / 2 + 6);
  ctx.scale(fit, fit);
  let x = -tw / 2;
  text(ctx, parts[0]![0], x, 0, parts[0]![1], { base: 'alphabetic' });
  x += widths[0]! + gap;
  gradeStamp(ctx, d, x + stampW / 2, -6, STAMP_K); // 글자 중심 높이에 맞춘다
  x += stampW + gap;
  text(ctx, parts[1]![0], x, 0, parts[1]![1], { base: 'alphabetic' });
  ctx.restore();
}
