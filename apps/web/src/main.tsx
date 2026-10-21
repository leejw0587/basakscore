import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/app.css';
import { App } from './App';

// 같은 사이트가 basakscore.pages.dev로도 열리므로, 검색엔진에는 항상 basakscore.online 주소를 대표로 알린다 (쿼리 제외)
const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
if (canonical) canonical.href = `https://basakscore.online${location.pathname.replace(/\/+$/, '') || '/'}`;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
