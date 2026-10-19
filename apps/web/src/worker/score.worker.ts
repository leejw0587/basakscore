/**
 * 채점 Worker 골격 (작업 04). 실제 채점은 작업 05에서 packages/scoring을 호출해 채운다.
 * 진행 메시지는 실제 단계 완료 시에만 보낸다 (가짜 진행률 금지, ARCHITECTURE.md §4).
 */
export type Stage = 'floor' | 'onsets' | 'subjects' | 'done';
export type WorkerIn = { type: 'score'; samples: Float32Array };
export type WorkerOut = { type: 'stage'; stage: Stage; validSteps?: number } | { type: 'result'; result: unknown } | { type: 'error'; message: string };

const post = (m: WorkerOut) => self.postMessage(m);

self.onmessage = (e: MessageEvent<WorkerIn>) => {
  if (e.data.type !== 'score') return;
  // TODO(05): scoring 파이프라인 호출, 각 단계 후 post({ type: 'stage', ... })
  post({ type: 'error', message: 'scoring not implemented' });
};
