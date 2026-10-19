/** 도전 링크 (ARCHITECTURE.md §5): ?vs=92.4 또는 ?vs=err */
const ORIGIN = 'https://basakscore.online';

export type Challenge = { kind: 'score'; score: string } | { kind: 'err' };

/** 검증: ^(\d{1,2}\.\d|err)$, 0.0~99.9. 벗어나면 null(무시) */
export function parseChallenge(search: string): Challenge | null {
  const v = new URLSearchParams(search).get('vs');
  if (v === null || !/^(\d{1,2}\.\d|err)$/.test(v)) return null;
  return v === 'err' ? { kind: 'err' } : { kind: 'score', score: Number(v).toFixed(1) };
}

/** score가 null이면 ERR */
export function challengeUrl(score: number | null): string {
  return `${ORIGIN}/?vs=${score === null ? 'err' : score.toFixed(1)}`;
}
