import defaultCalibration from './calibration.json';
import { analyzeSignal, removeDc, rmsDb, type Params, type Step } from './dsp';

export { CRISP_LABEL, CRISP_VERSION } from './version';
export { analyzeSignal, type Analysis, type Params, type Step } from './dsp';

export type Grade = 'S' | 'A+' | 'A' | 'B+' | 'B' | 'C+' | 'C' | 'D' | 'F';

type Subjects = { crisp: number; impact: number; density: number; decay: number };
const KEYS = ['crisp', 'impact', 'density', 'decay'] as const;

export type ScoreResult =
  | { ok: false; code: 'TOO_SHORT' | 'NO_CRUNCH' | 'SILENT' }
  | {
      ok: true;
      calibVersion: string;
      score: number; // 0~99.9
      overCap: boolean; // 99.9를 넘어 잘렸다 (점수 자리에 99.9+로 표시)
      grade: Grade;
      subjects: Subjects; // 0~99.9
      raw: Subjects; // 원시 특징 (GA4 전송용)
      measures: { crunchPerSec: number; peakOverFloorDb: number; decayMs: number }; // 코멘트 실측 수치
      validSteps: number;
      hash: number; // FNV-1a 32bit
      isGold: boolean;
    };

export type Calibration = {
  version: string;
  params: Params;
  weights: Subjects;
  cdf: Record<keyof Subjects | 'total', number[]>; // 21개 분위점 p0, p5, ..., p100
  zStats: Record<keyof Subjects, { mean: number; std: number }>;
  /** 총점 T가 from보다 낮으면 점수가 from의 점수에서 T 1당 slope점씩 내려간다 (눈에 띄게 눅눅한 영상은 60점 아래로, D-44) */
  lowTail?: { from: number; slope: number };
};

export type Stage = 'floor' | 'onsets' | 'subjects';
export type ScoreOptions = {
  calibration?: Calibration;
  onStage?: (stage: Stage, info?: { validSteps: number }) => void;
  /** 보정 실험용. 기본값은 TOP_STEPS */
  topSteps?: number;
};

export const calibration = defaultCalibration as unknown as Calibration;
export const SAMPLE_RATE = 22050;
/** ⑦ 대표 밟기: 가장 좋은 밟기 몇 개의 평균을 쓸지 (SCORING.md §⑦, D-31) */
export const TOP_STEPS = 3;
const MAX_SEC = 15;

/** 유효숫자 4자리 (플랫폼 간 미세 차이 흡수, §8.1) */
export const sig4 = (x: number) => Number(x.toPrecision(4));
const round1 = (x: number) => Math.round(x * 10) / 10;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

const rawOf = (s: Step): Subjects => ({ crisp: s.hfRatio, impact: s.impact, density: s.density, decay: s.decayMs });

/** 21개 분위점 표로 0~1 분위 (구간 선형 보간) */
export function cdf(table: number[], x: number): number {
  const n = table.length - 1;
  if (x <= table[0]!) return 0;
  if (x >= table[n]!) return 1;
  let i = 0;
  while (x >= table[i + 1]!) i++;
  return (i + (x - table[i]!) / (table[i + 1]! - table[i]!)) / n;
}

/** 표준정규 역누적분포 (Acklam 근사, 상대오차 < 1.2e-9) */
export function invNorm(p: number): number {
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const tail = (q: number) =>
    (((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q + c[5]!) / ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1);
  if (p < 0.02425) return tail(Math.sqrt(-2 * Math.log(p)));
  if (p > 1 - 0.02425) return -tail(Math.sqrt(-2 * Math.log(1 - p)));
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0]! * r + a[1]!) * r + a[2]!) * r + a[3]!) * r + a[4]!) * r + a[5]!) * q) /
    (((((b[0]! * r + b[1]!) * r + b[2]!) * r + b[3]!) * r + b[4]!) * r + 1);
}

/**
 * 점수 분포: 총점 분위 p → SCORE_MEAN + 표준편차 × Φ⁻¹(p). 위쪽(z>0)과 아래쪽(z<0) 표준편차가 다르다.
 * - 평균을 올리면 전체 점수가 후해진다. 아래쪽 표준편차는 보정 표의 최저 근처(p = 0.05%)가 50점이 되도록 잡았다.
 * - 99.9를 넘는 값은 99.9로 자르고(점수 자리에 `99.9+`로 표시, overCap) 99.0 이상은 숨은 등급 S다.
 * - 보정 표의 최저 샘플보다 더 나쁜 영상은 50점 아래로 내려간다 (totalQuantile).
 */
export const SCORE_MEAN = 80;
export const SCORE_STD_UP = 7.5;
export const SCORE_STD_DOWN = 9.12;
export const SCORE_CAP = 99.9;
export const S_MIN = 99.0;
const P_MIN = 0.0005;
const P_MAX = 0.9995;
/** 총점이 보정 표 최저보다 이만큼 낮아질 때마다 분위가 10배씩 작아진다 (눅눅한 영상의 50점 아래 구간) */
const LOW_TAIL_T_PER_DECADE = 5;

const scoreAtZ = (z: number) => SCORE_MEAN + (z >= 0 ? SCORE_STD_UP : SCORE_STD_DOWN) * z;

