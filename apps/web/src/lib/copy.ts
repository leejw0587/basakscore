/** docs/COPY.md의 문구 원본 사본. 문구를 바꾸면 COPY.md와 함께 고친다 (폰트 서브셋도 다시 만든다). */
import type { Grade } from 'scoring';
import { CRISP_LABEL } from 'scoring/src/version'; // 숫자만 담은 작은 파일이라 채점 코드가 메인 번들에 들어가지 않는다

/** §2 등급 칭호 */
export const TITLES: Record<Grade, string> = {
  S: '측정 한계 초과 · 99.9+',
  'A+': '레전드 바삭',
  A: '프리미엄 바삭',
  'B+': '상급 바삭',
  B: '준수한 바삭',
  'C+': '무난한 바삭',
  C: '애매한 바삭',
  D: '축축한 낙엽',
  F: '눅눅',
};

export type SubjectKey = 'crisp' | 'impact' | 'density' | 'decay';
export const SUBJECT_KEYS: readonly SubjectKey[] = ['crisp', 'impact', 'density', 'decay'];
export const SUBJECT_NAMES: Record<SubjectKey, string> = { crisp: '바삭도', impact: '타격감', density: '파열 밀도', decay: '여운' };

/** §3.2 1줄 — 실측 줄 (가장 높은 과목 기준) */
export const MEASURE_LINE: Record<SubjectKey, (v: { crispPct: number; peakDb: number; crunchPerSec: number; decayMs: number }) => string> = {
  crisp: (v) => `고역 비율 ${v.crispPct}% 측정.`,
  impact: (v) => `타격 피크 +${v.peakDb}dB 기록.`,
  density: (v) => `초당 파열음 ${v.crunchPerSec}회 검출.`,
  decay: (v) => `바삭 지속 ${v.decayMs}ms 측정.`,
};

/** §3.3 2줄 — 추정 줄. 키는 등급대 */
export type Band = 'top' | 'mid' | 'low';
export const ESTIMATE_LINES: Record<Band, readonly string[]> = {
  top: ['수분 함량 극저 추정.', '건조 상태 최상급 판정.', '결이 고운 개체로 판단.', '바스락 순도 매우 높음.'],
  mid: ['수분 함량 적정 추정.', '평균 이상의 건조 상태.', '무난한 바삭 구조 확인.', '양호한 낙엽으로 판단.'],
  low: ['수분 함량 높음 추정.', '습기 다량 감지.', '바삭 구조 일부 손실.', '낙엽이 다소 지쳐 있음.'],
};
export const WEAKNESS_LINE: Record<SubjectKey, string> = {
  crisp: '고역 성분 부족 확인.',
  impact: '타격감 다소 약함.',
  density: '파열음 밀도 낮음.',
  decay: '여운이 짧은 단타형.',
};

/** §3.4 3줄 — 권고 줄 */
export const ADVICE_LINES: Record<Grade, readonly string[]> = {
  S: [],
  'A+': ['즉시 보존을 권고합니다.', '액자 보관을 권고합니다.', '국가 등록을 검토 중입니다.'],
  A: ['자랑을 권고합니다.', '기념 촬영을 권고합니다.', '상위 개체로 등록합니다.'],
  'B+': ['산책 지속을 권고합니다.', '한 번 더 밟아도 좋습니다.', '양호. 계속 진행하십시오.'],
  B: ['산책 지속을 권고합니다.', '한 번 더 밟아도 좋습니다.', '양호. 계속 진행하십시오.'],
  'C+': ['양지 쪽 낙엽을 권고합니다.', '더 마른 낙엽을 찾으십시오.', '다음 낙엽을 기대합니다.'],
  C: ['양지 쪽 낙엽을 권고합니다.', '더 마른 낙엽을 찾으십시오.', '다음 낙엽을 기대합니다.'],
  D: ['햇빛 건조를 권고합니다.', '내일 재측정을 권고합니다.'],
  F: ['3일 건조 후 재측정 권고.', '다음 낙엽은 잘될 겁니다.', '낙엽 잘못이 아닙니다.'],
};

/** §3.5 이스터에그 덮어쓰기 */
export const OVERLOAD_LINES = ['계측 범위를 벗어났습니다.', 'CRISP 냉각 중.', '국가 관리가 필요합니다.'] as const;
export const GOLD_LINES = { estimate: '희귀 개체 판정.', advice: '금고 보관을 권고합니다.' } as const;
export const ANNIVERSARY_ADVICE = {
  '10.31': '오늘은 일찍 귀가하십시오.',
  '11.11': '빼빼로보다 바삭합니다.',
  '11.19': '수험생 여러분 응원합니다.',
} as const;

