import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

// 콘솔 오류 0 상시 검사 (09). 위에서 일부러 막은 외부 스크립트의 로드 실패는 제외
const errors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  await page.route(/googletagmanager\.com|google-analytics\.com|(daumcdn|kakaocdn)\.net/, (r) => r.abort());
  const list: string[] = [];
  errors.set(page, list);
  page.on('pageerror', (e) => list.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) list.push(m.text());
  });
});
test.afterEach(({ page }) => {
  expect(errors.get(page)).toEqual([]);
});

const CAPTURES = join(import.meta.dirname, '../../../docs/design/captures');
mkdirSync(CAPTURES, { recursive: true });

/**
 * 합성음 (packages/scoring/test/synth.ts와 같은 방식: 배경 잡음 + 1초마다 밟기).
 * 그 파일은 scoring 소스를 import해서 Playwright(Node ESM)가 calibration.json을 못 읽는다.
 */
function synth(kind: 'crunch' | 'sine', sec: number, seed = 1): Float32Array {
  let st = seed >>> 0;
  const rnd = () => ((st = (Math.imul(st, 1664525) + 1013904223) >>> 0) / 2 ** 31) - 1;
  const SR = 22050;
  const x = new Float32Array(Math.round(sec * SR));
  for (let i = 0; i < x.length; i++) x[i] = 0.001 * rnd();
  for (let t0 = 0.5; t0 + 0.4 < sec; t0 += 1) {
    const o = Math.round(t0 * SR);
    if (kind === 'sine') {
      for (let i = 0; i < 0.3 * SR; i++) x[o + i]! += 0.3 * Math.exp(-i / SR / 0.15) * Math.sin((2 * Math.PI * 1000 * i) / SR);
    } else {
      for (let c = 0; c < 45; c++) {
        const at = Math.round(((rnd() + 1) / 2) * 0.3 * SR);
        const amp = 0.3 * Math.exp(-at / SR / 0.15);
        for (let i = 0; i < 0.002 * SR; i++) x[o + at + i]! += amp * rnd();
      }
    }
  }
  return x;
}

/** Float32 모노 PCM → 16bit WAV. 영상 대신 오디오 파일을 올려도 같은 디코딩 경로를 탄다 */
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
const CRUNCH = wav(synth('crunch', 8, 7));
const SILENT = wav(new Float32Array(22050 * 3));
const SINE = wav(synth('sine', 6));
const upload = (page: Page, buffer: Buffer) =>
  page.getByLabel('앨범에서 선택').setInputFiles({ name: 'leaf.wav', mimeType: 'audio/wav', buffer });

test.describe('랜딩', () => {
  test('헤드라인·버튼·푸터, 광고 없음', async ({ page }, info) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('낙엽 밟고,점수 받고,자랑하기.');
    await expect(page.getByText('바로 찍기')).toBeVisible();
    await expect(page.getByText('앨범에서 선택')).toBeVisible();
    await expect(page.getByText('업로드한 영상은 서버로 전송되지 않습니다.')).toBeVisible();
    await expect(page.getByRole('link', { name: '개인정보처리방침' })).toBeVisible();
    await expect(page.getByText('친구의')).toHaveCount(0);
    await expect(page.locator('[data-ad-slot]')).toHaveCount(0); // 랜딩에는 광고 없음
    await expect(page.getByAltText(/샘플 영수증/)).toBeVisible();
    await page.screenshot({ path: join(CAPTURES, `${info.project.name}-landing.png`), fullPage: true });
  });

  test('?vs= 도전장 띠', async ({ page }, info) => {
    await page.goto('/?vs=92.4');
    await expect(page.getByText('친구의 92.4점을 이겨보세요')).toBeVisible();
    await page.screenshot({ path: join(CAPTURES, `${info.project.name}-landing-challenge.png`) });
    await page.goto('/?vs=99.0'); // S 등급(99.0 이상) 도전장
    await expect(page.getByText('친구가 측정기를 고장 냈습니다. 도전하시겠습니까?')).toBeVisible();
    await page.goto('/?vs=err'); // 예전 ERR 도전 링크는 무시한다
    await expect(page.getByText('친구')).toHaveCount(0);
    await page.goto('/?vs=100.0');
    await expect(page.getByText('친구')).toHaveCount(0);
  });
});