/** 등급 경계의 분위점(상위 3·10·20·35·50·70·90%)의 z값. 경계 점수 = scoreAtZ(z) (SCORING.md §6) */
const GRADE_Z: [number, Grade][] = [[1.8808, 'A+'], [1.2816, 'A'], [0.8416, 'B+'], [0.3853, 'B'], [0, 'C+']];
/** C와 D는 분위가 아니라 고정 점수다: 점수가 68인데 F인 어색함을 없앤다 (F는 60 미만, D-44) */
export const GRADE_CUTOFFS: [number, Grade][] = [...GRADE_Z.map(([z, g]): [number, Grade] => [round1(scoreAtZ(z)), g]), [72, 'C'], [60, 'D']];

/** 표시 점수(소수 1자리) → 등급. 경계값과 같으면 위 등급. 99.0 이상은 숨은 등급 S */
export function gradeOf(score: number): Grade {
  if (score >= S_MIN) return 'S';
  return GRADE_CUTOFFS.find(([min]) => score >= min)?.[1] ?? 'F';
}

/** 총점 T → 분위 p. 표의 최솟값 아래는 분위를 계속 줄여 점수가 50 아래로 이어지게 한다 (경계에서 연속) */
export function totalQuantile(table: number[], t: number): number {
  const lo = table[0]!;
  return t < lo ? P_MIN * 10 ** (-(lo - t) / LOW_TAIL_T_PER_DECADE) : Math.max(P_MIN, cdf(table, t));
}

/** 총점 분위 p → 바삭점수. 0~99.9로 자르고, 99.9를 넘었으면 overCap */
export function scoreFromQuantile(p: number): { score: number; overCap: boolean } {
  const raw = round1(scoreAtZ(invNorm(clamp(p, 1e-12, P_MAX))));
  return { score: clamp(raw, 0, SCORE_CAP), overCap: raw > SCORE_CAP };
}

/** FNV-1a 32bit over 반올림 특징 4개 + 유효 밟기 수 + 길이(0.1초) */
export function analysisHash(raw: Subjects, validSteps: number, durationSec: number): number {
  const str = [...KEYS.map((k) => String(sig4(raw[k]))), String(validSteps), durationSec.toFixed(1)].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** 모노 PCM(22,050Hz 권장) → ScoreResult. 파이프라인 ①~⑩ */
export function score(input: Float32Array, sampleRate = SAMPLE_RATE, opts: ScoreOptions = {}): ScoreResult {
  const cal = opts.calibration ?? calibration;
  const samples = input.subarray(0, Math.floor(MAX_SEC * sampleRate));
  if (samples.length < sampleRate) return { ok: false, code: 'TOO_SHORT' };
  if (rmsDb(removeDc(samples)) < -60) return { ok: false, code: 'SILENT' };

  const { steps } = analyzeSignal(samples, sampleRate, cal.params, { onFloor: () => opts.onStage?.('floor') });
  const valid = steps.filter((s) => s.valid);
  opts.onStage?.('onsets', { validSteps: valid.length });
  if (valid.length === 0) return { ok: false, code: 'NO_CRUNCH' };

  // ⑦ z-점수 가중 합으로 상위 3개 (같으면 앞선 밟기)
  const rank = (s: Step) => {
    const r = rawOf(s);
    return KEYS.reduce((sum, k) => sum + cal.weights[k] * ((r[k] - cal.zStats[k].mean) / cal.zStats[k].std), 0);
  };
  const top = valid
    .map((s, i) => ({ s, i, z: rank(s) }))
    .sort((a, b) => b.z - a.z || a.i - b.i)
    .slice(0, opts.topSteps ?? TOP_STEPS)
    .map((t) => t.s);
  const mean = (f: (s: Step) => number) => sig4(top.reduce((sum, s) => sum + f(s), 0) / top.length);
  const raw: Subjects = { crisp: mean((s) => s.hfRatio), impact: mean((s) => s.impact), density: mean((s) => s.density), decay: mean((s) => s.decayMs) };

  // ⑧ 과목 점수, ⑨ 총점
  const subjects = Object.fromEntries(KEYS.map((k) => [k, round1(clamp(100 * cdf(cal.cdf[k], raw[k]), 0, 99.9))])) as Subjects;
  opts.onStage?.('subjects');
  const total = KEYS.reduce((sum, k) => sum + cal.weights[k] * subjects[k], 0);
  let { score: finalScore, overCap } = scoreFromQuantile(totalQuantile(cal.cdf.total, total));
  const tail = cal.lowTail;
  if (tail && total < tail.from) {
    const base = scoreFromQuantile(totalQuantile(cal.cdf.total, tail.from)).score;
    finalScore = Math.max(0, round1(base - tail.slope * (tail.from - total)));
    overCap = false;
  }

  // ⑩ 등급·해시·골드
  const hash = analysisHash(raw, valid.length, round1(samples.length / sampleRate));
  return {
    ok: true,
    calibVersion: cal.version,
    score: finalScore,
    overCap,
    grade: gradeOf(finalScore),
    subjects,
    raw,
    measures: {
      crunchPerSec: Math.round(raw.density),
      peakOverFloorDb: round1(mean((s) => s.peakOverFloorDb)),
      decayMs: Math.round(raw.decay),
    },
    validSteps: valid.length,
    hash,
    isGold: hash % 100 === 0,
  };
}
