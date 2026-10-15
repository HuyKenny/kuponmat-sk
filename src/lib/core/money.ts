/** Money and discount values. Money = integer minor units; percent = basis points. */

const NBSP = ' ';

/** 1999 → "19,99 €"; 2000 → "20 €" (sk-SK style, non-breaking spaces). */
export function formatEur(minor: number): string {
  const neg = minor < 0;
  const abs = Math.abs(Math.round(minor));
  const whole = Math.floor(abs / 100);
  const cents = abs % 100;
  const w = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return `${neg ? '−' : ''}${w}${cents ? ',' + String(cents).padStart(2, '0') : ''}${NBSP}€`;
}

export function formatMoney(minor: number, currency: string): string {
  if (currency === 'EUR') return formatEur(minor);
  const whole = (minor / 100).toFixed(minor % 100 ? 2 : 0).replace('.', ',');
  return `${whole}${NBSP}${currency}`;
}

/** 1500 bp → "15 %". */
export function formatPercent(bp: number): string {
  const v = bp / 100;
  return `${Number.isInteger(v) ? v : v.toFixed(1).replace('.', ',')}${NBSP}%`;
}

/** "12,50" / "12.5" / "1 299" → minor units; null when not a sane positive amount. */
export function parseAmountMinor(s: string): number | null {
  const clean = s.replace(/[\s ]/g, '').replace(/,-$/, '');
  const m = /^(\d{1,6})(?:[.,](\d{1,2}))?$/.exec(clean);
  if (!m) return null;
  const minor = Number(m[1]) * 100 + (m[2] ? Number(m[2].padEnd(2, '0')) : 0);
  return minor > 0 ? minor : null;
}

export type DiscountKind = 'percent' | 'amount' | 'free_shipping' | 'gift' | 'other';
export interface Discount { kind: DiscountKind; value: number | null; currency: string | null; upTo: boolean }

/**
 * Structured discount from feed text (title / value field). Only what the text really says;
 * CZK amounts are recognised so they can be REJECTED for SK, never converted.
 */
export function parseDiscount(text: string): Discount | null {
  const t = text.replace(/ /g, ' ');
  const upTo = /\b(až|az|do)\s+(?=-?\s*\d)/i.test(t);
  let m = /(?:-|−)?\s*(\d{1,2}(?:[.,]\d)?)\s*%/.exec(t);
  if (m) {
    const pct = Number(m[1]!.replace(',', '.'));
    if (pct > 0 && pct <= 95) return { kind: 'percent', value: Math.round(pct * 100), currency: null, upTo };
  }
  // Free shipping first: "Doprava zadarmo od 70 €" — the amount is a threshold, not a discount.
  if (/doprav\w*\s+(zadarmo|zdarma|zdarm)|po[šs]tovn\w*\s+(zadarmo|zdarma)|doru[čc]eni\w*\s+(zadarmo|zdarma)|free\s+shipping/i.test(t)) {
    return { kind: 'free_shipping', value: null, currency: null, upTo: false };
  }
  // Amounts preceded by od/nad/from/min are order thresholds, not discounts.
  const amountRe = /(?<!(?:od|nad|from|min\.?|minimálne|minimalne)\s{0,3})(?<![\d.,])(\d{1,3}(?:[ .]\d{3})*(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(€|eur\b|euro\b)/i;
  m = amountRe.exec(t) ?? /(?<!(?:od|nad)\s{0,3})(€)\s*(\d+(?:[.,]\d{1,2})?)/.exec(t);
  if (m) {
    const num = m[1] === '€' ? m[2]! : m[1]!;
    const minor = parseAmountMinor(num.replace(/\.(?=\d{3}\b)/g, ''));
    if (minor && minor < 10_000_000) return { kind: 'amount', value: minor, currency: 'EUR', upTo };
  }
  m = /(\d{1,3}(?:[ .]\d{3})*|\d+)\s*(kč|czk|,-\s*kč)/i.exec(t);
  if (m) {
    const minor = parseAmountMinor(m[1]!.replace(/[ .]/g, ''));
    if (minor) return { kind: 'amount', value: minor, currency: 'CZK', upTo };
  }
  if (/dar[čc]ek|d[áa]rek|darcek|gift/i.test(t)) return { kind: 'gift', value: null, currency: null, upTo: false };
  return null;
}

/** Minimum order ("pri nákupe nad 50 €", "od 70 €") in EUR minor units. */
export function parseMinOrderEur(text: string): number | null {
  const m = /(?:nad|od|from|min(?:imálne|imalne|\.)?)\s*(\d+(?:[.,]\d{1,2})?)\s*(€|eur)/i.exec(text.replace(/ /g, ' '));
  return m ? parseAmountMinor(m[1]!) : null;
}
