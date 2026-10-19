import type { AnniversaryKey } from 'receipt';

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const ANNIVERSARIES: readonly string[] = ['10.31', '11.11', '11.19'];

/** 분석 시각을 한국 시간(UTC+9)의 날짜·시각 성분으로 바꾼다. 기기 시간대와 무관 */
export function kstParts(at: Date) {
  const k = new Date(at.getTime() + KST_OFFSET_MS);
  return { year: k.getUTCFullYear(), month: k.getUTCMonth() + 1, day: k.getUTCDate(), hour: k.getUTCHours(), minute: k.getUTCMinutes() };
}

/** 기념일 도장 판정 (DESIGN.md §6.1). 해시가 아니라 분석 시각 기준 */
export function anniversaryOf(at: Date): AnniversaryKey | null {
  const { month, day } = kstParts(at);
  const key = `${month}.${day}`;
  return ANNIVERSARIES.includes(key) ? (key as AnniversaryKey) : null;
}