/** §5.1~5.2 공통·랜딩 */
export const COMMON = {
  headerTitle: '바삭점수',
  headerVersion: CRISP_LABEL,
  updatesLabel: '업데이트 기록',
  footerLinks: [
    { label: '소개', href: '/about' },
    { label: '개인정보처리방침', href: '/privacy' },
    { label: '이용 조건', href: '/terms' },
    { label: '문의', href: '/contact' },
  ],
} as const;

export const LANDING = {
  headline: ['낙엽 밟고,', '점수 받고,', '자랑하기.'],
  camera: '바로 찍기',
  gallery: '앨범에서 선택',
  note: '업로드한 영상은 서버로 전송되지 않습니다.',
  challenge: (score: string) => `친구의 ${score}점을 이겨보세요`,
  challengeS: '친구가 측정기를 고장 냈습니다. 도전하시겠습니까?',
  sampleAlt: '샘플 영수증. 바삭점수 96.4점, A+ 등급, 레전드 바삭',
} as const;

/** §5.3 분석 중 — 인쇄되는 줄 */
export const ANALYZING = {
  extract: '> 오디오 추출',
  fallback: '> 보조 디코더 가동',
  floor: '> 바닥 소음 측정',
  onsets: (n: number) => `> 파열음 검출: ${n}회`,
  subjects: '> 4과목 계산',
  done: '> 감정 완료',
  label: '감정 진행 중',
  confirm: '분석 결과 확인하기',
} as const;

/** §5.4 결과 */
export const RESULT = {
  saveSticker: '스티커 저장',
  copyImage: '이미지 복사',
  saveBadge: '미니 배지 저장',
  challenge: '친구에게 도전장 보내기',
  again: '다시 밟기 →',
  howTo: ['이미지 복사 후 스토리·릴스 편집 화면에서 붙여넣기,', '또는 스티커 → 사진 → 저장한 영수증 선택'],
  copyFailed: '복사가 안 되면 스티커 저장을 이용하세요',
  copied: '복사됨',
  saved: '저장됨',
  reappraisal: '이미 감정한 낙엽입니다. 다시 해도 점수는 같습니다.',
  longPress: '이미지를 길게 눌러 저장하세요',
  externalIos: '저장이 안 되면: 오른쪽 위 ··· → 외부 브라우저에서 열기',
  externalAndroid: '저장이 안 되면 Chrome에서 열기',
} as const;

/** §5.4 점수 피드백 (프로토타입) */
export const FEEDBACK = {
  question: '이 점수, 어떻게 느껴지나요?',
  low: '낮아요',
  ok: '적당해요',
  high: '높아요',
  thanks: '의견 감사합니다. CRISP 조정에 참고합니다.',
} as const;

/** §5.5 예외 영수증 */
export type ErrorCode = 'NO_CRUNCH' | 'TOO_SHORT' | 'SILENT' | 'DECODE_FAILED';
export const ERRORS: Record<ErrorCode, { title: string; detail: string; hint?: string }> = {
  NO_CRUNCH: { title: '바삭 신호 미검출', detail: '낙엽을 조금 더 세게 밟아 주세요.', hint: '바람·차 소리가 적은 곳에서, 폰을 발 가까이에 두고 다시 찍어 보세요.' },
  TOO_SHORT: { title: '측정 시간 부족', detail: '1초 이상 밟아 주세요.' },
  SILENT: {
    title: '소리 없음',
    detail: '소리가 녹음되지 않았습니다. 음소거와 마이크 권한을 확인해 주세요.',
    hint: 'iPhone: 설정 → 사용 중인 브라우저 → 마이크 켜기 · Android: 설정 → 앱 → 브라우저 → 권한 → 마이크 허용',
  },
  DECODE_FAILED: {
    title: '판독 불가',
    detail: '이 영상은 읽을 수 없습니다. 다른 영상으로 시도해 주세요.',
    hint: '바로 찍기가 안 되면 기본 카메라 앱으로 찍은 뒤 앨범에서 선택해 보세요.',
  },
};
export const ERROR_RETRY = '다시 밟기';
export const NOT_FOUND = { title: '페이지를 찾을 수 없음', detail: '주소를 다시 확인해 주세요.', home: '첫 화면으로' };

/** §6 도전 링크 공유 문구. score는 소수 1자리 문자열 */
/** 도전 공유 문구 (링크는 공유 시트의 url 항목으로 따로 보내 미리보기 카드가 뜨게 한다). S 등급이면 측정기 문구 */
export const challengeMessage = (score: string, isS: boolean) =>
  `[바삭점수] ${isS ? '측정기 고장냈는데 너도 해볼래?' : `내 낙엽은 ${score}점. 이겨볼 사람?`}`;
