/** Generated (truthful) store texts: intro, FAQ, overview table — only from published data. */
import { t } from '../../i18n/sk';
import { plural } from '../core/text';
import { formatPercent } from '../core/money';
import type { OfferView, StoreView } from './repo';

export function storeIntro(store: StoreView, offers: OfferView[]): string {
  const n = offers.length;
  const codes = offers.filter((o) => o.has_code).length;
  const pct = Math.max(0, ...offers.filter((o) => o.discount_kind === 'percent' && o.discount_value).map((o) => o.discount_value!));
  const casino = store.kind === 'casino';
  let s: string;
  if (n === 0) s = `Zľavové kódy a akcie pre ${store.name} sledujeme priebežne. Keď obchod vydá nový kupón, nájdete ho tu.`;
  else if (casino) s = `Pre ${store.name} evidujeme ${n} ${plural(n, 'aktuálny bonus', 'aktuálne bonusy', 'aktuálnych bonusov')}.`;
  else if (codes === 0) s = `Pre ${store.name} evidujeme ${n} ${plural(n, 'aktuálnu akciu', 'aktuálne akcie', 'aktuálnych akcií')}.`;
  else s = `Pre ${store.name} evidujeme ${n} ${plural(n, 'aktuálny kupón alebo akciu', 'aktuálne kupóny a akcie', 'aktuálnych kupónov a akcií')}, z toho ${codes} ${plural(codes, 'zľavový kód', 'zľavové kódy', 'zľavových kódov')}.`;
  if (pct > 0 && !casino) s += ` Najvyššia uvedená zľava je ${formatPercent(pct)}.`;
  s += ' Podmienky a platnosť preberáme od obchodu a affiliate siete — pred nákupom si ich overte v košíku.';
  return s;
}

export function storeFaq(store: StoreView, offers: OfferView[]): Array<{ q: string; a: string }> {
  if (store.faq_json) {
    try {
      const v = JSON.parse(store.faq_json) as Array<{ q?: string; a?: string }>;
      const items = v.filter((x) => x.q && x.a).map((x) => ({ q: String(x.q), a: String(x.a) }));
      if (items.length) return items;
    } catch {
      /* fall back to generated */
    }
  }
  if (store.kind === 'casino') return [];
  return t.storeFaq(store.name, offers.length, offers.some((o) => o.has_code));
}
