import { renderBadge, renderReceipt, receiptSize, BADGE_SIZE, RECEIPT_FONTS } from 'receipt';
import type { ReceiptData } from 'receipt';

export type ShareMethod = 'webshare' | 'clipboard' | 'long_press';

/** 파일 이름 규칙 (DESIGN.md §4.4): basakscore-924-1019-0427.png */
export function stickerFileName(d: ReceiptData): string {
  const s = d.score === null ? 'err' : String(Math.round(d.score * 10));
  return `basakscore-${s}-${d.receiptNo}.png`;
}

async function toPng(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): Promise<Blob> {
  await Promise.all(RECEIPT_FONTS.map((f) => document.fonts.load(f, '바삭점수 CRISP 0123456789')));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'),
  );
}

export function stickerBlob(d: ReceiptData, transparent = true): Promise<Blob> {
  const { width, height } = receiptSize(d);
  return toPng(width, height, (ctx) => renderReceipt(ctx, d, { transparent }));
}

export function badgeBlob(d: ReceiptData): Promise<Blob> {
  return toPng(BADGE_SIZE.width, BADGE_SIZE.height, (ctx) => renderBadge(ctx, d, { transparent: false }));
}

/**
 * 1순위: Web Share 파일 공유. 불가·실패하면 null → 호출 쪽이 길게 눌러 저장(2순위)으로 넘어간다.
 * 사용자가 공유 시트를 닫은 경우(AbortError)는 'cancelled'.
 */
export async function shareFile(blob: Blob, name: string): Promise<'webshare' | 'cancelled' | null> {
  const file = new File([blob], name, { type: 'image/png' });
  if (!navigator.canShare?.({ files: [file] })) return null;
  try {
    await navigator.share({ files: [file] });
    return 'webshare';
  } catch (e) {
    return (e as DOMException).name === 'AbortError' ? 'cancelled' : null;
  }
}

export async function copyImage(blob: Blob): Promise<boolean> {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}
