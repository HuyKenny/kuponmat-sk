/** Store FAQ: extra questions appear only when live offers hold the answer. */
import { describe, expect, it } from 'vitest';
import { storeFaq } from '../../src/lib/server/store-content';

const NOW = Date.UTC(2026, 10, 30, 12) / 1000;
const store = { name: 'Hebe', faq_json: null, kind: 'eshop', free_shipping_from_minor: null } as never;
const offer = (o: object) => ({ title: 'x', has_code: 0, discount_kind: null, discount_value: null, currency: null, min_order_minor: null, ends_at: null, ...o }) as never;

describe('storeFaq', () => {
  it('has only the generic questions when no offer backs an extra one', () => {
    expect(storeFaq(store, [offer({ title: 'Akcia' })], NOW)).toHaveLength(3);
  });
  it('adds Black Friday, shipping, highest discount and validity from live offers', () => {
    const q = storeFaq(store, [
      offer({ title: 'Black Friday zľavy až 40 %', discount_kind: 'percent', discount_value: 4000, ends_at: NOW + 3 * 86400 }),
      offer({ title: 'Doprava zadarmo od 49 €', discount_kind: 'free_shipping', min_order_minor: 4900, currency: 'EUR' }),
    ], NOW).map((x) => x.q);
    expect(q).toEqual(expect.arrayContaining(['Má Hebe zľavy na Black Friday?', 'Má Hebe dopravu zadarmo?', 'Aká je najvyššia zľava Hebe?', 'Dokedy platia zľavy Hebe?']));
  });
  it('never repeats a topic the editor FAQ already covers', () => {
    const s = { ...(store as object), faq_json: JSON.stringify([{ q: 'Je doprava zadarmo?', a: 'Áno.' }]) } as never;
    const q = storeFaq(s, [offer({ title: 'Doprava zadarmo od 49 €', discount_kind: 'free_shipping', min_order_minor: 4900, currency: 'EUR' })], NOW).map((x) => x.q);
    expect(q).toEqual(['Je doprava zadarmo?']);
  });
  it('ignores expired offers for the validity answer', () => {
    expect(storeFaq(store, [offer({ ends_at: NOW - 100 })], NOW).some((x) => x.q.startsWith('Dokedy'))).toBe(false);
  });
  it('answers first-purchase and newest-offer questions only from live offers', () => {
    const q = storeFaq(store, [offer({ title: 'Zľava 10 % za registráciu do newslettera', created_at: NOW - 86400 })], NOW).map((x) => x.q);
    expect(q).toEqual(expect.arrayContaining(['Má Hebe zľavový kód na prvý nákup alebo za registráciu?', 'Kedy pribudol posledný kupón Hebe?']));
  });
});
