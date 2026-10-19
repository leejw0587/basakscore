/**
 * 분석 화면의 인쇄 줄 큐 (DESIGN.md §5.2).
 * 실제 단계 이벤트가 오면 줄을 넣고, 줄 사이에 최소 간격을 둬서 최소 표시 시간을 맞춘다.
 * 이 화면에 광고가 붙으므로 오래 머물수록 좋다. 결과로는 사용자가 버튼을 눌러 넘어간다.
 * 줄의 내용은 실제 처리 단계뿐이다 (가짜 진행률 없음).
 */
export const MIN_SHOW_MS = 5000;
export const LINE_GAP_MS = 1000; // 5줄 × 1초 = 5초

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function createPrinter(emit: (lines: string[]) => void, reduceMotion: boolean) {
  const lines: string[] = [];
  const t0 = performance.now();
  let tail: Promise<void> = Promise.resolve();
  return {
    push(line: string) {
      tail = tail.then(async () => {
        if (lines.length > 0 && !reduceMotion) await sleep(LINE_GAP_MS);
        lines.push(line);
        emit([...lines]);
      });
    },
    /** 줄이 모두 인쇄되고 최소 표시 시간이 지날 때까지 기다린다. prefers-reduced-motion이면 바로 끝 */
    async finish() {
      await tail;
      if (!reduceMotion) await sleep(Math.max(0, MIN_SHOW_MS - (performance.now() - t0)));
    },
    /** 줄이 모두 인쇄될 때까지만 기다린다 (예외 화면으로 넘어갈 때) */
    drain: () => tail,
  };
}
