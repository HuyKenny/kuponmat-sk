/**
 * Picking "money" stores (approved affiliate campaign + a live offer) for cross-links from pages that do not earn:
 * flyer pages and stores without a campaign or without an offer. Pure helpers — the SQL lives in repo.moneyStores().
 */
import type { OfferType } from './offer-view';

export interface MoneyOffer { store_id: number; title: string; type: OfferType; discount_kind: string | null; discount_value: number | null; currency: string | null }

/** How much an offer says in one line: a code with a value > a value > a code > free shipping > anything else. */
export function offerScore(o: MoneyOffer): number {
  const value = (o.discount_kind === 'percent' && !!o.discount_value) || (o.discount_kind === 'amount' && !!o.discount_value && o.currency === 'EUR');
  return (o.type === 'code' ? 2 : 0) + (value ? 3 : 0) + (o.discount_kind === 'free_shipping' ? 1 : 0);
}

/** best offer per store (highest score, then higher value) */
export function bestOffers(offers: MoneyOffer[]): Map<number, MoneyOffer> {
  const best = new Map<number, MoneyOffer>();
  for (const o of offers) {
    const cur = best.get(o.store_id);
    if (!cur || offerScore(o) > offerScore(cur) || (offerScore(o) === offerScore(cur) && (o.discount_value ?? 0) > (cur.discount_value ?? 0))) best.set(o.store_id, o);
  }
  return best;
}

/** small stable string hash (FNV-1a) — rotates the flyer-page selection per chain without randomness between builds */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

/**
 * Order candidates: stores whose best offer carries a value first; then either by score/active count ('best', store pages)
 * or by a seeded hash ('rotate', flyer pages: each chain links a different set, so the links spread over many money pages).
 */
export function rankMoney<T extends { id: number; slug: string; active: number }>(stores: T[], best: Map<number, MoneyOffer>, mode: 'best' | 'rotate', seed = ''): T[] {
  const sc = (x: T) => (best.has(x.id) ? offerScore(best.get(x.id)!) : -1);
  // both are stored ×100 (1000 = 10 %, 2000 = 20,00 €): 20 € ranks with 20 %
  const val = (x: T) => (best.get(x.id)?.discount_value ?? 0) / 100;
  return stores
    .filter((x) => best.has(x.id))
    .sort((a, b) => Number(sc(b) >= 3) - Number(sc(a) >= 3) || (mode === 'best' ? sc(b) - sc(a) || val(b) - val(a) || b.active - a.active || a.slug.localeCompare(b.slug) : hash(seed + a.slug) - hash(seed + b.slug)));
}

/** categories a supermarket-flyer reader also shops online (drugstore, pharmacy, household, pets, kids, food & drinks) */
export const FLYER_MONEY_CATEGORIES = ['potraviny-a-napoje', 'lekaren-a-zdravie', 'kozmetika-zdravie-vyziva', 'dom-a-zahrada', 'vina-kava-a-delikatesy', 'detsky-tovar-a-hracky', 'chovatelske-potreby', 'krmivo-pre-zvierata', 'zdrava-vyziva-a-superpotraviny'];
