/**
 * Bolt, DEGIRO, Revolut, Wolt: the editor's own referral links (same as on kuponmat.cz; credentials/.kuponmat-sk-credentials.env KSK_REFERRAL_*).
 * Network 'own' (manual campaign, tracking_url = the referral link, no deeplink), store CTA + one published offer per service. No bonus amounts are
 * claimed (they differ by country and time) — the text sends the reader to the provider's current conditions. CZ coupons are not copied.
 *   tsx scripts/add-referral-stores.ts --target production [--apply]
 */
import { readFileSync } from 'node:fs';
import { isSafeOutboundUrl } from '../src/lib/core/affiliate';
import { normalize } from '../src/lib/core/text';
import { decideOffer } from '../src/lib/admin/save';
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');
const env = readFileSync('/home/kenny/ai/credentials/.kuponmat-sk-credentials.env', 'utf8');
const get = (k: string) => new RegExp(`^${k}=(.+)$`, 'm').exec(env)?.[1]?.trim().replace(/^["']|["']$/g, '');
// slugs pinned to the homepage (featured + top priority → first in the homepage coupon lists and hero)
const PINNED = new Set(['bolt', 'wolt']);
const SHOPS = [
  { slug: 'bolt', link: get('KSK_REFERRAL_BOLT'), code: get('KSK_REFERRAL_BOLT_CODE') ?? null, title: 'Pozvánka a promo kód Bolt pre nových používateľov', desc: 'Podľa stránky pozvánky Boltu: kód zadáte pri registrácii a získate zľavu na prvú jazdu alebo kredit na jazdu; po prvej jazde, na ktorú sa ponuka vzťahuje, dostane bonus aj pozývajúci. Výška bonusu sa líši podľa krajiny, presnú výhodu uvidíte v aplikácii.' },
  { slug: 'degiro', link: get('KSK_REFERRAL_DEGIRO'), code: null, title: 'Registrácia v DEGIRO cez pozvánku', desc: 'Pozvánka do programu odporúčania DEGIRO. Bonusy a podmienky programu určuje DEGIRO a môžu sa líšiť podľa krajiny; pred registráciou si overte dostupnosť služby a aktuálne podmienky.' },
  { slug: 'revolut', link: get('KSK_REFERRAL_REVOLUT'), code: null, title: 'Registrácia v Revolut cez pozvánku', desc: 'Pozvánka do programu odporúčania Revolut. Odmeny a podmienky určuje Revolut a závisia od krajiny a typu účtu; aktuálne podmienky si skontrolujte pri registrácii v aplikácii.' },
  { slug: 'wolt', link: get('KSK_REFERRAL_WOLT'), code: get('KSK_REFERRAL_WOLT_CODE') ?? null, title: 'Pozvánka a promo kód Wolt pre nových používateľov', desc: 'Pri registrácii vo Wolt použite pozvánku alebo promo kód. Výhody pre nového používateľa a podmienky určuje Wolt a líšia sa podľa mesta a času – skontrolujte ich v aplikácii.' },
];
// Extra literal facts read on the provider's own Slovak page (16. 10. 2026); only what the page itself states, no amounts we do not know.
const EXTRA: Array<{ slug: string; key: string; title: string; desc: string }> = [
  { slug: 'wolt', key: 'wolt-plus', title: 'Wolt+: 0 € poplatky za doručenie', desc: 'Podľa webu Wolt (wolt.com/sk): predplatné Wolt+ prináša nulové poplatky za doručenie z vybraných reštaurácií a obchodov. Podmienky a cenu predplatného určuje Wolt.' },
];
const db = openTarget(target);
const now = Math.floor(Date.now() / 1000);
if (apply) {
  await db.run("INSERT OR IGNORE INTO networks (id, name, status) VALUES ('own', 'Vlastné odkazy (referral)', 'active')");
  await db.run("INSERT INTO network_accounts (network_id, label, status) SELECT 'own', 'referral-links', 'active' WHERE NOT EXISTS (SELECT 1 FROM network_accounts WHERE network_id = 'own')");
}
for (const x of SHOPS) {
  if (!x.link || !isSafeOutboundUrl(x.link)) throw new Error(`missing/unsafe link for ${x.slug}`);
  console.log(`${apply ? '+' : '·'} ${x.slug} → ${x.link.replace(/(id=|code=)[^&]+/, '$1…').slice(0, 70)}`);
  if (!apply) continue;
  const store = (await db.first<{ id: number }>("SELECT id FROM stores WHERE market = 'sk' AND slug = ?", [x.slug]))!;
  const acc = (await db.first<{ id: number }>("SELECT id FROM network_accounts WHERE network_id = 'own'"))!.id;
  // retire the Dognet-base campaign created earlier for these shops
  await db.run("UPDATE campaigns SET approval_status = 'rejected', updated_at = ? WHERE network_id = 'dognet' AND market = 'sk' AND external_id = ?", [now, `manual-${x.slug}`]);
  await db.run(
    "INSERT INTO campaigns (network_id, account_id, market, external_id, name, web_url, country, approval_status, coupon_allowed, store_id, tracking_url, deeplink_template, priority, fetched_at, updated_at) VALUES ('own', ?, 'sk', ?, ?, ?, 'SK', 'approved', 'yes', ?, ?, NULL, 10, ?, ?) ON CONFLICT (network_id, account_id, market, external_id) DO UPDATE SET store_id = excluded.store_id, tracking_url = excluded.tracking_url, approval_status = 'approved', updated_at = excluded.updated_at",
    [acc, `referral-${x.slug}`, x.slug, x.link, store.id, x.link, now, now],
  );
  const camp = (await db.first<{ id: number }>("SELECT id FROM campaigns WHERE network_id = 'own' AND external_id = ?", [`referral-${x.slug}`]))!.id;
  await db.run('UPDATE stores SET preferred_campaign_id = ?, updated_at = ? WHERE id = ?', [camp, now, store.id]);
  const dedup = `manual:referral:${x.slug}`;
  await db.run(
    `INSERT INTO offers (market, store_id, source, network_id, account_id, campaign_id, dedup_key, type, title, description, code, target_url, affiliate_url, link_status, publish_status, market_status, market_evidence, verify_status, verify_note, search_norm, created_at, updated_at)
     VALUES ('sk', ?, 'manual', 'own', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'affiliate', 'review', 'confirmed', ?, 'unverified', 'Vlastný referral odkaz redaktora; výhody určuje poskytovateľ', ?, ?, ?)
     ON CONFLICT (dedup_key) DO UPDATE SET type = excluded.type, affiliate_url = excluded.affiliate_url, target_url = excluded.target_url, code = excluded.code, title = excluded.title, description = excluded.description, updated_at = excluded.updated_at`,
    [store.id, acc, camp, dedup, x.code ? 'code' : 'deal', x.title, x.desc, x.code, x.link, x.link, JSON.stringify(['vlastný referral odkaz (rovnaký ako kuponmat.cz)']), normalize(`${x.title} ${x.slug}`), now, now],
  );
  const o = await db.first<{ id: number }>('SELECT id FROM offers WHERE dedup_key = ?', [dedup]);
  if (o && PINNED.has(x.slug)) await db.run('UPDATE offers SET featured = 1, priority = 100 WHERE id = ?', [o.id]);
  if (o) console.log('  ', (await decideOffer(db, o.id, 'publish', true, { actor: 'add-referral-stores', market: 'sk', now })).ok ? 'offer published' : 'offer NOT published');
}
if (apply) {
  for (const e of EXTRA) {
    const st = await db.first<{ id: number }>("SELECT id FROM stores WHERE market = 'sk' AND slug = ?", [e.slug]);
    const sh = SHOPS.find((x) => x.slug === e.slug);
    if (!st || !sh?.link) continue;
    const camp = (await db.first<{ id: number }>("SELECT id FROM campaigns WHERE network_id = 'own' AND external_id = ?", [`referral-${e.slug}`]))?.id ?? null;
    const dedup = `manual:referral:${e.key}`;
    await db.run(
      `INSERT INTO offers (market, store_id, source, network_id, campaign_id, dedup_key, type, title, description, target_url, affiliate_url, link_status, publish_status, market_status, market_evidence, verify_status, verify_note, search_norm, created_at, updated_at)
       VALUES ('sk', ?, 'manual', 'own', ?, ?, 'deal', ?, ?, ?, ?, 'affiliate', 'review', 'confirmed', ?, 'unverified', 'Údaj z webu poskytovateľa (wolt.com/sk)', ?, ?, ?)
       ON CONFLICT (dedup_key) DO UPDATE SET title = excluded.title, description = excluded.description, affiliate_url = excluded.affiliate_url, updated_at = excluded.updated_at`,
      [st.id, camp, dedup, e.title, e.desc, sh.link, sh.link, JSON.stringify(['wolt.com/sk – Wolt+']), normalize(`${e.title} ${e.slug}`), now, now],
    );
    const o = await db.first<{ id: number }>('SELECT id FROM offers WHERE dedup_key = ?', [dedup]);
    if (o) console.log('  ', e.key, (await decideOffer(db, o.id, 'publish', true, { actor: 'add-referral-stores', market: 'sk', now })).ok ? 'published' : 'NOT published');
  }
}
if (apply) await db.run("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now]);
console.log(apply ? 'APPLIED' : 'DRY RUN');
