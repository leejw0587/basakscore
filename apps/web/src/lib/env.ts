export type Platform = 'ios' | 'android' | 'other';

export interface Env {
  platform: Platform;
  /** 인스타그램·페이스북·카카오톡 앱 내 브라우저 */
  inApp: boolean;
  inAppName: 'instagram' | 'facebook' | 'kakaotalk' | null;
}

export function detectEnv(ua: string = navigator.userAgent): Env {
  const inAppName = /Instagram/i.test(ua)
    ? 'instagram'
    : /FBAN|FBAV/.test(ua)
      ? 'facebook'
      : /KAKAOTALK/i.test(ua)
        ? 'kakaotalk'
        : null;
  // iPadOS는 Macintosh UA로 오지만 터치 지원 여부로 구분
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const platform: Platform = ios ? 'ios' : /Android/.test(ua) ? 'android' : 'other';
  return { platform, inApp: inAppName !== null, inAppName };
}

/**
 * Cloudflare Pages 미리보기 배포(`<해시 또는 브랜치>.basakscore.pages.dev`)인지.
 * 미리보기에서 GA4·광고가 운영 통계·광고 계정에 섞이지 않게 쓴다 (RELEASE.md §2.1).
 * 운영 주소 `basakscore.pages.dev`는 앞에 점이 없어 해당하지 않는다.
 */
export const isPreviewHost = (host: string = location.hostname): boolean => /\.basakscore\.pages\.dev$/.test(host);

/**
 * 앱인토스 미니앱으로 실행 중인지. 3.x 미니앱은 `<appName>.web.tossmini.com`(운영)과
 * `<appName>.private-web.tossmini.com`(QR 테스트)에서 돈다. 같은 번들을 웹과 토스에 함께 쓰기 위한 분기점.
 */
export const isTossHost = (host: string = location.hostname): boolean => /\.tossmini\.com$/.test(host);

/**
 * 시즌 종료 스위치 (D-49). true면 광고를 켜지 않는다 (GA4는 계속 켠다). 다음 시즌에 되살릴 때 `VITE_SEASON_ENDED=0`으로 빌드하거나 기본값을 바꾼다.
 * e2e는 광고 자리 경로를 계속 검증하도록 playwright.config.ts에서 0으로 빌드한다.
 */
export const SEASON_ENDED: boolean = import.meta.env.VITE_SEASON_ENDED !== '0';

/** Android 인앱 → Chrome으로 현재 페이지를 여는 intent 링크 */
export function chromeIntentUrl(loc: Location = location): string {
  return `intent://${loc.host}${loc.pathname}${loc.search}#Intent;scheme=${loc.protocol.replace(':', '')};package=com.android.chrome;end`;
}
