/**
 * 기준값 보정 v0 (SCORING.md §9.2)
 * samples/*.mov → 모노 22,050Hz PCM → packages/scoring 특징 추출 → 가중치 격자 탐색 → calibration.json
 *
 * 디코딩: macOS 내장 afconvert (ffmpeg 미설치 환경). 사람 점수는 파일명의 `_{N}점` 에서 읽는다.
 * 실행: pnpm calibrate
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  analyzeSignal,
  calibration as draft,
  cdf as cdfOf,
  SAMPLE_RATE as SR,
  score,
  TOP_STEPS,
  sig4,
  type Calibration,
  type Step,
} from '../packages/scoring/src/index.ts';
import { percentile } from '../packages/scoring/src/dsp.ts';

const ROOT = join(import.meta.dirname, '..');
const SAMPLES = join(ROOT, 'samples');
const CAL_OUT = join(ROOT, 'packages/scoring/src/calibration.json');
const RESULTS_OUT = join(import.meta.dirname, 'results-v0.json');
const CACHE = join(tmpdir(), 'basak-cal');
const KEYS = ['crisp', 'impact', 'density', 'decay'] as const;
type Key = (typeof KEYS)[number];
type Feat = Record<Key, number>;

/** afconvert → float32 WAV → Float32Array (캐시) */
export function decode(file: string): Float32Array {
  mkdirSync(CACHE, { recursive: true });
  const wav = join(CACHE, file.normalize('NFC').replace(/[^\w.가-힣-]/g, '_') + '.wav');
  if (!existsSync(wav)) execFileSync('afconvert', ['-f', 'WAVE', '-d', `LEF32@${SR}`, '-c', '1', join(SAMPLES, file), wav]);
  const buf = readFileSync(wav);
  for (let o = 12; o + 8 <= buf.length; ) {
    const id = buf.toString('ascii', o, o + 4);
    const size = buf.readUInt32LE(o + 4);
    if (id === 'data') {
      const bytes = buf.subarray(o + 8, o + 8 + size);
      return new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
    }
    o += 8 + size + (size & 1);
  }
  throw new Error(`data chunk 없음: ${file}`);
}

const featOf = (s: Step): Feat => ({ crisp: s.hfRatio, impact: s.impact, density: s.density, decay: s.decayMs });

/** 21개 분위점 (p0, p5, ..., p100) */
const quantiles = (xs: number[]) => Array.from({ length: 21 }, (_, i) => sig4(percentile(xs, i / 20)));

/** 평균 순위 (동점은 평균) */
function ranks(xs: number[]): number[] {
  const idx = xs.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]);
  const r = new Array<number>(xs.length);
  for (let i = 0; i < idx.length; ) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1]![0] === idx[i]![0]) j++;
    for (let k = i; k <= j; k++) r[idx[k]![1]] = (i + j) / 2;
    i = j + 1;
  }
  return r;
}
export function spearman(a: number[], b: number[]): number {
  const ra = ranks(a), rb = ranks(b);
  const n = a.length, ma = (n - 1) / 2;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) {
    num += (ra[i]! - ma) * (rb[i]! - ma);
    da += (ra[i]! - ma) ** 2;
    db += (rb[i]! - ma) ** 2;
  }
  return num / Math.sqrt(da * db);
}

/** 0.05 단위, 합 1, 각 0.05 이상 */
function weightGrid(): Feat[] {
  const out: Feat[] = [];
  for (let a = 1; a <= 17; a++)
    for (let b = 1; a + b <= 18; b++)
      for (let c = 1; a + b + c <= 19; c++) {
        const d = 20 - a - b - c;
        out.push({ crisp: a / 20, impact: b / 20, density: c / 20, decay: d / 20 });
      }
  return out;
}

// 대표 밟기 개수 실험: --top 1 (기본은 scoring의 TOP_STEPS), --top 99는 모든 유효 밟기의 평균
const topArg = process.argv.indexOf('--top');
const TOP = topArg >= 0 ? Number(process.argv[topArg + 1]) : TOP_STEPS;

// 판정 임계값 실험: --set minHfRatio=0.2,minPeakOverFloorDb=9
const setArg = process.argv[process.argv.indexOf('--set') + 1];
const params = { ...draft.params };
if (process.argv.includes('--set'))
  for (const kv of setArg!.split(',')) {
    const [k, v] = kv.split('=') as [keyof typeof params, string];
    (params as Record<string, unknown>)[k] = k === 'hfBandHz' ? v.split(':').map(Number) : Number(v); // hfBandHz=3000:8000
  }
const baseCal: Calibration = { ...draft, params };

