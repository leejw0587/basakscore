import { expect, test, type Page } from '@playwright/test';

// 실제 GA·광고 서버로는 아무것도 보내지 않는다. 이벤트는 window.dataLayer에 쌓인 것으로 확인한다.
test.beforeEach(async ({ page }) => {
  await page.route(/googletagmanager\.com|google-analytics\.com|(daumcdn|kakaocdn)\.net/, (r) => r.abort());
});

type Ev = { name: string; params: Record<string, unknown> };
const events = (page: Page): Promise<Ev[]> =>
  page.evaluate(() =>
    (window.dataLayer as ArrayLike<unknown>[]).filter((a) => a[0] === 'event').map((a) => ({ name: a[1] as string, params: a[2] as Record<string, unknown> })),
  );

const config = (page: Page): Promise<unknown[]> => page.evaluate(() => Array.from((window.dataLayer as ArrayLike<unknown>[]).find((a) => a[0] === 'config') ?? []));

function wav(pcm: Float32Array, sr = 22050): Buffer {
  const b = Buffer.alloc(44 + pcm.length * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + pcm.length * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(pcm.length * 2, 40);
  pcm.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return b;
}
function crunch(sec: number): Float32Array {
  let st = 7;
  const rnd = () => ((st = (Math.imul(st, 1664525) + 1013904223) >>> 0) / 2 ** 31) - 1;
  const SR = 22050;
  const x = new Float32Array(sec * SR);
  for (let i = 0; i < x.length; i++) x[i] = 0.001 * rnd();
  for (let t0 = 0.5; t0 + 0.4 < sec; t0 += 1) {
    const o = Math.round(t0 * SR);
    for (let c = 0; c < 45; c++) {
      const at = Math.round(((rnd() + 1) / 2) * 0.3 * SR);
      const amp = 0.3 * Math.exp(-at / SR / 0.15);
      for (let i = 0; i < 0.002 * SR; i++) x[o + at + i]! += amp * rnd();
    }
  }
  return x;
}
const upload = (page: Page, buffer: Buffer, via = '앨범에서 선택') => page.getByLabel(via).setInputFiles({ name: 'leaf.wav', mimeType: 'audio/wav', buffer });

test('GA4 이벤트: 시작 → 성공 → 도전장, 매개변수 이름이 표와 같다', async ({ page, context, browserName }) => {
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await upload(page, wav(crunch(8)), '앨범에서 선택');
  await page.getByRole('button', { name: '분석 결과 확인하기' }).click({ timeout: 15_000 });
  await expect(page.getByRole('img', { name: /^바삭점수 / })).toBeVisible();

  await page.getByRole('button', { name: '친구에게 도전장 보내기' }).click();
  await page.waitForTimeout(500);

  const ev = await events(page);
  const by = (n: string) => ev.filter((e) => e.name === n);
  expect(by('analyze_start')[0]?.params).toMatchObject({ source: 'gallery' });
  expect(Object.keys(by('analyze_start')[0]!.params).sort()).toEqual(['in_app', 'platform', 'source']);
  const ok = by('analyze_success')[0]!.params;
  expect(Object.keys(ok).sort()).toEqual(
    ['calib_version', 'decode_path', 'f_crisp', 'f_decay', 'f_density', 'f_impact', 'grade', 'in_app', 'is_gold', 'platform', 'proc_ms', 'score', 'score_bucket', 'valid_steps'].sort(),
  );
  expect(ok.score_bucket).toMatch(/^\d{2}-\d{2,3}$/);
  expect(ok.decode_path).toBe('webaudio');
  expect(by('challenge_created')[0]?.params).toEqual({ score_bucket: ok.score_bucket });
  expect(by('analyze_fail')).toHaveLength(0);
});

test('GA4 이벤트: 실패와 도전 링크 진입', async ({ page }) => {
  await page.goto('/?vs=92.4');
  await page.waitForTimeout(300);
  expect((await events(page)).filter((e) => e.name === 'challenge_opened')).toEqual([{ name: 'challenge_opened', params: { score_bucket: '90-95' } }]);
  await upload(page, wav(new Float32Array(22050 * 3)));
  await expect(page.getByText('소리 없음')).toBeVisible();
  const fail = (await events(page)).find((e) => e.name === 'analyze_fail')!;
  expect(fail.params).toMatchObject({ fail_reason: 'SILENT', decode_path: 'webaudio' });
});

test('?internal=1 → 모든 이벤트에 traffic_type=internal, ?internal=0 → 해제', async ({ page }) => {
  await page.goto('/?internal=1&vs=50.0');
  await page.waitForTimeout(300);
  expect((await events(page))[0]?.params).toMatchObject({ traffic_type: 'internal' });
  expect((await config(page))[2]).toMatchObject({ traffic_type: 'internal', debug_mode: true }); // DebugView용
  await page.goto('/?internal=0&vs=50.0');
  await page.waitForTimeout(300);
  expect((await events(page))[0]?.params).not.toHaveProperty('traffic_type');
  expect((await config(page))[2]).toEqual({}); // 일반 방문자는 debug_mode 없음
});

test('gtag.js는 첫 화면이 그려진 뒤 불러온다', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (r) => r.url().includes('googletagmanager') && requested.push(r.url()));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect.poll(() => requested.length).toBeGreaterThan(0);
  expect(requested[0]).toContain('id=G-V454DDVGMH');
});

test('점수 피드백: 기본은 숨김, ?feedback=1이면 보이고 영상 1건당 한 번만 score_feedback을 보낸다', async ({ page }, info) => {
  await page.goto('/');
  await upload(page, wav(crunch(8)));
  await page.getByRole('button', { name: '분석 결과 확인하기' }).click({ timeout: 15_000 });
  await expect(page.getByRole('img', { name: /^바삭점수 / })).toBeVisible();
  await expect(page.getByText('이 점수, 어떻게 느껴지나요?')).toHaveCount(0);

  await page.goto('/?feedback=1');
  await upload(page, wav(crunch(8)));
  await page.getByRole('button', { name: '분석 결과 확인하기' }).click({ timeout: 15_000 });
  await expect(page.getByText('이 점수, 어떻게 느껴지나요?')).toBeVisible();
  await page.screenshot({ path: `../../docs/design/captures/${info.project.name}-feedback.png`, fullPage: true });
  await page.getByRole('button', { name: '적당해요' }).click();
  await expect(page.getByText('의견 고맙습니다. CRISP 조정에 참고합니다.')).toBeVisible();
  const fb = (await events(page)).filter((e) => e.name === 'score_feedback');
  expect(fb).toHaveLength(1);
  expect(Object.keys(fb[0]!.params).sort()).toEqual(
    ['calib_version', 'f_crisp', 'f_decay', 'f_density', 'f_impact', 'grade', 'in_app', 'platform', 'rating', 'score', 'score_bucket', 'valid_steps'].sort(),
  );
  expect(fb[0]!.params.rating).toBe('ok');

  // 같은 영상을 다시 올리면(재감정) 이미 답한 것으로 보고 질문하지 않는다
  await page.goto('/?feedback=1');
  await upload(page, wav(crunch(8)));
  await page.getByRole('button', { name: '분석 결과 확인하기' }).click({ timeout: 15_000 });
  await expect(page.getByText('의견 고맙습니다. CRISP 조정에 참고합니다.')).toBeVisible();
  await expect(page.getByRole('button', { name: '낮아요' })).toHaveCount(0);
});
