export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

// 데이터 형태는 영수증 렌더러 작업에서 정한다.
export type ReceiptData = Readonly<Record<string, unknown>>;

export interface RenderOptions {
  /** 종이 바깥을 투명으로 둘지 (DESIGN.md §4.4) */
  transparent: boolean;
}

export function renderReceipt(_ctx: Ctx2D, _data: ReceiptData, _options: RenderOptions): void {
  throw new Error('not implemented');
}

export function renderBadge(_ctx: Ctx2D, _data: ReceiptData, _options: RenderOptions): void {
  throw new Error('not implemented');
}
