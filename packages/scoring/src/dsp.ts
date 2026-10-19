/**
 * 신호 처리 단계 ①~⑥ (SCORING.md §4). 순수 함수, 난수·시각 없음.
 * 내부 계산은 Float64로 한다.
 */
import FFT from 'fft.js';

export type Params = {
  hpfHz: number;
  hfBandHz: [number, number];
  minPeakOverFloorDb: number;
  minHfRatio: number;
  minMicroTransients: number;
};

/** 밟기 하나의 측정값. valid가 false면 ⑤에서 탈락 */
export type Step = {
  startMs: number;
  valid: boolean;
  hfRatio: number; // crisp
  peakOverFloorDb: number;
  attackMs: number;
  impact: number;
  microTransients: number; // 구간 안 미세 파열음 수 (판정용)
  density: number; // 초당 미세 파열음 수
  decayMs: number;
};

export type Analysis = { noiseFloorDb: number; steps: Step[] };

const N = 1024;
const HOP = 256;
const EPS = 1e-12;
const db = (power: number) => 10 * Math.log10(power + EPS);

/** 2차 버터워스 하이패스 (RBJ biquad, Q = 1/√2) */
export function highpass(x: Float64Array, sr: number, hz: number): Float64Array {
  const w = (2 * Math.PI * hz) / sr;
  const alpha = Math.sin(w) / Math.SQRT2; // sin(w) / (2Q), Q = 1/√2
  const c = Math.cos(w);
  const a0 = 1 + alpha;
  const b0 = (1 + c) / 2 / a0;
  const b1 = -(1 + c) / a0;
  const a1 = (-2 * c) / a0;
  const a2 = (1 - alpha) / a0;
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const xi = x[i]!;
    const yi = b0 * xi + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    y[i] = yi;
    x2 = x1; x1 = xi; y2 = y1; y1 = yi;
  }
  return y;
}

export function removeDc(x: Float32Array): Float64Array {
  let sum = 0;
  for (let i = 0; i < x.length; i++) sum += x[i]!;
  const mean = sum / x.length;
  const y = new Float64Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i]! - mean;
  return y;
}

export function rmsDb(x: Float64Array): number {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i]! * x[i]!;
  return db(s / x.length);
}

/** 선형 보간 백분위수 (q: 0~1) */
export function percentile(values: ArrayLike<number>, q: number): number {
  const s = Float64Array.from(values).sort();
  const pos = q * (s.length - 1);
  const i = Math.floor(pos);
  return i + 1 < s.length ? s[i]! + (s[i + 1]! - s[i]!) * (pos - i) : s[i]!;
}

/** 각 위치에서 ±half 구간의 중앙값 */
function movingMedian(x: ArrayLike<number>, half: number): Float64Array {
  const out = new Float64Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const lo = Math.max(0, i - half);
    const hi = Math.min(x.length, i + half + 1);
    out[i] = percentile(Array.prototype.slice.call(x, lo, hi) as number[], 0.5);
  }
  return out;
}

/** 극대점 중 임계값을 넘는 것. 최소 간격 안에서는 큰 쪽을 남긴다 */
function pickPeaks(x: ArrayLike<number>, threshold: ArrayLike<number>, minGap: number): number[] {
  const peaks: number[] = [];
  for (let i = 1; i < x.length - 1; i++) {
    const v = x[i]!;
    if (v <= threshold[i]! || v < x[i - 1]! || v <= x[i + 1]!) continue;
    const last = peaks[peaks.length - 1];
    if (last !== undefined && i - last < minGap) {
      if (v > x[last]!) peaks[peaks.length - 1] = i;
    } else peaks.push(i);
  }
  return peaks;
}

/** 1ms 간격, 중심 창 winMs의 RMS 포락선 (진폭) */
function envelope(x: Float64Array, sr: number, winMs: number): Float64Array {
  const step = sr / 1000;
  const half = Math.round((winMs / 1000) * sr / 2);
  const cum = new Float64Array(x.length + 1);
  for (let i = 0; i < x.length; i++) cum[i + 1] = cum[i]! + x[i]! * x[i]!;
  const n = Math.floor(x.length / step);
  const env = new Float64Array(n);
  for (let m = 0; m < n; m++) {
    const c = Math.round(m * step);
    const lo = Math.max(0, c - half);
    const hi = Math.min(x.length, c + half + 1);
    env[m] = Math.sqrt((cum[hi]! - cum[lo]!) / (hi - lo));
  }
  return env;
}

export type Hooks = { onFloor?: () => void };

