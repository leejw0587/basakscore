import type { ScoreResult } from 'scoring';
import type { WorkerOut } from '../worker/score.worker';

/** Float32Array를 Worker로 넘기고(Transferable) 단계 메시지를 콜백으로 전달한다 */
export function analyze(samples: Float32Array, onStage: (m: Extract<WorkerOut, { type: 'stage' }>) => void): Promise<ScoreResult> {
  const worker = new Worker(new URL('../worker/score.worker.ts', import.meta.url), { type: 'module' });
  return new Promise((resolve, reject) => {
    worker.onmessage = (e: MessageEvent<WorkerOut>) => {
      const m = e.data;
      if (m.type === 'stage') onStage(m);
      else {
        worker.terminate();
        if (m.type === 'result') resolve(m.result);
        else reject(new Error(m.message));
      }
    };
    worker.postMessage({ type: 'score', samples }, [samples.buffer]);
  });
}
