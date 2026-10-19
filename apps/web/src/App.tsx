import { lazy, Suspense } from 'react';
import { Landing } from './screens/Landing';

// DEV일 때만 import가 남고, 프로덕션 빌드에서는 청크째 제거된다.
const DevReceipts = import.meta.env.DEV
  ? lazy(() => import('./screens/DevReceipts').then((m) => ({ default: m.DevReceipts })))
  : null;

export function App() {
  if (DevReceipts && location.pathname === '/dev/receipts') {
    return (
      <Suspense fallback={null}>
        <DevReceipts />
      </Suspense>
    );
  }
  return <Landing />;
}
