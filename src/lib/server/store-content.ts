/** Generated (truthful) store texts: intro, FAQ, overview table — only from published data. */
import { t } from '../../i18n/sk';
import { plural } from '../core/text';
import { formatEur, formatPercent } from '../core/money';
import { dm, dmy } from '../core/dates';
import { cleanTitle } from '../core/offer-view';
import type { OfferView, StoreView } from './repo';

export function storeIntro(store: StoreView, offers: OfferView[]): string {
  const n = offers.length;
  const codes = offers.filter((o) => o.has_code).length;
  const pct = Math.max(0, ...offers.filter((o) => o.discount_kind === 'percent' && o.discount_value).map((o) => o.discount_value!));
  const casino = store.kind === 'casino';
  let s: string;
  if (n === 0) s = `Zľavové kódy, zľavové kupóny a akcie pre ${store.name} sledujeme priebežne. Keď obchod vydá nový kupón alebo promo kód, nájdete ho tu.`;
  else if (casino) s = `Pre ${store.name} evidujeme ${n} ${plural(n, 'aktuálny bonus', 'aktuálne bonusy', 'aktuálnych bonusov')}.`;
  else if (codes === 0) s = `Pre ${store.name} evidujeme ${n} ${plural(n, 'aktuálnu akciu', 'aktuálne akcie', 'aktuálnych akcií')}. Zľavový kód (promo kód) teraz neevidujeme — keď ho obchod vydá, pridáme ho sem.`;
  else s = `Pre ${store.name} evidujeme ${n} ${plural(n, 'aktuálny kupón alebo akciu', 'aktuálne kupóny a akcie', 'aktuálnych kupónov a akcií')}, z toho ${codes} ${plural(codes, 'zľavový kód', 'zľavové kódy', 'zľavových kódov')}. Zľavový kupón zobrazíte a skopírujete tlačidlom „Získať kód“.`;
  if (pct > 0 && !casino) s += ` Najvyššia uvedená zľava je ${formatPercent(pct)}.`;
  s += ' Podmienky a platnosť preberáme od obchodu a affiliate siete — pred nákupom si ich overte v košíku.';
  return s;
}

/**
 * FAQ = (editor/batch FAQ or the 3 generic questions) + questions people really type for a store ("dokedy je black friday v X", "X doprava zadarmo",
 * "X najvyššia zľava"), answered ONLY from the live offers. A question without data behind it is not asked.
 */
export function storeFaq(store: StoreView, offers: OfferView[], now: number = Math.floor(Date.now() / 1000)): Array<{ q: string; a: string }> {
  let base: Array<{ q: string; a: string }> | null = null;
  if (store.faq_json) {
    try {
      const v = JSON.parse(store.faq_json) as Array<{ q?: string; a?: string }>;
      const items = v.filter((x) => x.q && x.a).map((x) => ({ q: String(x.q), a: String(x.a) }));
      if (items.length) base = items;
    } catch {
      /* fall back to generated */
    }
  }
  if (store.kind === 'casino') return base ?? [];
  const out = base ?? t.storeFaq(store.name, offers.length, offers.some((o) => o.has_code));
  const has = (rx: RegExp) => out.some((x) => rx.test(x.q));
  const name = store.name;
  const extra: Array<{ q: string; a: string }> = [];
  const d0 = new Date(now * 1000);
  const bfSeason = d0.getUTCMonth() === 10 || (d0.getUTCMonth() === 11 && d0.getUTCDate() <= 1);
  const bf = !bfSeason ? undefined : offers.find((o) => /black\s*(friday|weeks?|week|days)|cyber\s*monday/i.test(o.title));
  if (bf && !has(/black/i)) {
    extra.push({ q: `Má ${name} zľavy na Black Friday?`, a: `Áno, v ponuke máme: ${cleanTitle(bf.title)}${bf.ends_at ? ` (do ${dm(bf.ends_at)})` : ''}. Podmienky a výnimky určuje obchod, pred nákupom ich skontrolujte v košíku.` });
  }
  const xm = bf ? undefined : offers.find((o) => /vianoc|vianočn|darček|darčeky|mikuláš|advent/i.test(o.title));
  if (xm && !has(/vianoc|vianočn/i)) extra.push({ q: `Má ${name} vianočné zľavy?`, a: `V ponuke máme: ${cleanTitle(xm.title)}${xm.ends_at ? ` (do ${dm(xm.ends_at)})` : ''}. Podmienky a termíny doručenia pred Vianocami určuje obchod, skontrolujte ich v košíku.` });
  const ship = offers.filter((o) => o.discount_kind === 'free_shipping' && o.min_order_minor && o.currency === 'EUR').map((o) => o.min_order_minor!).concat(store.free_shipping_from_minor ? [store.free_shipping_from_minor] : []).sort((a, b) => a - b)[0];
  if (ship && !has(/doprav/i)) extra.push({ q: `Má ${name} dopravu zadarmo?`, a: `Áno, ${name} ponúka dopravu zadarmo pri nákupe od ${formatEur(ship)}. Aktuálne podmienky dopravy uvádza obchod.` });
  const pct = Math.max(0, ...offers.filter((o) => o.discount_kind === 'percent' && o.discount_value).map((o) => o.discount_value!));
  if (pct >= 500 && !has(/najvy|naj[vč]a|aká je/i)) {
    const top = offers.find((o) => o.discount_kind === 'percent' && o.discount_value === pct)!;
    extra.push({ q: `Aká je najvyššia zľava ${name}?`, a: `Z aktuálnych ponúk je najvyššia zľava až ${formatPercent(pct)}: ${cleanTitle(top.title)}. Skutočnú výšku zľavy a výnimky určuje obchod.` });
  }
  const ends = offers.filter((o) => o.ends_at && o.ends_at > now).sort((a, b) => a.ends_at! - b.ends_at!);
  if (ends.length && !has(/dokedy|dokiaľ|platnos|platí/i)) {
    const first = ends[0]!;
    extra.push({ q: `Dokedy platia zľavy ${name}?`, a: `Najskôr končí ponuka „${cleanTitle(first.title)}“ ${dm(first.ends_at!)}${ends.length > 1 ? `, najneskôr ${dm(ends[ends.length - 1]!.ends_at!)}` : ''}. Pri ponukách bez dátumu platnosť určuje obchod.` });
  }
  const first = offers.find((o) => /newslett|registr|prv(ý|ú|ého|ej)\s+(nákup|objednáv)|nov(ých|ého|ý)\s+zákazn/i.test(`${o.title} ${o.description ?? ''}`));
  if (first && !has(/prvý nákup|prvú objednáv|newslett|registr/i)) {
    extra.push({ q: `Má ${name} zľavový kód na prvý nákup alebo za registráciu?`, a: `V ponuke máme: ${cleanTitle(first.title)}${first.ends_at ? ` (do ${dm(first.ends_at)})` : ''}. Pre koho zľava platí (noví zákazníci, odber noviniek), určuje obchod.` });
  }
  const newest = offers.reduce<OfferView | null>((a, o) => (!a || o.created_at > a.created_at ? o : a), null);
  if (newest?.created_at && !has(/posledn|pribud/i)) {
    extra.push({ q: `Kedy pribudol posledný kupón ${name}?`, a: `Posledná ponuka pre ${name} pribudla ${dmy(newest.created_at)}: ${cleanTitle(newest.title)}. Nové kupóny z affiliate sietí načítavame každý deň.` });
  }
  return [...out, ...extra];
}
