/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lcg, synth } from './synth';
import { analysisHash, analyzeSignal, calibration, gradeOf, SAMPLE_RATE as SR, score, scoreFromQuantile } from '../src/index';

describe('예외', () => {
  it('1초 미만 → TOO_SHORT', () => expect(score(synth('crunch', 0.9))).toEqual({ ok: false, code: 'TOO_SHORT' }));
  it('무음 → SILENT', () => expect(score(new Float32Array(SR * 3))).toEqual({ ok: false, code: 'SILENT' }));
  it('사인파만 → NO_CRUNCH', () => expect(score(synth('sine'))).toEqual({ ok: false, code: 'NO_CRUNCH' }));
  it('배경 잡음만 → NO_CRUNCH', () => expect(score(synth('none').map((v) => v * 10))).toEqual({ ok: false, code: 'NO_CRUNCH' }));
});

describe('합성 신호', () => {
  it('광대역 파열 다발은 유효 밟기로 채점된다', () => {
    const r = score(synth('crunch'));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.validSteps).toBeGreaterThanOrEqual(5);
    expect(r.subjects.crisp).toBeGreaterThan(50);
    expect(r.measures.peakOverFloorDb).toBeGreaterThan(12);
  });

  it('바삭도(고역 비율): 파열 다발 > 1kHz 사인 버스트', () => {
    const avg = (kind: 'crunch' | 'sine') => {
      const { steps } = analyzeSignal(synth(kind), SR, calibration.params);
      return steps.reduce((s, x) => s + x.hfRatio, 0) / steps.length;
    };
    expect(avg('crunch')).toBeGreaterThan(0.25);
    expect(avg('sine')).toBeLessThan(0.05);
  });

  it('밟기 시점을 1초 간격으로 찾는다', () => {
    const { steps } = analyzeSignal(synth('crunch'), SR, calibration.params);
    const valid = steps.filter((s) => s.valid).map((s) => s.startMs);
    for (let i = 0; i < 5; i++) expect(valid.some((ms) => Math.abs(ms - (500 + 1000 * i)) < 40)).toBe(true);
  });

  it('바닥 소음은 디지털 무음 패딩을 무시한다', () => {
    const x = synth('crunch');
    const padded = new Float32Array(x.length * 2);
    padded.set(x, x.length);
    const floor = (s: Float32Array) => analyzeSignal(s, SR, calibration.params).noiseFloorDb;
    expect(Math.abs(floor(padded) - floor(x))).toBeLessThan(1);
  });

  it('단계 콜백 순서', () => {
    const seen: string[] = [];
    score(synth('crunch'), SR, { onStage: (s) => seen.push(s) });
    expect(seen).toEqual(['floor', 'onsets', 'subjects']);
  });
});

describe('결정성', () => {
  it('같은 PCM 10번 → 모든 필드 동일', () => {
    const x = synth('crunch', 8, 7);
    const first = score(x);
    for (let i = 0; i < 9; i++) expect(score(x)).toEqual(first);
  });

  it('15초 초과분은 무시', () => {
    expect(score(synth('crunch', 20, 3))).toEqual(score(synth('crunch', 20, 3).subarray(0, 15 * SR)));
  });

  it('15초 입력 처리 1초 이내', () => {
    const x = synth('crunch', 15, 5);
    score(x); // 워밍업
    const t = Date.now();
    score(x);
    expect(Date.now() - t).toBeLessThan(1000);
  });
});

describe('등급 경계', () => {
  const cases: [number, string, string][] = [
    [90.6, 'A+', 'A'], [83.4, 'A', 'B+'], [78.1, 'B+', 'B'], [72.6, 'B', 'C+'],
    [68.0, 'C+', 'C'], [61.7, 'C', 'D'], [52.6, 'D', 'F'],
  ];
  it.each(cases)('%s → %s, 0.1 아래 → %s', (b, up, down) => {
    expect(gradeOf(b)).toBe(up);
    expect(gradeOf(Math.round((b - 0.1) * 10) / 10)).toBe(down);
  });
  it('99.9 → A+, ERR(null) → S, 0 → F', () => {
    expect(gradeOf(99.9)).toBe('A+');
    expect(gradeOf(null)).toBe('S');
    expect(gradeOf(0)).toBe('F');
  });
  it('분위 → 점수: 중앙 68, 상한 클램프 → ERR, 하한 0 이상', () => {
    expect(scoreFromQuantile(0.5)).toBe(68);
    expect(scoreFromQuantile(0.97)).toBe(90.6);
    expect(scoreFromQuantile(1)).toBeNull();
    expect(scoreFromQuantile(0.997)).toBeNull();
    expect(scoreFromQuantile(0.995)).toBe(98.9);
    expect(scoreFromQuantile(0)).toBeGreaterThanOrEqual(0);
  });
});

describe('해시', () => {
  const raw = { crisp: 0.4123, impact: 31.27, density: 142.5, decay: 388 };
  it('같은 특징 → 같은 해시, 다르면 다른 해시', () => {
    expect(analysisHash(raw, 4, 8.2)).toBe(analysisHash({ ...raw }, 4, 8.2));
    expect(analysisHash(raw, 4, 8.2)).not.toBe(analysisHash(raw, 5, 8.2));
    expect(analysisHash(raw, 4, 8.2)).not.toBe(analysisHash({ ...raw, crisp: 0.4124 }, 4, 8.2));
  });
  it('골드 비율 1% ± 0.3%', () => {
    const rnd = lcg(42);
    const n = 100_000;
    let gold = 0;
    for (let i = 0; i < n; i++) {
      const r = { crisp: (rnd() + 1) / 2, impact: 10 + 40 * (rnd() + 1), density: 300 * (rnd() + 1), decay: 400 * (rnd() + 1) };
      if (analysisHash(r, 1 + (i % 20), 1 + (i % 140) / 10) % 100 === 0) gold++;
    }
    expect(Math.abs(gold / n - 0.01)).toBeLessThan(0.003);
  });
});

describe('골든 파일', () => {
  // 실제 샘플 PCM과 기대 결과. calibration.json을 바꾸면 `pnpm calibrate`로 의도적으로 갱신한다
  const dir = join(import.meta.dirname, 'golden');
  const ids = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  it('5개', () => expect(ids).toHaveLength(5));
  it.each(ids)('%s', (id) => {
    const buf = readFileSync(join(dir, `${id}.f32`));
    const pcm = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    expect(score(pcm)).toEqual(JSON.parse(readFileSync(join(dir, `${id}.json`), 'utf8')));
  });
});
