/**
 * 점수 피드백 (프로토타입). 켜는 조건: 빌드 변수 VITE_FEEDBACK=1 또는 주소에 ?feedback=1.
 * 영상 1건(분석 해시)당 한 번만 받는다. 답한 해시만 브라우저에 저장하고 기기 밖으로 나가지 않는다.
 */
const KEY = 'bsk_feedback';
const MAX = 50;

export type Rating = 'low' | 'ok' | 'high';

export const feedbackEnabled = (search: string = location.search): boolean =>
  import.meta.env.VITE_FEEDBACK === '1' || new URLSearchParams(search).get('feedback') === '1';

function load(): number[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]');
  } catch {
    return [];
  }
}

export const hasAnswered = (hash: number): boolean => load().includes(hash);

export function rememberAnswer(hash: number) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...load(), hash].slice(-MAX)));
  } catch {
    // 저장소가 막혀 있으면 같은 화면 안에서만 중복을 막는다
  }
}
