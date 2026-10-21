/**
 * CRISP 버전: 점수가 달라지는 변경마다 올린다 (docs/RELEASE.md §4).
 * 1.x = 같은 특징으로 기준값·점수 변환·판정 임계값을 보정, 2.0 = 특징 추가 또는 학습 모델.
 * 화면 표기·영수증·재감정 기록이 모두 여기서 읽는다. 올릴 때 apps/web/src/lib/copy.ts의 UPDATES에도 기록한다.
 * (보정 파일의 `version`은 데이터 버전이고 이 값과 따로 센다. 대응표는 UPDATES에 적는다.)
 */
export const CRISP_VERSION = '1.0';
export const CRISP_LABEL = `CRISP v${CRISP_VERSION}`;
