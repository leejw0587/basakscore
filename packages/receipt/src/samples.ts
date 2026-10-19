import type { Grade } from 'scoring';
import type { AnniversaryKey, ReceiptData } from './types';

/** 개발 미리보기·테스트·랜딩 샘플용 데이터. 문구는 COPY.md §2·§3에서, 점수는 SCORING.md §6 등급 경계(D-26)에 맞췄다. */

type Base = Pick<ReceiptData, 'score' | 'overCap' | 'subjects' | 'title' | 'comments' | 'receiptNo' | 'dateTime'>;

const s = (crisp: number, impact: number, density: number, decay: number) => ({ crisp, impact, density, decay });

const BY_GRADE: Record<Grade, Base> = {
  'A+': { score: 96.4, subjects: s(94.1, 88.7, 96.0, 79.3), title: '레전드 바삭', receiptNo: '1019-0427', dateTime: '2026.10.19 17:42', comments: ['초당 파열음 47회 검출.', '수분 함량 극저 추정.', '즉시 보존을 권고합니다.'] },
  A: { score: 91.2, subjects: s(87.3, 83.0, 88.2, 74.5), title: '프리미엄 바삭', receiptNo: '1019-1180', dateTime: '2026.10.19 17:50', comments: ['타격 피크 +31dB 기록.', '건조 상태 최상급 판정.', '자랑을 권고합니다.'] },
  'B+': { score: 87.8, subjects: s(81.2, 76.4, 82.0, 68.8), title: '상급 바삭', receiptNo: '1019-2046', dateTime: '2026.10.19 18:11', comments: ['고역 비율 64% 측정.', '무난한 바삭 구조 확인.', '산책 지속을 권고합니다.'] },
  B: { score: 84.6, subjects: s(78.2, 74.5, 80.1, 66.0), title: '준수한 바삭', receiptNo: '1019-3391', dateTime: '2026.10.19 18:30', comments: ['초당 파열음 31회 검출.', '평균 이상의 건조 상태.', '한 번 더 밟아도 좋습니다.'] },
  'C+': { score: 81.3, subjects: s(70.5, 66.2, 71.9, 60.3), title: '무난한 바삭', receiptNo: '1019-4472', dateTime: '2026.10.19 18:42', comments: ['바삭 지속 310ms 측정.', '양호한 낙엽으로 판단.', '더 마른 낙엽을 찾으십시오.'] },
  C: { score: 77.9, subjects: s(66.0, 58.4, 65.1, 57.7), title: '애매한 바삭', receiptNo: '1019-5128', dateTime: '2026.10.19 18:55', comments: ['초당 파열음 19회 검출.', '타격감 다소 약함.', '양지 쪽 낙엽을 권고합니다.'] },
  D: { score: 73.5, subjects: s(57.4, 49.9, 52.3, 61.0), title: '축축한 낙엽', receiptNo: '1019-6034', dateTime: '2026.10.19 19:02', comments: ['초당 파열음 12회 검출.', '습기 다량 감지.', '햇빛 건조를 권고합니다.'] },
  F: { score: 66.8, subjects: s(38.4, 45.0, 30.2, 52.7), title: '눅눅', receiptNo: '1019-3302', dateTime: '2026.10.19 19:20', comments: ['초당 파열음 8회 검출.', '수분 함량 높음 추정.', '3일 건조 후 재측정 권고.'] },
  S: { score: 99.9, overCap: true, subjects: s(99.9, 99.2, 99.9, 97.8), title: '측정 한계 초과 · 99.9+', receiptNo: '1019-0001', dateTime: '2026.10.19 18:03', comments: ['계측 범위를 벗어났습니다.', 'CRISP 냉각 중.', '국가 관리가 필요합니다.'] },
};

function make(grade: Grade, over: Partial<ReceiptData> = {}): ReceiptData {
  const b = BY_GRADE[grade];
  return { grade, ...b, hash: parseInt(b.receiptNo.replace('-', ''), 10) * 7 + 3, isGold: false, anniversary: null, reappraisal: false, ...over };
}

const ANNIV: Record<AnniversaryKey, { dateTime: string; line: string }> = {
  '10.31': { dateTime: '2026.10.31 21:10', line: '오늘은 일찍 귀가하십시오.' },
  '11.11': { dateTime: '2026.11.11 16:24', line: '빼빼로보다 바삭합니다.' },
  '11.19': { dateTime: '2026.11.19 20:05', line: '수험생 여러분 응원합니다.' },
};

function anniv(key: AnniversaryKey, over: Partial<ReceiptData> = {}): ReceiptData {
  const a = ANNIV[key];
  const base = make('B');
  return { ...base, anniversary: key, dateTime: a.dateTime, receiptNo: `${key.replace('.', '')}-2210`, comments: [base.comments[0], base.comments[1], a.line], ...over };
}

const GOLD_COMMENTS: ReceiptData['comments'] = ['초당 파열음 39회 검출.', '희귀 개체 판정.', '금고 보관을 권고합니다.'];

/** 영수증 변형 전부 (등급 9종, 골드, 기념일 3종, 재감정, 골드+기념일) */
export const SAMPLE_RECEIPTS: { name: string; data: ReceiptData }[] = [
  ...(['A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'F', 'S'] as const).map((g) => ({ name: `grade-${g}`, data: make(g) })),
  { name: 'gold', data: make('A', { isGold: true, score: 91.8, receiptNo: '1019-7707', dateTime: '2026.10.19 17:58', comments: GOLD_COMMENTS }) },
  { name: 'anniv-10.31', data: anniv('10.31') },
  { name: 'anniv-11.11', data: anniv('11.11') },
  { name: 'anniv-11.19', data: anniv('11.19') },
  { name: 'reappraisal', data: make('F', { reappraisal: true }) },
  { name: 'gold-anniv', data: anniv('11.11', { isGold: true, grade: 'A', title: '프리미엄 바삭', score: 91.8, comments: ['초당 파열음 39회 검출.', '희귀 개체 판정.', '빼빼로보다 바삭합니다.'] }) },
];
