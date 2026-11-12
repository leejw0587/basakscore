/** COPY.md §4 영수증 고정 문구의 원본 사본. 문구를 바꾸면 COPY.md와 함께 고친다. */
export const RECEIPT_TEXT = {
  brand: 'CRISP v1.0',
  subtitle: 'LEAF CRUNCH ANALYSIS · 낙엽 소리 분석',
  subtitleGold: 'GOLD EDITION · 낙엽 소리 분석',
  subjects: ['바삭도', '타격감', '파열 밀도', '여운'],
  totalLabel: '바 삭 점 수',
  reappraisal: '재감정 · 결과 동일',
  overloadBadge: '측정 한계 초과',
  hashtag: '#바삭점수 · basakscore.online',
  /** 토스 미니앱용: 자사 사이트 주소를 뺀다 (D-48) */
  hashtagToss: '#바삭점수',
  fine: '법적 효력 없음 · 낙엽 환불 불가',
} as const;

export const ANNIVERSARY_NAMES = {
  '10.31': '유령 낙엽',
  '11.11': '빼빼로 대신',
  '11.19': '수험생 응원',
} as const;
