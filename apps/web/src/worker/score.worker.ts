/**
 * 채점 Worker. packages/scoring을 호출하고, 실제 단계가 끝날 때마다 진행 메시지를 보낸다
 * (가짜 진행률 금지, ARCHITECTURE.md §4).
 */
import { score, type ScoreResult, type Stage as ScoringStage } from 'scoring';

export type Stage = ScoringStage | 'done';
export type WorkerIn = { type: 'score'; samples: Float32Array };
export type WorkerOut = { type: 'stage'; stage: Stage; validSteps?: number } | { type: 'result'; result: ScoreResult } | { type: 'error'; message: string };

const post = (m: WorkerOut) => self.postMessage(m);

self.onmessage = (e: MessageEvent<WorkerIn>) => {
  if (e.data.type !== 'score') return;
  try {
    const result = score(e.data.samples, undefined, { onStage: (stage, info) => post({ type: 'stage', stage, ...info }) });
    post({ type: 'stage', stage: 'done' });
    post({ type: 'result', result });
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