// ── 1. 특징 추출 ─────────────────────────────────────
// samples/*.mov와 samples/Low-Score-Samples/*.mp4. 파일명에 `_{N}점`이 없는 영상(참고용 긴 영상)은 보정에서 뺀다.
// --set-only old|low 로 한쪽만 쓴다 (평가 기준이 다른 두 묶음 비교용: old는 영상 전체 인상, low는 낙엽 1개 기준)
const onlyArg = process.argv.indexOf('--only');
const only = onlyArg >= 0 ? process.argv[onlyArg + 1] : 'all';
const LOW = 'Low-Score-Samples';
const DIRECT = 'Direct'; // 직접 촬영 샘플 (아이폰 원본). --only direct 로 따로 평가
const SCORE_IN_NAME = /[_\s](\d+)점/; // `_92점`, ` 0점`
const listDir = (dir: string) =>
  readdirSync(join(SAMPLES, dir)).filter((f) => /\.(mov|mp4)$/i.test(f) && SCORE_IN_NAME.test(f.normalize('NFC'))).map((f) => join(dir, f));
const files = [
  ...(only === 'low' || only === 'direct' ? [] : listDir('')),
  ...(only === 'old' || only === 'direct' ? [] : listDir(LOW)),
  ...(only === 'old' || only === 'low' ? [] : listDir(DIRECT)),
].sort();
type Sample = { file: string; human: number; steps: Feat[]; durationSec: number; exception?: string };
const samples: Sample[] = files.map((file) => {
  const human = Number(SCORE_IN_NAME.exec(file.normalize('NFC'))?.[1]);
  if (!Number.isFinite(human)) throw new Error(`파일명에 점수 없음: ${file}`);
  const pcm = decode(file);
  const r = score(pcm, SR, { calibration: baseCal, topSteps: TOP });
  const base = { file, human, durationSec: Math.min(15, pcm.length / SR) };
  if (!r.ok) return { ...base, steps: [], exception: r.code };
  const steps = analyzeSignal(pcm.subarray(0, 15 * SR), SR, params).steps.filter((s) => s.valid).map(featOf);
  return { ...base, steps };
});
const usable = samples.filter((s) => !s.exception);
for (const s of samples.filter((x) => x.exception)) console.log(`예외 ${s.exception}: ${s.file}`);
console.log(`샘플 ${samples.length}개, 채점 가능 ${usable.length}개, 유효 밟기 ${usable.reduce((n, s) => n + s.steps.length, 0)}개`);

// ── 2. z-통계: 전 샘플 유효 밟기 합산 ─────────────────
const allSteps = usable.flatMap((s) => s.steps);
const zStats = Object.fromEntries(
  KEYS.map((k) => {
    const xs = allSteps.map((s) => s[k]);
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    const std = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length) || 1;
    return [k, { mean: sig4(mean), std: sig4(std) }];
  }),
) as Calibration['zStats'];

// ── 3. 가중치 격자 탐색 (score()와 같은 ⑦~⑨ 경로를 거친다) ──
const human = usable.map((s) => s.human);
/** ⑦ 상위 3개 평균 → 원시 특징 (index.ts와 같은 순위 규칙) */
function rawOf(s: Sample, weights: Feat): Feat {
  const z = (f: Feat) => KEYS.reduce((sum, k) => sum + weights[k] * ((f[k] - zStats[k].mean) / zStats[k].std), 0);
  const top = s.steps.map((f, i) => ({ f, i, z: z(f) })).sort((a, b) => b.z - a.z || a.i - b.i).slice(0, TOP);
  return Object.fromEntries(KEYS.map((k) => [k, sig4(top.reduce((a, t) => a + t.f[k], 0) / top.length)])) as Feat;
}
/** ⑧ 과목 점수 → ⑨ 가중 평균 T. 총점 CDF는 단조라 순위 상관은 T로 계산해도 같다 */
const totalOf = (cal: Calibration, r: Feat) =>
  KEYS.reduce((sum, k) => sum + cal.weights[k] * Math.round(Math.min(99.9, Math.max(0, 100 * cdfOf(cal.cdf[k], r[k]))) * 10) / 10, 0);
function evaluate(weights: Feat, train: Sample[] = usable) {
  const cal: Calibration = { ...baseCal, weights, zStats, cdf: { ...draft.cdf } };
  const raws = train.map((s) => rawOf(s, weights));
  for (const k of KEYS) cal.cdf[k] = quantiles(raws.map((r) => r[k]));
  const totals = raws.map((r) => totalOf(cal, r));
  cal.cdf.total = quantiles(totals);
  return { weights, rho: spearman(totals, train.map((s) => s.human)), cal };
}
const grid = weightGrid();
const results = grid.map((w) => evaluate(w)).sort((a, b) => b.rho - a.rho);
const best = results[0]!;
// 비교용: SCORING.md §⑨ 가중치 v0
const defaultRho = evaluate({ crisp: 0.35, impact: 0.25, density: 0.25, decay: 0.15 }).rho;

