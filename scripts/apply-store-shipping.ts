/**
 * Literal facts read on the shops' own Slovak pages (scripts/store-facts.ts → tmp/store-facts/, 7. 11. 2026), for the stores that
 * already show in Google at positions 4–20. Two things per fact:
 *  - `stores.free_shipping_from_minor` (the page prints it and the SERP title uses it: "{obchod} zľavový kód | doprava zadarmo od X €")
 *  - one manual offer citing the sentence, with the store's affiliate deeplink when an approved campaign exists (plain link otherwise).
 * The cited sentence goes to market_evidence + audit_log. Nothing that is not on the shop's page.
 *   tsx scripts/apply-store-shipping.ts --target production [--apply]
 */
import { buildDeeplink } from '../src/lib/core/affiliate';
import { normalize } from '../src/lib/core/text';
import { decideOffer } from '../src/lib/admin/save';
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');

type Fact = { noOffer?: boolean; slug: string; key: string; title: string; quote: string; url: string; shipEur?: number; type?: 'deal' | 'code'; code?: string; pct?: number; endsAt?: string };
const FACTS: Fact[] = [
  { slug: 'fann', key: 'ship', shipEur: 50, title: 'Doprava zadarmo pri nákupe nad 50 €', quote: 'Doprava zdarma Pri nákupe nad 50 €', url: 'https://www.fann.sk/' },
  { slug: 'fann', key: 'reg', pct: 10, title: 'Zľava 10 % za registráciu na e-shope', quote: '10% ZĽAVA Za registráciu na eshope', url: 'https://www.fann.sk/' },
  { slug: 'lentiamo', noOffer: true /* the shipping offer exists already */, key: 'ship', shipEur: 60, title: 'Doprava zadarmo nad 60 € s GLS', quote: 'Doprava zadarmo nad 60 € s GLS', url: 'https://www.lentiamo.sk/' },
  { slug: '11teamsports', key: 'ship', shipEur: 99, title: 'Doprava zadarmo pri nákupe nad 99 €', quote: 'Doprava zadarmo nad €99,00', url: 'https://11teamsports.sk/' },
  { slug: 'rastlinkovo', key: 'ship', shipEur: 50, title: 'Doručenie zadarmo pri objednávke od 50 €', quote: 'Objednávky za 50 a viac EUR pre Vás zabalíme a doručíme bezplatne', url: 'https://www.rastlinkovo.sk/' },
  { slug: 'gorila', key: 'ship', shipEur: 39, title: 'Poštovné zadarmo pri nákupe nad 39 €', quote: 'Poštovné ZADARMO nad 39€', url: 'https://www.gorila.sk/' },
  { slug: 'gourmetkava', key: 'ship', shipEur: 78, title: 'Doprava zadarmo pri nákupe nad 78 €', quote: 'Doprava zdarma nad 78 €', url: 'https://www.gourmetkava.sk/sk/' },
  { slug: 'bonprix', key: 'newsletter', pct: 15, title: 'Zľava 15 % a doručenie zadarmo za prihlásenie k newslettru', quote: 'Newsletter Zľava 15% a doručenie zadarmo* *Kód je platný 14 dní od dátumu prijatia', url: 'https://www.bonprix.sk/' },
  { slug: 'bonprix', key: 'klub', pct: 10, title: 'Stála zľava 10 % pre členov klubu bonprix', quote: 'Členovia klubu získajú stálu zľavu 10%', url: 'https://www.bonprix.sk/' },
  { slug: 'rastlinkovo', key: 'baby40', type: 'code', code: 'BABY40', pct: 40, title: 'Výpredaj baby rastlín: -40 % na nezľavnené rastliny s kódom', quote: 'Výpredaj baby rastlín -40% zľava na nezľavnené rastliny s kódom: BABY40', url: 'https://www.rastlinkovo.sk/' },
  // shown on the homepage 7. 11. as a Singles' Day promo; it disappears from our page after Singles' Day (11. 11.) — no end date is claimed
  { slug: 'bonprix', key: '25wow', type: 'code', code: '25WOW', pct: 25, endsAt: '2026-11-11T22:59:00Z', title: 'Pre-Singles\' Day: -25 % + doprava zadarmo na označené produkty', quote: "Pre-Singles' Day -25% + doprava zdarma na označené produkty s kódom 25WOW", url: 'https://www.bonprix.sk/' },
];