test('영상 → 분석 중 → 결과 → 재감정', async ({ page }, info) => {
  const name = info.project.name;
  await page.goto('/');
  await upload(page, CRUNCH);
  await expect(page.getByText('> 오디오 추출')).toBeVisible();
  await expect(page.locator('[data-ad-slot="analyzing"]')).toHaveText('광고'); // 단위 ID가 없으면 점선 자리표시
  await page.waitForTimeout(2500);
  await page.screenshot({ path: join(CAPTURES, `${name}-analyzing.png`) });
  // 감정이 끝나도 결과로 자동 이동하지 않는다. 버튼을 눌러야 넘어간다
  const confirm = page.getByRole('button', { name: '분석 결과 확인하기' });
  await expect(confirm).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('> 감정 완료')).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByRole('img', { name: /^바삭점수 / })).toHaveCount(0);
  await page.screenshot({ path: join(CAPTURES, `${name}-analyzing-done.png`) });
  await confirm.click();

  const img = page.getByRole('img', { name: /^바삭점수 / });
  await expect(img).toBeVisible({ timeout: 15_000 });
  for (const label of ['스티커 저장', '이미지 복사', '미니 배지 저장', '친구에게 도전장 보내기', '다시 밟기 →']) {
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(page.locator('[data-ad-slot="result"]')).toHaveText('광고');
  await expect(page.getByText('이미 감정한 낙엽입니다')).toHaveCount(0);
  await expect(page.getByText('캡션 복사')).toHaveCount(0);
  await expect(page.getByText('이미지 복사 후 스토리·릴스')).toHaveCSS('text-align', 'center');
  await expect(page.locator('p.sr-only')).toContainText('등급');
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(CAPTURES, `${name}-result.png`), fullPage: true });

  // 헤더의 '바삭점수'를 누르면 첫 화면으로 간다
  await page.getByRole('link', { name: '바삭점수' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('낙엽 밟고,점수 받고,자랑하기.');

  // 같은 영상을 다시 올리면 재감정
  await page.goto('/');
  await upload(page, CRUNCH);
  await page.getByRole('button', { name: '분석 결과 확인하기' }).click({ timeout: 15_000 });
  await expect(page.getByText('이미 감정한 낙엽입니다. 다시 해도 점수는 같습니다.')).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: join(CAPTURES, `${name}-result-reappraisal.png`), fullPage: true });
});

test('예외 영수증: 소리 없음 · 바삭 신호 미검출', async ({ page }, info) => {
  const name = info.project.name;
  await page.goto('/');
  await upload(page, SILENT);
  await expect(page.getByText('소리 없음')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText('소리가 녹음되지 않았습니다. 음소거와 마이크 권한을 확인해 주세요.')).toBeVisible();
  await expect(page.getByText(/설정 → 사용 중인 브라우저 → 마이크 켜기/)).toBeVisible();
  await page.screenshot({ path: join(CAPTURES, `${name}-error-silent.png`) });
  await page.getByRole('button', { name: '다시 밟기' }).click();
  await expect(page.getByText('바로 찍기')).toBeVisible();

  await upload(page, SINE);
  await expect(page.getByText('바삭 신호 미검출')).toBeVisible({ timeout: 10_000 });
  await page.screenshot({ path: join(CAPTURES, `${name}-error-no-crunch.png`) });
});

