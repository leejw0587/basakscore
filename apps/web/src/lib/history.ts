/** 재감정 판정용 감정 이력 (SCORING.md §8.2). 분석 해시만 저장하고 기기 밖으로 나가지 않는다 */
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

/** 이미 감정한 해시면 true. 처음이면 이력에 남기고 false. 최대 50개, 오래된 것부터 버린다 */
export function checkAndRemember(hash: number, store: Store | null = defaultStore()): boolean {
  if (!store) return false;
  try {
    const list: number[] = JSON.parse(store.getItem(KEY) ?? '[]');
    if (list.includes(hash)) return true;
    store.setItem(KEY, JSON.stringify([...list, hash].slice(-MAX)));
  } catch {
    // 저장소가 막혀 있거나 값이 깨졌으면 재감정 표시만 포기한다
  }
  return false;
}
