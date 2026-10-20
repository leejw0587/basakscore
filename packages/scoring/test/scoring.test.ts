/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lcg, synth } from './synth';
import { analysisHash, analyzeSignal, calibration, GRADE_CUTOFFS, gradeOf, SAMPLE_RATE as SR, score, scoreFromQuantile, totalQuantile } from '../src/index';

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
    [99.0, 'S', 'A+'], [94.1, 'A+', 'A'], [89.6, 'A', 'B+'], [86.3, 'B+', 'B'], [82.9, 'B', 'C+'],
    [80.0, 'C+', 'C'], [72.0, 'C', 'D'], [60.0, 'D', 'F'],
  ];
  it.each(cases)('%s → %s, 0.1 아래 → %s', (b, up, down) => {
    expect(gradeOf(b)).toBe(up);
    expect(gradeOf(Math.round((b - 0.1) * 10) / 10)).toBe(down);
  });
  it('경계 표가 문서와 같다', () => {
    expect(GRADE_CUTOFFS.map(([v]) => v)).toEqual([94.1, 89.6, 86.3, 82.9, 80, 72, 60]);
  });
  it('99.9 → S, 0 → F', () => {
    expect(gradeOf(99.9)).toBe('S');
    expect(gradeOf(0)).toBe('F');
  });
});

describe('점수 변환', () => {
  it('분위 → 점수: 중앙 80, 위쪽 7.5·아래쪽 9.12 표준편차', () => {
    expect(scoreFromQuantile(0.5).score).toBe(80);
    expect(scoreFromQuantile(0.97).score).toBe(94.1);
    expect(scoreFromQuantile(0.1).score).toBe(68.3);
  });
  it('보정 표 최저 근처(p=0.05%)는 50점', () => {
    expect(scoreFromQuantile(0.0005).score).toBe(50);
  });
  it('상한: 99.9를 넘으면 99.9로 자르고 overCap', () => {
    expect(scoreFromQuantile(0.996)).toEqual({ score: 99.9, overCap: false });
    expect(scoreFromQuantile(0.997)).toEqual({ score: 99.9, overCap: true });
    expect(scoreFromQuantile(1)).toEqual({ score: 99.9, overCap: true });
  });
  it('표 최저보다 나쁜 총점은 50점 아래로 이어지고, 경계에서 연속이며, 0 이상', () => {
    const t = [20, 30, 40, 50, 60, 70, 80, 85, 90, 92, 94, 95, 96, 97, 98, 99, 99.5, 99.6, 99.7, 99.8, 99.9];
    const at = (x: number) => scoreFromQuantile(totalQuantile(t, x)).score;
    expect(at(20)).toBe(50);
    expect(at(19.9)).toBeGreaterThan(49.5);
    expect(at(15)).toBeLessThan(50);
    expect(at(10)).toBeLessThan(at(15));
    expect(at(0)).toBeGreaterThan(0);
    expect(at(25)).toBeGreaterThanOrEqual(50);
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

describe('lowTail (D-44): 눈에 띄게 눅눅한 영상은 60점 아래로', () => {
  const cal = calibration;
  it('보정 파일에 lowTail이 있고 from이 총점 표 안에 있다', () => {
    expect(cal.lowTail).toBeDefined();
    expect(cal.lowTail!.from).toBeGreaterThan(cal.cdf.total[0]!);
    expect(cal.lowTail!.slope).toBeGreaterThan(0);
  });
  it('총점이 from보다 낮으면 from의 점수에서 slope만큼 내려가고, from 이상이면 그대로다', () => {
    const x = synth('crunch', 6, 3);
    const total = (r: Extract<ReturnType<typeof score>, { ok: true }>) =>
      (Object.keys(cal.weights) as (keyof typeof cal.weights)[]).reduce((a, k) => a + cal.weights[k] * r.subjects[k], 0);
    const none = score(x, SR, { calibration: { ...cal, lowTail: undefined } });
    if (!none.ok) throw new Error('crunch 합성음이 채점되지 않음');
    // from을 아주 높게 잡으면 모든 총점이 꼬리 구간: 99.9 - slope × (from - T)
    const high = score(x, SR, { calibration: { ...cal, lowTail: { from: 200, slope: 0.5 } } });
    if (!high.ok) throw new Error();
    expect(high.score).toBeCloseTo(Math.max(0, Math.round((99.9 - 0.5 * (200 - total(high))) * 10) / 10), 5);
    // from을 0으로 잡으면 꼬리 구간이 없어 기존 점수와 같다
    const off = score(x, SR, { calibration: { ...cal, lowTail: { from: 0, slope: 9 } } });
    expect(off.ok && off.score).toBe(none.score);
  });
});
