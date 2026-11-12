import { isTossHost } from './env';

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

/**
 * 공유할 도전 링크. 토스 미니앱에서는 자사 웹사이트로 보내는 링크를 쓸 수 없어(앱인토스 정책, D-48)
 * 미니앱을 여는 토스 공유 링크를 만든다. SDK는 토스 안에서만 불러온다.
 */
export async function challengeLink(score: number): Promise<string> {
  if (!isTossHost()) return challengeUrl(score);
  const { Share } = await import('@apps-in-toss/web-framework');
  return Share.createLink({ path: `intoss://basakscore/?vs=${score.toFixed(1)}` });
}
