import { describe, expect, it } from 'vitest';
import { bestOffers, offerScore, rankMoney, type MoneyOffer } from '../../src/lib/core/money-stores';

const o = (store_id: number, x: Partial<MoneyOffer>): MoneyOffer => ({ store_id, title: 'Akcia', type: 'deal', discount_kind: null, discount_value: null, currency: 'EUR', ...x });

describe('money stores', () => {
  it('scores a code with a value above a plain value, a plain code and free shipping', () => {
    expect(offerScore(o(1, { type: 'code', discount_kind: 'percent', discount_value: 1000 }))).toBeGreaterThan(offerScore(o(1, { discount_kind: 'percent', discount_value: 3000 })));
    expect(offerScore(o(1, { discount_kind: 'percent', discount_value: 1000 }))).toBeGreaterThan(offerScore(o(1, { type: 'code' })));
    expect(offerScore(o(1, { type: 'code' }))).toBeGreaterThan(offerScore(o(1, { discount_kind: 'free_shipping' })));
    expect(offerScore(o(1, { discount_kind: 'amount', discount_value: 500, currency: 'CZK' }))).toBe(0);
  });
  it('keeps the best offer per store, larger value on a tie', () => {
    const b = bestOffers([o(1, { discount_kind: 'percent', discount_value: 1000 }), o(1, { discount_kind: 'percent', discount_value: 2500 }), o(2, {})]);
    expect(b.get(1)!.discount_value).toBe(2500);
    expect(b.size).toBe(2);
  });
  it('puts stores with a valued offer first; rotation is stable per seed and differs between seeds', () => {
    const stores = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, slug: `s${i + 1}`, active: 1 }));
    const best = bestOffers(stores.map((s) => (s.id <= 5 ? o(s.id, { discount_kind: 'percent', discount_value: 1000 }) : o(s.id, {}))));
    const a = rankMoney(stores, best, 'rotate', 'kaufland');
    expect(a.slice(0, 5).every((s) => s.id <= 5)).toBe(true);
    expect(rankMoney(stores, best, 'rotate', 'kaufland').map((s) => s.id)).toEqual(a.map((s) => s.id));
    expect(rankMoney(stores, best, 'rotate', 'tesco').map((s) => s.id)).not.toEqual(a.map((s) => s.id));
    expect(rankMoney([...stores, { id: 99, slug: 'x', active: 3 }], best, 'best').some((s) => s.id === 99)).toBe(false); // no live offer → left out
  });
});

describe('money stores — best mode', () => {
  it('orders equal-score stores by the larger discount', () => {
    const stores = [{ id: 1, slug: 'a', active: 9 }, { id: 2, slug: 'b', active: 1 }];
    const best = bestOffers([o(1, { discount_kind: 'percent', discount_value: 500 }), o(2, { discount_kind: 'percent', discount_value: 3000 })]);
    expect(rankMoney(stores, best, 'best').map((s) => s.id)).toEqual([2, 1]);
  });
});