/** 공유 시트를 못 쓸 때 복사하는 문구: 문장 다음 줄에 링크 */
export const challengeCopyText = (message: string, url: string) => `${message}\n${url}`;

/** §8(DESIGN) 접근성: 결과 영수증 alt·숨김 텍스트 */
export function receiptAlt(d: { score: number; overCap?: boolean; grade: Grade; title: string; subjects: Record<SubjectKey, number> }): string {
  const head = `바삭점수 ${d.score.toFixed(1)}${d.overCap ? '+' : ''}점`;
  const subjects = SUBJECT_KEYS.map((k) => `${SUBJECT_NAMES[k]} ${d.subjects[k].toFixed(1)}`).join(', ');
  return `${head}, ${d.grade} 등급, ${d.title}. ${subjects}`;
}

/** §8 정적 페이지 */
export const SUPPORT_EMAIL = 'support@basakscore.online';
export const PAGES = {
  about: {
    title: '소개',
    body: '바삭점수는 낙엽 밟는 영상을 올리면 자체 제작 분석 알고리즘 CRISP가 소리를 채점해 바삭점수(100점 만점)와 등급을 매기고, 인스타그램 스토리·릴스에 붙일 영수증 스티커를 만들어 주는 웹 서비스입니다.',
    listenTitle: 'CRISP가 듣는 것',
    listen: [
      { name: '바삭도', text: '고음역 소리의 비율. 높을수록 바삭하게 들립니다.' },
      { name: '타격감', text: '밟는 순간의 세기와 날카로움.' },
      { name: '파열 밀도', text: '초당 터지는 미세한 파열음의 수.' },
      { name: '여운', text: '바삭거림이 이어지는 시간.' },
    ],
    tipsTitle: '더 나은 결과를 받는 법',
    tips: [
      '가장 바삭해 보이는 낙엽 하나를 골라 밟으세요. 여러 번 밟아도 가장 잘 밟은 몇 번의 소리로 채점합니다.',
      '바싹 마른 낙엽을 고르세요. 젖은 낙엽은 소리가 둔해 점수가 낮게 나옵니다.',
      '또렷하게 한 번에 밟으세요. 소리가 겹치지 않아야 더 잘 분석됩니다.',
      '과하게 많이 밟으면 소리가 섞여 분석 정확도가 떨어질 수 있습니다.',
    ],
    guideTitle: '권장 촬영 가이드',
    guide: [
      '길이는 1~3초면 충분합니다. 낙엽 하나를 밟는 장면만 담아 주세요. 1초가 안 되면 분석할 수 없고, 15초를 넘으면 앞 15초만 사용합니다.',
      '소리를 켜고 찍으세요. 음소거 영상은 분석할 수 없습니다.',
      '휴대폰을 발 가까이에 두고, 마이크를 손으로 가리지 마세요.',
      '바람·차 소리·말소리가 적은 곳이 좋습니다. 어느 정도는 걸러내지만 소음이 크면 밟는 소리를 놓칠 수 있습니다.',
    ],
    updatesLink: { before: '점수 기준이 바뀐 이력은 ', label: '업데이트 기록', after: '에서 볼 수 있습니다.' },
    notice: '바삭점수는 재미를 위한 서비스입니다. 점수는 소리의 특징을 계산한 결과이며, 낙엽의 실제 품질을 보증하지 않습니다.',
  },
  privacy: {
    title: '개인정보처리방침',
    effective: '이 방침은 2026년 11월 1일부터 적용됩니다.',
    sections: [
      { title: '수집하지 않는 것', text: '영상과 소리는 수집하지 않습니다. 영상은 이용자의 기기 안에서만 처리되며 서버로 전송되지 않습니다.' },
      { title: '수집하는 것', text: 'Google Analytics 4를 통해 이용 통계를 수집합니다. 쿠키로 부여한 임의의 식별자, 대략적인 위치, 기기 정보, 분석 점수 등을 이름·연락처와 연결하지 않고 수집하며, 보관 기간은 14개월입니다. 수집한 통계는 분석을 위해 Google BigQuery로 내보내며, 내보낸 사본은 분석이 끝나면 삭제합니다.' },
      { title: '이용 목적', text: '수집한 통계는 이용 현황 파악, 오류 개선, 점수 기준 조정, 광고 제공에 사용합니다. 문의 메일은 답변에만 사용합니다.' },
      { title: '브라우저 저장소', text: '같은 영상을 다시 감정했는지 확인하기 위해 점수 계산값의 해시를 브라우저에 저장합니다. 이 기록은 기기 밖으로 나가지 않습니다.' },
      { title: '문의 메일', text: '문의 메일을 보내면 보낸 분의 이메일 주소와 문의 내용을 답변 목적으로만 사용하며, 답변을 마친 뒤 3개월이 지나면 삭제합니다.' },
      { title: '광고', text: '카카오 애드핏이 광고 제공을 위해 쿠키 등 광고 식별자를 사용할 수 있으며, 이 정보는 카카오의 개인정보처리방침에 따라 처리됩니다. 브라우저 설정에서 쿠키를 차단하거나 삭제할 수 있습니다.' },
      { title: '외부 서비스와 국외 이전', text: '통계 분석에 Google LLC의 Google Analytics 4와 BigQuery, 광고에 카카오 애드핏을 사용합니다. Google은 정보를 미국 등 해외 서버에서 처리할 수 있으며, 항목과 보관 기간은 위 \'수집하는 것\'과 같습니다. 이를 원하지 않으면 브라우저에서 쿠키를 차단하거나 서비스를 이용하지 않으시면 됩니다.' },
      { title: '쿠키', text: '브라우저의 쿠키 설정에서 쿠키를 차단하거나 삭제할 수 있습니다. 차단해도 서비스를 이용하는 데 지장이 없습니다.' },
      { title: '이용자의 권리', text: '수집한 통계는 이름·연락처와 연결되지 않아 개별 열람·삭제가 어렵습니다. 문의 메일로 보낸 내용의 열람·삭제는 support@basakscore.online 으로 요청해 주세요.' },
      { title: '어린이', text: '이 서비스는 만 14세 미만 아동을 대상으로 하지 않으며, 이름·연락처 등 개인정보를 직접 수집하지 않습니다.' },
      { title: '개인정보 보호책임자', text: '바삭점수 운영자 · support@basakscore.online' },
    ],
  },
  terms: {
    title: '이용 조건',
    effective: '이 조건은 2026년 11월 1일부터 적용됩니다.',
    sections: [
      { title: '서비스의 성격', text: '바삭점수는 재미를 위한 시즌 한정 무료 서비스입니다. 점수와 등급은 소리의 특징을 계산한 결과이며 낙엽이나 소리의 실제 품질을 보증하지 않습니다.' },
      { title: '이용자의 영상', text: '업로드한 영상은 이용자의 기기 안에서만 처리되며 서비스는 영상을 저장하지 않습니다. 다른 사람의 얼굴이나 목소리, 개인정보가 담긴 영상은 올리지 않도록 주의해 주세요.' },
      { title: '결과물의 사용', text: '영수증 스티커와 미니 배지는 이용자가 개인 SNS에 자유롭게 게시할 수 있습니다. 바삭점수·CRISP의 이름과 디자인을 영리 목적으로 쓰려면 먼저 문의해 주세요.' },
      { title: '광고', text: '서비스에는 광고가 표시될 수 있습니다.' },
      { title: '서비스의 변경과 종료', text: '이 서비스는 2026년 단풍 시즌에 한해 운영하며, 12월 중순에 종료될 수 있습니다. 내용은 예고 없이 바뀔 수 있고, 종료할 때는 사이트에서 안내합니다.' },
      { title: '책임의 범위', text: '서비스는 있는 그대로 제공됩니다. 법이 허용하는 범위에서, 서비스 이용 중 생긴 문제에 대해 책임을 지지 않습니다.' },
      { title: '문의처', text: 'support@basakscore.online' },
    ],
  },
  updates: {
    title: '업데이트 기록',
    intro: 'CRISP의 점수 기준이 바뀔 때마다 버전을 올리고 여기에 기록합니다.',
    note: '이미 저장한 영수증의 점수와 버전은 그대로 남습니다.',
    /** 새 버전은 맨 위에 추가한다 (CRISP_VERSION도 함께 올린다) */
    entries: [
      {
        version: 'v1.0',
        date: '2026.10.22',
        notes: [
          '바삭도, 타격감, 파열 밀도, 여운 네 가지를 재서 점수를 매깁니다.',
          '눅눅한 낙엽은 60점 아래로 내려갑니다. 등급은 F가 60점 미만, D가 60점 이상 72점 미만입니다.',
          '낙엽 소리 샘플 59개로 기준을 맞췄습니다.',
        ],
      },
    ],
  },
  contact: {
    title: '문의',
    body: (email: string) => `문의는 ${email} 으로 보내 주세요.`,
    reply: '확인 후 순차적으로 답변드립니다.',
  },
} as const;

/** §9 광고 자리표시 */
export const AD_LABEL = '광고';
