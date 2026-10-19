/** 도전 링크 (ARCHITECTURE.md §5): ?vs=92.4 */
const ORIGIN = 'https://basakscore.online';

export type Challenge = { score: string };

/** 검증: ^\d{1,2}\.\d$, 0.0~99.9. 벗어나면 null(무시) */
export function parseChallenge(search: string): Challenge | null {
  const v = new URLSearchParams(search).get('vs');
  return v !== null && /^\d{1,2}\.\d$/.test(v) ? { score: Number(v).toFixed(1) } : null;
}

export function challengeUrl(score: number): string {
  return `${ORIGIN}/?vs=${score.toFixed(1)}`;
}