export function analyzeSignal(samples: Float32Array, sr: number, p: Params, hooks: Hooks = {}): Analysis {
  const x = highpass(removeDc(samples), sr, p.hpfHz);

  // ② STFT + ③ 프레임 RMS + ④ 스펙트럴 플럭스
  const fft = new FFT(N);
  const hann = new Float64Array(N);
  for (let i = 0; i < N; i++) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  const binHz = sr / N;
  const kLo = Math.ceil(p.hpfHz / binHz);
  const kHf = Math.ceil(p.hfBandHz[0] / binHz);
  const kHi = Math.min(N / 2, Math.floor(p.hfBandHz[1] / binHz));
  const frames = Math.floor((x.length - N) / HOP) + 1;
  const frameDb = new Float64Array(frames);
  const flux = new Float64Array(frames);
  const bandAll = new Float64Array(frames);
  const bandHf = new Float64Array(frames);
  const input = new Array<number>(N);
  const out = fft.createComplexArray() as number[];
  let prev = new Float64Array(N / 2 + 1);
  let mag = new Float64Array(N / 2 + 1);
  for (let f = 0; f < frames; f++) {
    const o = f * HOP;
    let e = 0;
    for (let i = 0; i < N; i++) {
      const v = x[o + i]!;
      e += v * v;
      input[i] = v * hann[i]!;
    }
    frameDb[f] = db(e / N);
    fft.realTransform(out, input);
    let fl = 0, all = 0, hf = 0;
    for (let k = 0; k <= N / 2; k++) {
      const re = out[2 * k]!, im = out[2 * k + 1]!;
      const pw = re * re + im * im;
      mag[k] = Math.sqrt(pw);
      const d = mag[k]! - prev[k]!;
      if (f > 0 && d > 0) fl += d;
      if (k >= kLo && k <= kHi) all += pw;
      if (k >= kHf && k <= kHi) hf += pw;
    }
    flux[f] = fl;
    bandAll[f] = all;
    bandHf[f] = hf;
    [prev, mag] = [mag, prev];
  }

  // ③ 10번째 백분위수. 디지털 무음(-100dB 이하, 영상 앞뒤 패딩 등)은 빼고 계산한다 (D-24)
  const live = frameDb.filter((v) => v > -100);
  const noiseFloorDb = percentile(live.length ? live : frameDb, 0.1);
  hooks.onFloor?.();

  // ④ 적응 임계값: ±0.5초 중앙값 × 1.8 + 고정 오프셋(전체 플럭스 중앙값 기준 상대값)
  const halfWin = Math.round((0.5 * sr) / HOP);
  const offset = percentile(flux, 0.5);
  const localMed = movingMedian(flux, halfWin);
  const thr = localMed.map((m) => m * 1.8 + offset);
  const onsetFrames = pickPeaks(flux, thr, Math.ceil((0.15 * sr) / HOP));

  // 1ms 포락선: 본 신호 10ms 창(피크·공격), STFT 창 길이(여운: 바닥 소음과 같은 창), 2kHz 하이패스 1ms 창(미세 파열음)
  const env = envelope(x, sr, 10);
  const envSlow = envelope(x, sr, (N / sr) * 1000);
  const envHf = envelope(highpass(x, sr, 2000), sr, 1);
  const hfThr = movingMedian(envHf, 20).map((m) => m * 2);
  const micro = pickPeaks(envHf, hfThr, 3);
  const totalMs = env.length;

  const starts = onsetFrames.map((f) => Math.max(0, Math.round(((f * HOP + N / 2) / sr) * 1000) - 20));
  const steps = starts.map((startMs, i): Step => {
    const endMs = Math.min(startMs + 620, starts[i + 1] ?? Infinity, totalMs);

    // 고역 비율: 프레임 중심이 구간 안에 있는 프레임
    let all = 0, hf = 0;
    for (let f = 0; f < frames; f++) {
      const c = ((f * HOP + N / 2) / sr) * 1000;
      if (c >= startMs && c < endMs) { all += bandAll[f]!; hf += bandHf[f]!; }
    }
    const hfRatio = all > 0 ? hf / all : 0;

    let pk = startMs;
    for (let m = startMs; m < endMs; m++) if (env[m]! > env[pk]!) pk = m;
    const peak = env[pk]!;
    const peakOverFloorDb = db(peak * peak) - noiseFloorDb;
    let i90 = pk, i10 = pk;
    while (i90 > startMs && env[i90 - 1]! >= 0.9 * peak) i90--;
    i10 = i90;
    while (i10 > startMs && env[i10 - 1]! >= 0.1 * peak) i10--;
    const attackMs = i90 - i10;

    const floorAmp = Math.sqrt(10 ** ((noiseFloorDb + 6) / 10));
    const limit = Math.min(startMs + 800, totalMs);
    let decayEnd = pk;
    while (decayEnd < limit && envSlow[decayEnd]! >= floorAmp) decayEnd++;
    const decayMs = decayEnd - startMs;

    let inSeg = 0, inDecay = 0;
    for (const m of micro) {
      if (m >= startMs && m < endMs) inSeg++;
      if (m >= startMs && m < decayEnd) inDecay++;
    }
    const density = inDecay / (Math.max(decayMs, 20) / 1000);

    return {
      startMs,
      valid: peakOverFloorDb >= p.minPeakOverFloorDb && hfRatio >= p.minHfRatio && inSeg >= p.minMicroTransients,
      hfRatio,
      peakOverFloorDb,
      attackMs,
      impact: peakOverFloorDb - 0.15 * attackMs,
      microTransients: inSeg,
      density,
      decayMs,
    };
  });

  return { noiseFloorDb, steps };
}
