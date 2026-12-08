import { useEffect } from 'react';
import { AD_LABEL } from '../lib/copy';
import { SEASON_ENDED, isPreviewHost, isTossHost } from '../lib/env';

/** 카카오 애드핏 단위 크기. AdFit에서 단위를 만들 때 같은 크기로 만든다 (SETUP-LOG.md) */
const AD_W = 320;
const AD_H = 100;
const ADFIT_SCRIPT = 'https://t1.kakaocdn.net/kas/static/ba.min.js';

const UNITS = {
  analyzing: import.meta.env.VITE_ADFIT_UNIT_ANALYZING as string | undefined,
  result: import.meta.env.VITE_ADFIT_UNIT_RESULT as string | undefined,
};

/**
 * 광고 자리 (ARCHITECTURE.md §7). 고정 높이를 먼저 확보해 레이아웃이 흔들리지 않는다.
 * 단위 ID가 비어 있으면 점선 테두리 + '광고' 라벨. 스크립트가 실패해도 앱에는 영향이 없다.
 * 랜딩·정적 페이지에는 두지 않는다. 저장·공유 버튼과는 24px 이상 띄운다.
 */
export function AdSlot({ slot }: { slot: keyof typeof UNITS }) {
  const unit = SEASON_ENDED || isPreviewHost() ? undefined : UNITS[slot]; // 미리보기에서는 광고 단위를 쓰지 않는다 (자기 광고 클릭 방지)
  useEffect(() => {
    if (!unit) return;
    const s = document.createElement('script');
    s.async = true;
    s.src = ADFIT_SCRIPT;
    document.body.appendChild(s);
    return () => s.remove();
  }, [unit]);

  if (SEASON_ENDED || isTossHost()) return null; // 시즌 종료(D-49)와 토스 미니앱에는 광고를 두지 않는다 (자리표시도 없음)

  return (
    <div
      className={`mx-auto flex items-center justify-center text-xs text-ink-soft ${unit ? '' : 'border border-dashed border-ink-soft'}`}
      style={{ width: AD_W, maxWidth: '100%', height: AD_H }}
      data-ad-slot={slot}
    >
      {unit ? (
        <ins className="kakao_ad_area" style={{ display: 'none' }} data-ad-unit={unit} data-ad-width={AD_W} data-ad-height={AD_H} />
      ) : (
        AD_LABEL
      )}
    </div>
  );
}
