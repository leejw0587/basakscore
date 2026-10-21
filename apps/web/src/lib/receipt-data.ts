/** ScoreResult + 앱 계층 값(시각·재감정·기념일) → 영수증 데이터. COPY.md §3 코멘트 조합 포함 */
import type { Grade, ScoreResult } from 'scoring';
import { CRISP_LABEL } from 'scoring/src/version';
import type { AnniversaryKey, ReceiptData } from 'receipt';
import {
  ADVICE_LINES,
  ANNIVERSARY_ADVICE,
  ESTIMATE_LINES,
  GOLD_LINES,
  MEASURE_LINE,
  OVERLOAD_LINES,
  SUBJECT_KEYS,
  TITLES,
  WEAKNESS_LINE,
  type Band,
  type SubjectKey,
} from './copy';
import { anniversaryOf, kstParts } from './easter';

export type ScoreOk = Extract<ScoreResult, { ok: true }>;

const WEAK_GAP = 25; // 가장 낮은 과목이 나머지 평균보다 이만큼 낮으면 약점 문장
const bandOf = (g: Grade): Band => (g === 'A+' || g === 'A' || g === 'S' ? 'top' : g === 'C' || g === 'D' || g === 'F' ? 'low' : 'mid');
/** 같은 칸의 후보가 여럿이면 해시로 고른다. 줄마다 다른 비트를 쓴다 */
const pick = <T>(list: readonly T[], hash: number, shift: number): T => list[(hash >>> shift) % list.length]!;

/** 우선순위: S > 골드 > 기념일 > 일반 (COPY.md §3.1). 줄당 18자 이하 */
export function composeComments(r: ScoreOk, anniversary: AnniversaryKey | null): ReceiptData['comments'] {
  if (r.grade === 'S') return OVERLOAD_LINES;
  const s = r.subjects;
  const top = SUBJECT_KEYS.reduce<SubjectKey>((a, k) => (s[k] > s[a] ? k : a), 'crisp');
  const low = SUBJECT_KEYS.reduce<SubjectKey>((a, k) => (s[k] < s[a] ? k : a), 'crisp');
  const othersMean = SUBJECT_KEYS.filter((k) => k !== low).reduce((sum, k) => sum + s[k], 0) / 3;

  const line1 = MEASURE_LINE[top]({
    crispPct: Math.round(r.raw.crisp * 100),
    peakDb: Math.round(r.measures.peakOverFloorDb),
    crunchPerSec: r.measures.crunchPerSec,
    decayMs: r.measures.decayMs,
  });
  const line2 = r.isGold
    ? GOLD_LINES.estimate
    : othersMean - s[low] >= WEAK_GAP
      ? WEAKNESS_LINE[low]
      : pick(ESTIMATE_LINES[bandOf(r.grade)], r.hash, 0);
  const line3 = r.isGold ? GOLD_LINES.advice : anniversary ? ANNIVERSARY_ADVICE[anniversary] : pick(ADVICE_LINES[r.grade], r.hash, 8);
  return [line1, line2, line3];
}

const two = (n: number) => String(n).padStart(2, '0');

/** now와 reappraisal은 앱이 정해서 넘긴다 (렌더링 경로에 시각·저장소를 두지 않는다) */
export function buildReceiptData(r: ScoreOk, now: Date, reappraisal: boolean): ReceiptData {
  const t = kstParts(now);
  const anniversary = anniversaryOf(now);
  return {
    grade: r.grade,
    score: r.score,
    overCap: r.overCap,
    subjects: r.subjects,
    hash: r.hash,
    isGold: r.isGold,
    receiptNo: `${two(t.month)}${two(t.day)}-${String(r.hash % 10000).padStart(4, '0')}`,
    dateTime: `${t.year}.${two(t.month)}.${two(t.day)} ${two(t.hour)}:${two(t.minute)}`,
    title: TITLES[r.grade],
    comments: composeComments(r, anniversary),
    anniversary,
    reappraisal,
    brand: CRISP_LABEL,
  };
}
