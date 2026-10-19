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