test('정적 페이지: 소개·개인정보처리방침·문의 (광고 없음, 푸터에서 이동)', async ({ page }, info) => {
  await page.goto('/');
  await page.getByRole('link', { name: '소개' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '소개' })).toBeVisible();
  await expect(page.getByText('CRISP가 듣는 것')).toBeVisible();
  await expect(page.getByText('자체 제작 분석 알고리즘 CRISP')).toBeVisible();
  await expect(page.getByText('더 나은 결과를 받는 법')).toBeVisible();
  await expect(page.getByText('권장 촬영 가이드')).toBeVisible();
  await expect(page.getByText('낙엽의 실제 품질을 보증하지 않습니다.')).toBeVisible();
  await expect(page.locator('[data-ad-slot]')).toHaveCount(0);
  await page.screenshot({ path: join(CAPTURES, `${info.project.name}-about.png`), fullPage: true });

  await page.goto('/privacy');
  await expect(page.getByRole('heading', { level: 1, name: '개인정보처리방침' })).toBeVisible();
  await expect(page.getByText('보관 기간은 14개월입니다.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'support@basakscore.online' }).first()).toHaveAttribute('href', 'mailto:support@basakscore.online');

  await expect(page.getByText('이 방침은 2026년 12월 10일부터 적용됩니다.')).toBeVisible();
  await expect(page.getByRole('heading', { name: '외부 서비스와 국외 이전' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '개인정보 보호책임자' })).toBeVisible();

  await page.getByRole('link', { name: '이용 조건' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '이용 조건' })).toBeVisible();
  await expect(page.getByText('낙엽이나 소리의 실제 품질을 보증하지 않습니다.')).toBeVisible();
  await expect(page.getByRole('heading', { name: '서비스의 변경과 종료' })).toBeVisible();
  await page.screenshot({ path: join(CAPTURES, `${info.project.name}-terms.png`), fullPage: true });

  await page.goto('/contact');
  await expect(page.getByRole('heading', { level: 1, name: '문의' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'support@basakscore.online' })).toBeVisible();
  await page.getByRole('link', { name: '바삭점수' }).click(); // 헤더 제목 = 첫 화면 링크
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('낙엽 밟고,점수 받고,자랑하기.');
});

test('robots.txt와 sitemap.xml이 받아진다', async ({ request }) => {
  const robots = await request.get('/robots.txt');
  expect(robots.ok()).toBe(true);
  expect(await robots.text()).toContain('Sitemap: https://basakscore.online/sitemap.xml');
  const map = await request.get('/sitemap.xml');
  expect(map.ok()).toBe(true);
  const xml = await map.text();
  for (const p of ['/', '/about', '/privacy', '/terms', '/contact']) expect(xml).toContain(`<loc>https://basakscore.online${p}</loc>`);
});

test('업데이트 기록: 헤더의 버전과 소개 페이지에서 열린다', async ({ page }, info) => {
  await page.goto('/');
  await page.getByRole('link', { name: /CRISP v1\.0/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: '업데이트 기록' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /^v1\.0/ })).toBeVisible();
  await expect(page.getByText('이미 저장한 영수증의 점수와 버전은 그대로 남습니다.')).toBeVisible();
  await page.screenshot({ path: join(CAPTURES, `${info.project.name}-updates.png`), fullPage: true });
  await page.goto('/about');
  await page.getByRole('link', { name: '업데이트 기록', exact: true }).click(); // 헤더 링크의 이름은 `CRISP v1.0 업데이트 기록`이라 정확히 일치하지 않는다
  await expect(page.getByRole('heading', { level: 1, name: '업데이트 기록' })).toBeVisible();
});

test('canonical은 basakscore.online 기준이고 쿼리를 뺀다', async ({ page }) => {
  await page.goto('/about?utm_source=x');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://basakscore.online/about');
  await page.goto('/?vs=92.4');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://basakscore.online/');
});

test('security.txt가 받아진다', async ({ request }) => {
  const r = await request.get('/.well-known/security.txt');
  expect(r.ok()).toBe(true);
  const t = await r.text();
  expect(t).toContain('Contact: mailto:support@basakscore.online');
  expect(t).toMatch(/^Expires: /m);
});

test('favicon·OG 메타가 있고 파일이 받아진다', async ({ page, request }) => {
  await page.goto('/');
  for (const href of ['/favicon.svg', '/favicon.ico', '/apple-touch-icon.png', '/og.png']) {
    const res = await request.get(href);
    expect(res.status(), href).toBe(200);
  }
  await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute('href', '/favicon.svg');
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/apple-touch-icon.png');
});

test('404: 없는 주소는 예외 영수증, 버튼으로 첫 화면', async ({ page }, info) => {
  await page.goto('/nope/zzz');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('페이지를 찾을 수 없음');
  await page.screenshot({ path: join(CAPTURES, `${info.project.name}-404.png`) });
  await page.getByRole('button', { name: '첫 화면으로' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('낙엽 밟고,점수 받고,자랑하기.');
});
