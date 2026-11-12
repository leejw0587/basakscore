import { describe, expect, it } from 'vitest';
import type { Grade } from 'scoring';
import { scoreBucket } from './analytics';
import { challengeUrl, parseChallenge } from './challenge';
import {
  ADVICE_LINES,
  ANNIVERSARY_ADVICE,
  ESTIMATE_LINES,
  GOLD_LINES,
  OVERLOAD_LINES,
  MEASURE_LINE,
  challengeCopyText,
  challengeMessage,
  receiptAlt,
  TITLES,
  WEAKNESS_LINE,
} from './copy';
import { anniversaryOf } from './easter';
import { isPreviewHost, isTossHost } from './env';
import { checkAndRemember } from './history';
import { buildReceiptData, composeComments, type ScoreOk } from './receipt-data';

const ok = (over: Partial<ScoreOk> = {}): ScoreOk => ({
  ok: true,
  calibVersion: 'v0',
  score: 70,
  grade: 'B',
  subjects: { crisp: 70, impact: 70, density: 70, decay: 70 },
  raw: { crisp: 0.6, impact: 20, density: 50, decay: 300 },
  measures: { crunchPerSec: 47, peakOverFloorDb: 31.4, decayMs: 388 },
  validSteps: 5,
  hash: 123456,
  isGold: false,
  overCap: false,
  ...over,
});

