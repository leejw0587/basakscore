import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  reporter: 'list',
  // 노트북에서 코어를 다 쓰지 않게 제한하고, 분석 화면의 5초 연출을 건너뛰어(reduced motion) 테스트 시간을 줄인다
  workers: process.env.CI ? 2 : 3,
  use: { baseURL: 'http://localhost:4173', reducedMotion: 'reduce' },
  webServer: {
    command: 'VITE_SEASON_ENDED=0 pnpm build && pnpm preview', // 시즌 중 광고 자리 경로를 검증한다 (D-49)
    url: 'http://localhost:4173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    { name: 'iPhone 13', use: { ...devices['iPhone 13'] } },
    { name: 'Pixel 7', use: { ...devices['Pixel 7'] } },
  ],
});
