import { isTossHost } from './env';

/**
 * 점수 피드백. 기본으로 켜져 있고, 빌드 변수 VITE_FEEDBACK=0이면 끈다 (나중에 내릴 때).
 * 토스 미니앱에서는 받지 않는다 (D-48).
 * 같은 영상(분석 해시)을 다시 올린 재감정 결과에는 보이지 않는다 (Result의 data.reappraisal).
 */
export type Rating = 'low' | 'ok' | 'high';

export const feedbackEnabled = (): boolean => import.meta.env.VITE_FEEDBACK !== '0' && !isTossHost();