describe('코멘트 조합 (COPY.md §3)', () => {
  it('모든 후보 문장은 18자 이하 (영수증 한 줄)', () => {
    const lines = [
      ...Object.values(TITLES),
      ...OVERLOAD_LINES,
      ...Object.values(ESTIMATE_LINES).flat(),
      ...Object.values(WEAKNESS_LINE),
      ...Object.values(ADVICE_LINES).flat(),
      ...Object.values(GOLD_LINES),
      ...Object.values(ANNIVERSARY_ADVICE),
      ...Object.values(MEASURE_LINE).map((f) => f({ crispPct: 100, peakDb: 99, crunchPerSec: 999, decayMs: 800 })),
    ];
    for (const l of lines) expect(l.length, l).toBeLessThanOrEqual(18);
  });

  it('1줄: 가장 높은 과목의 실측값', () => {
    const r = ok({ subjects: { crisp: 60, impact: 60, density: 90, decay: 60 } });
    expect(composeComments(r, null)[0]).toBe('초당 파열음 47회 검출.');
    expect(composeComments(ok({ subjects: { crisp: 90, impact: 60, density: 60, decay: 60 } }), null)[0]).toBe('고역 비율 60% 측정.');
  });

  it('2줄: 약점 문장은 가장 낮은 과목이 나머지 평균보다 25점 이상 낮을 때만', () => {
    expect(composeComments(ok({ subjects: { crisp: 80, impact: 80, density: 80, decay: 55 } }), null)[1]).toBe('여운이 짧은 단타형.');
    expect(ESTIMATE_LINES.mid).toContain(composeComments(ok({ subjects: { crisp: 80, impact: 80, density: 80, decay: 56 } }), null)[1]);
  });

  it('3줄: 우선순위 S > 골드 > 기념일 > 일반', () => {
    expect(composeComments(ok({ grade: 'S', score: 99.9, isGold: true }), '11.11')).toEqual(OVERLOAD_LINES);
    expect(composeComments(ok({ isGold: true }), '11.11').slice(1)).toEqual([GOLD_LINES.estimate, GOLD_LINES.advice]);
    expect(composeComments(ok(), '11.11')[2]).toBe(ANNIVERSARY_ADVICE['11.11']);
    expect(ADVICE_LINES.B).toContain(composeComments(ok(), null)[2]);
  });

  it('같은 입력 = 같은 코멘트, 해시가 다르면 후보가 바뀐다', () => {
    expect(composeComments(ok(), null)).toEqual(composeComments(ok(), null));
    const seen = new Set(Array.from({ length: 64 }, (_, h) => composeComments(ok({ hash: h * 7919 }), null)[1]));
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe('영수증 데이터', () => {
  it('번호·시각은 한국 시간 기준 (기기 시간대 무관)', () => {
    const d = buildReceiptData(ok({ hash: 427 }), new Date('2026-10-19T08:42:00Z'), false); // KST 17:42
    expect(d.receiptNo).toBe('1019-0427');
    expect(d.dateTime).toBe('2026.10.19 17:42');
    expect(d.title).toBe(TITLES.B);
  });
  it('자정 직전·직후 날짜가 KST로 넘어간다', () => {
    expect(buildReceiptData(ok(), new Date('2026-10-30T14:59:00Z'), false).dateTime).toBe('2026.10.30 23:59');
    expect(buildReceiptData(ok(), new Date('2026-10-30T15:00:00Z'), false).dateTime).toBe('2026.10.31 00:00');
  });
  it('기념일: 10.31·11.11·11.19만', () => {
    expect(anniversaryOf(new Date('2026-10-30T15:00:00Z'))).toBe('10.31');
    expect(anniversaryOf(new Date('2026-11-11T03:00:00Z'))).toBe('11.11');
    expect(anniversaryOf(new Date('2026-11-19T10:00:00Z'))).toBe('11.19');
    expect(anniversaryOf(new Date('2026-11-12T03:00:00Z'))).toBeNull();
  });
  it('등급마다 칭호가 있다', () => {
    for (const g of Object.keys(TITLES) as Grade[]) expect(TITLES[g].length).toBeGreaterThan(0);
  });
});

describe('alt (DESIGN.md §8)', () => {
  it('alt는 DESIGN.md 예시와 같은 형식', () => {
    expect(receiptAlt({ score: 92.4, grade: 'A+', title: '레전드 바삭', subjects: { crisp: 94.1, impact: 88.7, density: 96, decay: 79.3 } })).toBe(
      '바삭점수 92.4점, A+ 등급, 레전드 바삭. 바삭도 94.1, 타격감 88.7, 파열 밀도 96.0, 여운 79.3',
    );
  });
});

describe('도전 공유 문구 (COPY.md §6)', () => {
  it('브랜드 접두어가 붙고, 복사본은 문장 다음 줄에 링크', () => {
    expect(challengeMessage('92.4', false)).toBe('[바삭점수] 내 낙엽은 92.4점. 이겨볼 사람?');
    expect(challengeMessage('99.9', true)).toBe('[바삭점수] 측정기 고장냈는데 너도 해볼래?');
    expect(challengeCopyText(challengeMessage('92.4', false), 'https://basakscore.online/?vs=92.4')).toBe(
      '[바삭점수] 내 낙엽은 92.4점. 이겨볼 사람?\nhttps://basakscore.online/?vs=92.4',
    );
  });
  it('99.9를 넘은 점수는 alt에 99.9+', () => {
    expect(receiptAlt({ score: 99.9, overCap: true, grade: 'S', title: '측정 한계 초과 · 99.9+', subjects: { crisp: 99, impact: 99, density: 99, decay: 99 } })).toContain('바삭점수 99.9+점, S 등급');
  });
});

describe('도전 링크 (ARCHITECTURE.md §5)', () => {
  it('?vs= 검증', () => {
    expect(parseChallenge('?vs=92.4')).toEqual({ score: '92.4' });
    for (const bad of ['', '?vs=', '?vs=100.0', '?vs=92', '?vs=92.45', '?vs=-3.0', '?vs=err', '?vs=ERR', '?vs=abc', '?vs=1e1.0']) expect(parseChallenge(bad), bad).toBeNull();
  });
  it('링크 만들기', () => {
    expect(challengeUrl(92.4)).toBe('https://basakscore.online/?vs=92.4');
  });
});

describe('재감정 이력 (SCORING.md §8.2)', () => {
  const fake = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  it('처음은 false, 같은 해시를 다시 보면 true', () => {
    const s = fake();
    expect(checkAndRemember(1, s)).toBe(false);
    expect(checkAndRemember(1, s)).toBe(true);
    expect(checkAndRemember(2, s)).toBe(false);
  });
  it('버전이 다르면 같은 영상도 새 감정이다', () => {
    const s = fake();
    expect(checkAndRemember(7, s, '1.0')).toBe(false);
    expect(checkAndRemember(7, s, '1.0')).toBe(true);
    expect(checkAndRemember(7, s, '1.1')).toBe(false); // 모델이 바뀌어 점수가 달라질 수 있다
    expect(checkAndRemember(7, s, '1.1')).toBe(true);
    expect(checkAndRemember(7, s, '1.0')).toBe(true);
  });
  it('예전 형식(숫자 해시만 저장)은 1.0으로 읽는다', () => {
    const s = fake();
    s.setItem('bsk_history', JSON.stringify([5]));
    expect(checkAndRemember(5, s, '1.0')).toBe(true);
    expect(checkAndRemember(5, s, '1.1')).toBe(false);
  });
  it('최대 50개, 오래된 것부터 버린다', () => {
    const s = fake();
    for (let i = 0; i < 51; i++) checkAndRemember(i, s);
    expect(checkAndRemember(0, s)).toBe(false); // 밀려났다
    expect(checkAndRemember(50, s)).toBe(true);
  });
  it('저장소가 없거나 깨져 있어도 던지지 않는다', () => {
    expect(checkAndRemember(1, null)).toBe(false);
    expect(checkAndRemember(1, { getItem: () => '{깨짐', setItem: () => {} })).toBe(false);
    expect(
      checkAndRemember(1, {
        getItem: () => null,
        setItem: () => {
          throw new Error('quota');
        },
      }),
    ).toBe(false);
  });
});

describe('score_bucket (ARCHITECTURE.md §6.3)', () => {
  it('5점 단위 구간 문자열', () => {
    expect(scoreBucket(92.4)).toBe('90-95');
    expect(scoreBucket(90)).toBe('90-95');
    expect(scoreBucket(99.9)).toBe('95-100');
    expect(scoreBucket(55.3)).toBe('55-60');
    expect(scoreBucket(0)).toBe('0-5');
  });
});

describe('미리보기 주소 판별 (RELEASE.md §2.1)', () => {
  it('미리보기 배포 주소만 true', () => {
    expect(isPreviewHost('abc123.basakscore.pages.dev')).toBe(true);
    expect(isPreviewHost('copy-about-bottom-order.basakscore.pages.dev')).toBe(true);
  });
  it('운영 주소·기본 주소·로컬은 false', () => {
    expect(isPreviewHost('basakscore.online')).toBe(false);
    expect(isPreviewHost('basakscore.pages.dev')).toBe(false);
    expect(isPreviewHost('localhost')).toBe(false);
    expect(isPreviewHost('evilbasakscore.pages.dev')).toBe(false);
  });
});

describe('앱인토스 미니앱 주소 판별', () => {
  it('운영·QR 테스트 주소는 true, 웹 주소는 false', () => {
    expect(isTossHost('basakscore.web.tossmini.com')).toBe(true);
    expect(isTossHost('basakscore.private-web.tossmini.com')).toBe(true);
    expect(isTossHost('basakscore.online')).toBe(false);
    expect(isTossHost('eviltossmini.com')).toBe(false);
  });
});
