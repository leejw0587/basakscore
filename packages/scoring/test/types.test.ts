import { describe, expect, it } from 'vitest';
import type { Grade, ScoreResult } from '../src/index';

describe('scoring 타입', () => {
  it('Grade와 ScoreResult가 export된다 (typecheck로 검증)', () => {
    const grades: Grade[] = ['S', 'A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'F'];
    const fail: ScoreResult = { ok: false, code: 'SILENT' };
    const ok: ScoreResult = {
      ok: true,
      calibVersion: 'v0',
      score: 92.4,
      isOverload: false,
      grade: 'A+',
      subjects: { crisp: 94.1, impact: 88.7, density: 96.0, decay: 79.3 },
      raw: { crisp: 0, impact: 0, density: 0, decay: 0 },
      measures: { crunchPerSec: 0, peakOverFloorDb: 0, decayMs: 0 },
      validSteps: 8,
      hash: 0,
      isGold: false,
    };
    expect(grades).toHaveLength(9);
    expect(fail.ok).toBe(false);
    expect(ok.ok && ok.grade).toBe('A+');
  });
});
