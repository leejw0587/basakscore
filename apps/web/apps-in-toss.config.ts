import { defineConfig } from '@apps-in-toss/web-framework/config';

/** 앱인토스 미니앱 번들 설정 (`pnpm --filter web build:toss` → .ait). appName은 콘솔에 등록한 이름과 같아야 한다 */
export default defineConfig({
  appName: 'basakscore',
  permissions: [],
  webBundleDir: 'dist',
});