const db = openTarget(target);
const now = Math.floor(Date.now() / 1000);
let n = 0;
for (const f of FACTS) {
  const s = await db.first<{ id: number; free_shipping_from_minor: number | null; cid: number | null; tracking_url: string | null; deeplink_template: string | null }>(
    `SELECT s.id, s.free_shipping_from_minor, c.id AS cid, c.tracking_url, c.deeplink_template FROM stores s
     LEFT JOIN campaigns c ON c.id = (SELECT c2.id FROM campaigns c2 WHERE c2.store_id = s.id AND c2.approval_status = 'approved' AND c2.coupon_allowed != 'no' AND (c2.tracking_url IS NOT NULL OR c2.deeplink_template IS NOT NULL) ORDER BY c2.priority DESC LIMIT 1)
     WHERE s.market = 'sk' AND s.slug = ? AND s.status = 'published'`, [f.slug]);
  if (!s) { console.log(`- ${f.slug}: store not published, skipped`); continue; }
  const aff = s.deeplink_template ? buildDeeplink(s.deeplink_template, f.url) : s.tracking_url;
  console.log(`${apply ? '+' : '·'} ${f.slug}: ${f.title}${aff ? '' : ' (plain link)'}${f.shipEur ? ` | store shipping ${f.shipEur} €` : ''}`);
  if (!apply) continue;
  if (f.shipEur && s.free_shipping_from_minor !== f.shipEur * 100) {
    await db.run('UPDATE stores SET free_shipping_from_minor = ?, updated_at = ? WHERE id = ?', [f.shipEur * 100, now, s.id]);
    await db.run("INSERT INTO audit_log (at, actor, action, entity, entity_id, market, diff_json) VALUES (?, 'apply-store-shipping', 'store.update', 'stores', ?, 'sk', ?)", [now, String(s.id), JSON.stringify({ free_shipping_from_minor: [s.free_shipping_from_minor, f.shipEur * 100], source: f.url, quote: f.quote })]);
  }
  if (f.noOffer) continue;
  const dedup = `manual:store-facts:${s.id}:${f.key}`;
  const kind = f.shipEur ? 'free_shipping' : f.pct ? 'percent' : 'other';
  await db.run(
    `INSERT INTO offers (market, store_id, source, campaign_id, dedup_key, type, code, title, description, discount_kind, discount_value, currency, min_order_minor, ends_at, target_url, affiliate_url, link_status, publish_status, market_status, market_evidence, verify_status, verify_note, search_norm, created_at, updated_at)
     VALUES ('sk', ?, 'manual', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'review', 'confirmed', ?, 'unverified', ?, ?, ?, ?)
     ON CONFLICT (dedup_key) DO UPDATE SET title = excluded.title, description = excluded.description, code = excluded.code, ends_at = excluded.ends_at, affiliate_url = excluded.affiliate_url, updated_at = excluded.updated_at`,
    [s.id, aff ? s.cid : null, dedup, f.type ?? 'deal', f.code ?? null, f.title, `Podľa webu obchodu: „${f.quote}“. Podmienky overte priamo u obchodu.`, kind,
     kind === 'percent' ? f.pct! * 100 : null, f.shipEur ? 'EUR' : null, f.shipEur ? f.shipEur * 100 : null, f.endsAt ? Math.floor(Date.parse(f.endsAt) / 1000) : null,
     f.url, aff, aff ? 'affiliate' : 'non_affiliate_intentional', JSON.stringify([`${new URL(f.url).host}: ${f.quote}`]), `Údaj z webu obchodu (7. 11. 2026): ${f.url}`, normalize(`${f.title} ${f.slug}`), now, now],
  );
  const o = (await db.first<{ id: number }>('SELECT id FROM offers WHERE dedup_key = ?', [dedup]))!;
  const r = await decideOffer(db, o.id, 'publish', true, { actor: 'apply-store-shipping', market: 'sk', now });
  if (r.ok) n++; else console.log(`   NOT published: ${r.error}`);
}
if (apply) await db.run("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now]);
console.log(`${apply ? 'PUBLISHED' : 'DRY RUN'} ${apply ? n : FACTS.length}`);
