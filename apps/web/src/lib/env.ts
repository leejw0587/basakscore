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

/** Android 인앱 → Chrome으로 현재 페이지를 여는 intent 링크 */
export function chromeIntentUrl(loc: Location = location): string {
  return `intent://${loc.host}${loc.pathname}${loc.search}#Intent;scheme=${loc.protocol.replace(':', '')};package=com.android.chrome;end`;
}