// 4겹 교차검증: 학습 샘플로 가중치·CDF를 정하고, 빠진 샘플의 T 순위를 모아 ρ (과적합 점검용, 결정에는 쓰지 않음)
const cvT: number[] = [], cvH: number[] = [];
for (let fold = 0; fold < 4; fold++) {
  const train = usable.filter((_, i) => i % 4 !== fold);
  const test = usable.filter((_, i) => i % 4 === fold);
  const { cal } = grid.map((w) => evaluate(w, train)).reduce((a, b) => (b.rho > a.rho ? b : a));
  for (const s of test) { cvT.push(totalOf(cal, rawOf(s, cal.weights))); cvH.push(s.human); }
}
const cvRho = spearman(cvT, cvH);
console.log(`교차검증 ρ=${cvRho.toFixed(3)}`);
const perFeature = Object.fromEntries(KEYS.map((k) => [k, spearman(usable.map((s) => {
  const top = [...s.steps].sort((a, b) => b[k] - a[k]).slice(0, TOP);
  return top.reduce((a, f) => a + f[k], 0) / top.length;
}), human)]));
console.log('과목별 단독 ρ (상위 3개 평균):', perFeature);
console.log(`기본 가중치 ρ=${defaultRho.toFixed(3)} · 최적 ρ=${best.rho.toFixed(3)}`, best.weights);

// ── 4. 저장 ──────────────────────────────────────────
const out = {
  version: 'v0.3',
  createdAt: '2026-10-21',
  sampleCount: usable.length,
  params,
  weights: best.weights,
  cdf: best.cal.cdf,
  zStats,
  // 총점이 샘플 하위 30% 지점(점수 약 75)보다 낮으면 T 1당 1.6점씩 더 내린다 (D-44)
  lowTail: { from: best.cal.cdf.total[6]!, slope: 1.6 },
};
const finalCal = { ...out } as unknown as Calibration;
const scored = samples.map((s) => {
  const r = score(decode(s.file), SR, { calibration: finalCal, topSteps: TOP });
  return { file: s.file, human: s.human, durationSec: sig4(s.durationSec), steps: s.steps.length, result: r };
});
const finals = scored.flatMap((s) => (s.result.ok ? [s.result.score] : []));
const mean = finals.reduce((a, b) => a + b, 0) / finals.length;
const finalRho = spearman(
  scored.filter((s) => s.result.ok).map((s) => (s.result.ok ? s.result.score : 0)),
  scored.filter((s) => s.result.ok).map((s) => s.human),
);
// 밟기 수 편향: 점수와 유효 밟기 수의 순위 상관 (0에 가까울수록 많이 밟는다고 유리·불리하지 않다)
const okScored = scored.filter((s) => s.result.ok);
const stepBias = spearman(okScored.map((s) => (s.result.ok ? s.result.score : 0)), okScored.map((s) => s.steps));
console.log(`최종 점수 평균 ${mean.toFixed(1)} · 최종 ρ ${finalRho.toFixed(3)} · 밟기 수와 점수의 상관 ${stepBias.toFixed(3)} (TOP=${TOP})`);

if (process.argv.includes('--dry')) process.exit(0);
writeFileSync(CAL_OUT, JSON.stringify(out, null, 2) + '\n');
writeFileSync(
  RESULTS_OUT,
  JSON.stringify(
    {
      params,
      exceptions: samples.filter((s) => s.exception).map((s) => ({ file: s.file, human: s.human, code: s.exception })),
      defaultRho,
      cvRho,
      perFeature,
      best: { weights: best.weights, rho: best.rho },
      top10: results.slice(0, 10).map((r) => ({ weights: r.weights, rho: r.rho })),
      grid: results.map((r) => ({ ...r.weights, rho: Number(r.rho.toFixed(4)) })),
      finalMean: mean,
      finalRho,
      samples: scored,
      stepFeatures: usable.map((s) => ({ file: s.file, human: s.human, steps: s.steps })),
    },
    null,
    1,
  ) + '\n',
);

// ── 5. 골든 파일: 말소리 없는 샘플 5개의 PCM(.f32)과 현재 기준값의 결과 ──
const GOLDEN = join(ROOT, 'packages/scoring/test/golden');
const GOLDEN_FILES = ['길거리_50점', '길거리_62점', '길거리_80점', '길거리_87점', '길거리_96점'];
mkdirSync(GOLDEN, { recursive: true });
for (const name of GOLDEN_FILES) {
  const file = files.find((f) => f.normalize('NFC').startsWith(name + '_') || f.normalize('NFC').startsWith(name + '.'))!;
  const pcm = decode(file).subarray(0, 15 * SR);
  const id = `golden-${/_(\d+)점/.exec(name)![1]}`;
  writeFileSync(join(GOLDEN, `${id}.f32`), new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength));
  writeFileSync(join(GOLDEN, `${id}.json`), JSON.stringify(score(pcm, SR, { calibration: finalCal }), null, 2) + '\n');
}
console.log(`저장: ${CAL_OUT}, ${RESULTS_OUT}, 골든 ${GOLDEN_FILES.length}개`);
