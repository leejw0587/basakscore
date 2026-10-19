export type Grade = 'S' | 'A+' | 'A' | 'B+' | 'B' | 'C+' | 'C' | 'D' | 'F';

export type ScoreResult =
  | { ok: false; code: 'TOO_SHORT' | 'NO_CRUNCH' | 'SILENT' }
  | {
      ok: true;
      calibVersion: string;
      score: number | null; // null이면 ERR 상태
      isOverload: boolean; // ERR
      grade: Grade;
      subjects: { crisp: number; impact: number; density: number; decay: number }; // 0~99.9
      raw: { crisp: number; impact: number; density: number; decay: number }; // 원시 특징 (GA4 전송용)
      measures: { crunchPerSec: number; peakOverFloorDb: number; decayMs: number }; // 코멘트 실측 수치
      validSteps: number;
      hash: number; // FNV-1a 32bit
      isGold: boolean;
    };
