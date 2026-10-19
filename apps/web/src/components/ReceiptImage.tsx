/** 영수증 PNG를 <img>로 보여 준다 (길게 눌러 저장이 되려면 <img>여야 한다). -3° 기울임 + 종이 그림자 */
export function ReceiptImage({ src, alt }: { src?: string; alt: string }) {
  return (
    <div className="flex justify-center py-6">
      {src && <img src={src} alt={alt} style={{ width: 250, transform: 'rotate(-3deg)', filter: 'var(--shadow-receipt)' }} />}
    </div>
  );
}
