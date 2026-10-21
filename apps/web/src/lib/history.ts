/** 재감정 판정용 감정 이력 (SCORING.md §8.2). 분석 해시와 CRISP 버전만 저장하고 기기 밖으로 나가지 않는다 */
import { CRISP_VERSION } from 'scoring/src/version';

const KEY = 'bsk_history';
const MAX = 50;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStore(): Store | null {
  try {
    return localStorage;
  } catch {
    return null; // 사생활 보호 모드 등에서 접근 자체가 막힐 수 있다
  }
}

/** 저장 항목은 `해시@버전`. 예전 형식(숫자 해시만)은 1.0으로 취급한다 */
const entry = (hash: number, version: string) => `${hash}@${version}`;
const normalize = (x: unknown): string => (typeof x === 'number' ? entry(x, '1.0') : String(x));

/**
 * 같은 영상을 **같은 CRISP 버전**으로 이미 감정했으면 true. 처음(또는 다른 버전)이면 이력에 남기고 false.
 * 버전이 바뀌면 같은 영상도 새 감정으로 본다 (점수가 달라질 수 있어 "점수는 같습니다" 안내가 거짓이 되지 않게).
 * 최대 50개, 오래된 것부터 버린다.
 */
export function checkAndRemember(hash: number, store: Store | null = defaultStore(), version: string = CRISP_VERSION): boolean {
  if (!store) return false;
  try {
    const list: string[] = (JSON.parse(store.getItem(KEY) ?? '[]') as unknown[]).map(normalize);
    const e = entry(hash, version);
    if (list.includes(e)) return true;
    store.setItem(KEY, JSON.stringify([...list, e].slice(-MAX)));
  } catch {
    // 저장소가 막혀 있거나 값이 깨졌으면 재감정 표시만 포기한다
  }
  return false;
}
