import { SAMPLE_RATE as SR } from '../src/index';

/** 테스트용 고정 시드 LCG (-1~1) */
export function lcg(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 31) - 1;
}

/** 배경 잡음 + 1초마다 밟기. kind: 'crunch'(짧은 광대역 잡음 파열 다발) | 'sine'(1kHz 사인 버스트) */
export function synth(kind: 'crunch' | 'sine' | 'none', sec = 6, seed = 1): Float32Array {
  const rnd = lcg(seed);
  const x = new Float32Array(Math.round(sec * SR));
  for (let i = 0; i < x.length; i++) x[i] = 0.001 * rnd();
  for (let t0 = 0.5; t0 + 0.4 < sec; t0 += 1) {
    const o = Math.round(t0 * SR);
    if (kind === 'sine') {
      for (let i = 0; i < 0.3 * SR; i++) x[o + i]! += 0.3 * Math.exp(-i / SR / 0.15) * Math.sin((2 * Math.PI * 1000 * i) / SR);
    } else if (kind === 'crunch') {
      // 초당 약 150개의 2ms 파열, 진폭은 150ms 시정수로 감쇠
      for (let c = 0; c < 45; c++) {
        const at = Math.round(((rnd() + 1) / 2) * 0.3 * SR);
        const amp = 0.3 * Math.exp(-at / SR / 0.15);
        for (let i = 0; i < 0.002 * SR; i++) x[o + at + i]! += amp * rnd();
      }
    }
  }
  return x;
}

/**
 * 밟기마다 2ms 광대역 파열 `bursts`개를 0.3초 안에 흩뿌린 합성음. 진폭 `amp`, 감쇠 시정수 `tau`(초), 배경 잡음 `noise`.
 * 골든 입력용: 타인 영상 소리 대신 코드로 만든 결정적 입력을 쓴다 (D-50).
 */
export type CrunchOpts = { sec: number; seed: number; bursts: number; amp: number; tau: number; noise: number };
export function crunch(o: CrunchOpts): Float32Array {
  const rnd = lcg(o.seed);
  const x = new Float32Array(Math.round(o.sec * SR));
  for (let i = 0; i < x.length; i++) x[i] = o.noise * rnd();
  for (let t0 = 0.5; t0 + 0.4 < o.sec; t0 += 1) {
    const s = Math.round(t0 * SR);
    for (let c = 0; c < o.bursts; c++) {
      const at = Math.round(((rnd() + 1) / 2) * 0.3 * SR);
      const a = o.amp * Math.exp(-at / SR / o.tau);
      for (let i = 0; i < 0.002 * SR; i++) x[s + at + i]! += a * rnd();
    }
  }
  return x;
}

/** 골든 입력 5개. 결과는 `golden/<id>.json`. 바꾸면 `pnpm calibrate`나 골든 갱신으로 JSON도 의도적으로 다시 만든다 */
export const GOLDEN_CASES: Record<string, CrunchOpts> = {
  'golden-no-crunch': { sec: 12, seed: 11, bursts: 45, amp: 0.05, tau: 0.15, noise: 0.02 },
  'golden-dull': { sec: 12, seed: 12, bursts: 20, amp: 0.3, tau: 0.05, noise: 0.02 },
  'golden-short': { sec: 12, seed: 13, bursts: 45, amp: 0.3, tau: 0.05, noise: 0.02 },
  'golden-noisy': { sec: 12, seed: 14, bursts: 20, amp: 0.3, tau: 0.4, noise: 0.02 },
  'golden-crisp': { sec: 12, seed: 15, bursts: 90, amp: 0.3, tau: 0.15, noise: 0.001 },
};
