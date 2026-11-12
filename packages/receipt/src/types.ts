import type { Grade } from 'scoring';

export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export type AnniversaryKey = '10.31' | '11.11' | '11.19';

/**
 * 영수증에 그릴 모든 값. 렌더러는 시각·저장소·난수를 모르므로
 * 번호·시각·코멘트·기념일·재감정은 앱 계층이 만들어서 넘긴다.
 */
export interface ReceiptData {
  grade: Grade;
  score: number;
  /** 99.9를 넘어 잘린 점수. 점수 자리에 `99.9+`로 그린다 */
  overCap?: boolean;
  subjects: { crisp: number; impact: number; density: number; decay: number };
  /** 분석 해시 (FNV-1a 32bit). 바코드·도장 잉크 번짐의 시드 */
  hash: number;
  isGold: boolean;
  /** `NO.` 뒤의 값. 예: `1019-0427` */
  receiptNo: string;
  /** 예: `2026.10.19 17:42` (한국 시간, 앱 계층에서 포맷) */
  dateTime: string;
  /** 등급 칭호 (COPY.md §2). 예: `레전드 바삭` */
  title: string;
  /** CRISP 코멘트 3줄, 각 18자 이하. `> ` 접두는 렌더러가 붙인다 */
  comments: readonly [string, string, string];
  anniversary: AnniversaryKey | null;
  reappraisal: boolean;
  /** 맨 위 브랜드 글자. 없으면 `CRISP v1.0`. 앱이 현재 CRISP 버전으로 채운다 */
  brand?: string;
  /** 해시태그·주소 줄. 없으면 기본 문구 (`RECEIPT_TEXT.hashtag`) */
  hashtag?: string;
}

export interface RenderOptions {
  /** 종이 바깥을 투명으로 둘지 (DESIGN.md §4.4). false면 `--bg`로 채운다 */
  transparent: boolean;
}
