/**
 * GA4 래퍼 (ARCHITECTURE.md §6). gtag는 이 파일에서만 호출한다.
 * 이벤트 이름·매개변수는 아래 `Events` 타입이 §6.2 표와 같게 고정한다.
 */
import type { Grade } from 'scoring';
import type { DecodePath } from './decode';
import type { ErrorCode } from './copy';
import { isPreviewHost, isTossHost, type Platform } from './env';

const GA_ID = import.meta.env.VITE_GA_ID ?? 'G-V454DDVGMH';
const INTERNAL_KEY = 'bsk_internal';

type Common = { platform: Platform; in_app: boolean };

export type Events = {
  analyze_start: Common & { source: 'camera' | 'gallery' };
  analyze_success: Common & {
    score: number;
    score_bucket: string;
    grade: Grade;
    is_gold: boolean;
    calib_version: string;
    decode_path: DecodePath;
    proc_ms: number;
    f_crisp: number;
    f_impact: number;
    f_density: number;
    f_decay: number;
    valid_steps: number;
  };
  analyze_fail: Common & { fail_reason: ErrorCode; decode_path: DecodePath };
  sticker_saved: { sticker_type: 'receipt' | 'badge'; share_method: 'share_api' | 'clipboard' | 'long_press' | 'download' };
  score_feedback: Common & {
    rating: 'low' | 'ok' | 'high';
    score: number;
    score_bucket: string;
    grade: Grade;
    calib_version: string;
    f_crisp: number;
    f_impact: number;
    f_density: number;
    f_decay: number;
    valid_steps: number;
  };
  challenge_created: { score_bucket: string };
  challenge_opened: { score_bucket: string };
  debug_opened: Record<string, never>;
};

/** 5점 단위 구간 문자열 `"90-95"` */
export function scoreBucket(score: number): string {
  const lo = Math.min(95, Math.floor(score / 5) * 5);
  return `${lo}-${lo + 5}`;
}

declare global {
  interface Window {
    dataLayer: unknown[];
  }
}

function isInternal(): boolean {
  try {
    return localStorage.getItem(INTERNAL_KEY) === '1';
  } catch {
    return false;
  }
}

/** `?internal=1` → 내부 트래픽 플래그 저장, `?internal=0` → 해제 */
function applyInternalFlag(search: string) {
  const v = new URLSearchParams(search).get('internal');
  try {
    if (v === '1') localStorage.setItem(INTERNAL_KEY, '1');
    else if (v === '0') localStorage.removeItem(INTERNAL_KEY);
  } catch {
    // 저장소가 막혀 있으면 플래그 없이 진행한다
  }
}

function gtag(..._args: unknown[]) {
  // gtag.js는 Arguments 객체를 기대한다 (배열을 넣으면 무시된다)
  // eslint-disable-next-line prefer-rest-params
  (window.dataLayer ||= []).push(arguments);
}

let started = false;

/**
 * 첫 화면 렌더링 뒤에 한 번 부른다. gtag.js를 비동기로 불러오고, 실패·차단돼도 앱은 영향받지 않는다.
 * 불러오기 전에 보낸 이벤트는 dataLayer에 쌓였다가 로드되면 전송된다.
 */
export function initAnalytics(search: string = location.search) {
  if (started || typeof window === 'undefined') return;
  started = true;
  if (isPreviewHost()) return; // 미리보기 배포는 운영 GA4로 보내지 않는다
  if (isTossHost()) return; // 토스 미니앱에서는 GA4를 쓰지 않는다 (D-48)
  applyInternalFlag(search);
  window.dataLayer ||= [];
  gtag('js', new Date());
  // 개발 환경, 그리고 ?internal=1로 접속한 내 기기는 debug_mode로 보내 GA4 DebugView에서 바로 확인한다
  gtag('config', GA_ID, {
    ...(import.meta.env.DEV || isInternal() ? { debug_mode: true } : {}),
    ...(isInternal() ? { traffic_type: 'internal' } : {}),
  });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
}

export function track<K extends keyof Events>(name: K, params: Events[K]) {
  try {
    gtag('event', name, { ...params, ...(isInternal() ? { traffic_type: 'internal' } : {}) });
  } catch {
    // 계측 실패가 앱을 막지 않는다
  }
}
