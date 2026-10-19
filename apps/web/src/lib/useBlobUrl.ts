import { useEffect, useState } from 'react';

/** Blob을 만들어 object URL로 바꾼다. 언마운트·재생성 때 해제 */
export function useBlobUrl(make: () => Promise<Blob>, deps: unknown[]): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let alive = true;
    let u: string | undefined;
    void make().then((b) => {
      if (alive) setUrl((u = URL.createObjectURL(b)));
    });
    return () => {
      alive = false;
      if (u) URL.revokeObjectURL(u);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return url;
}
