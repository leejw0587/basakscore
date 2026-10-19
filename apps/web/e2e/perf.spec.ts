import { expect, test, type Page } from '@playwright/test';

/**
 * 성능 예산 측정 (ARCHITECTURE.md §8). 평소에는 건너뛰고 `PERF=1 pnpm e2e perf`로 돌린다.
 * 느린 4G(1.6Mbps, 150ms) + CPU 4배 느리게로 중급 안드로이드를 흉내 낸다. Chromium 전용.
 */
test.skip(!process.env.PERF, 'PERF=1일 때만');
test.beforeEach(async ({ page }) => {
  await page.route(/googletagmanager\.com|google-analytics\.com|(daumcdn|kakaocdn)\.net/, (r) => r.abort());
});

async function throttle(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  return cdp;
}

test('LCP (느린 4G, CPU 4배)', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium');
  await throttle(page);
  const bytes: Record<string, number> = {};
  page.on('response', async (r) => {
    const type = r.request().resourceType();
    bytes[type] = (bytes[type] ?? 0) + (Number(r.headers()['content-length']) || (await r.body().catch(() => Buffer.alloc(0))).length);
  });
  await page.addInitScript(() => {
    (window as unknown as { __lcp: number }).__lcp = 0;
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) (window as unknown as { __lcp: number }).__lcp = e.startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const lcp = await page.evaluate(() => (window as unknown as { __lcp: number }).__lcp);
  console.log('PERF lcp_ms', Math.round(lcp), 'transfer_bytes', JSON.stringify(bytes));
  expect(lcp).toBeGreaterThan(0);
});

test('분석 처리 시간: 15초 영상 (CPU 4배)', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium');
  test.setTimeout(180_000);
  await throttle(page);
  const SR = 22050;
  let st = 7;
  const rnd = () => ((st = (Math.imul(st, 1664525) + 1013904223) >>> 0) / 2 ** 31) - 1;
  const x = new Float32Array(15 * SR);
  for (let i = 0; i < x.length; i++) x[i] = 0.001 * rnd();
  for (let t0 = 0.5; t0 + 0.4 < 15; t0 += 1) {
    const o = Math.round(t0 * SR);
    for (let c = 0; c < 45; c++) {
      const at = Math.round(((rnd() + 1) / 2) * 0.3 * SR);
      const amp = 0.3 * Math.exp(-at / SR / 0.15);
      for (let i = 0; i < 0.002 * SR; i++) x[o + at + i]! += amp * rnd();
    }
  }
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));

  const times: number[] = [];
  for (let n = 0; n < 5; n++) {
    await page.goto('/');
    await page.getByLabel('앨범에서 선택').setInputFiles({ name: 'leaf.wav', mimeType: 'audio/wav', buffer: b });
    await page.getByRole('button', { name: '분석 결과 확인하기' }).waitFor({ timeout: 30_000 });
    const procMs = await page.evaluate(() => {
      const e = (window.dataLayer as ArrayLike<unknown>[]).find((a) => a[1] === 'analyze_success');
      return (e?.[2] as { proc_ms: number }).proc_ms;
    });
    times.push(procMs);
  }
  console.log('PERF proc_ms', JSON.stringify(times));
});
