import { S_MIN } from 'scoring';
import type { Challenge } from '../lib/challenge';
import { LANDING } from '../lib/copy';

/** ?vs= 도전장 띠: 종이띠 + 점선 (DESIGN.md §5.1) */
export function ChallengeBanner({ challenge }: { challenge: Challenge }) {
  return (
    <p className="mt-4 border border-dashed border-ink bg-paper px-4 py-3 text-base font-bold">
      {Number(challenge.score) >= S_MIN ? LANDING.challengeS : LANDING.challenge(challenge.score)}
    </p>
  );
}
