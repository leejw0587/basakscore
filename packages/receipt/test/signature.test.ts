import { describe, expect, it } from 'vitest';
import { renderBadge, renderReceipt } from '../src/index';

describe('receipt 시그니처', () => {
  it('renderReceipt, renderBadge가 함수로 존재한다', () => {
    expect(typeof renderReceipt).toBe('function');
    expect(typeof renderBadge).toBe('function');
  });
});
