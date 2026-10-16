/**
 * Booking.com: our SK CJ link (PID CJ_WEBSITE_ID_SK, link 13386171 of "Booking.com Central and Eastern Europe", deep linking allowed)
 * as an approved campaign + Genius offers. Facts are quoted from booking.com/genius.sk.html (16. 10. 2026); no codes, no amounts we do not see there.
 *   tsx scripts/add-booking.ts --target production [--apply]
 */
import { readFileSync } from 'node:fs';
import { normalize } from '../src/lib/core/text';
import { decideOffer } from '../src/lib/admin/save';
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');
const env = readFileSync('/home/kenny/ai/credentials/.kuponmat-sk-credentials.env', 'utf8');
const pid = /^CJ_WEBSITE_ID_SK=(.+)$/m.exec(env)?.[1]?.trim().replace(/^["']|["']$/g, '');
if (!pid) throw new Error('CJ_WEBSITE_ID_SK missing');
const TRACK = `https://www.anrdoezrs.net/click-${pid}-13386171`;
const HOME = 'https://www.booking.com/';
const aff = (u: string) => `${TRACK}?url=${encodeURIComponent(u)}`;
const OFFERS = [
  { key: 'genius-1', title: 'Genius úroveň 1: zľavy 10 % po vytvorení účtu', desc: 'Podľa stránky programu Genius na Booking.com: po vytvorení bezplatného účtu získate úroveň Genius 1 – zľavy 10 % na vybrané pobyty a prenájmy vybraných áut. Zľavy sa uplatňujú automaticky, kód nie je potrebný, a vzťahujú sa na ceny bez daní a poplatkov.', url: 'https://www.booking.com/genius.sk.html' },
  { key: 'genius-2', title: 'Genius úroveň 2: raňajky zdarma a upgrade izby', desc: 'Podľa Booking.com sa úroveň Genius 2 odomkne po 5 dokončených rezerváciách v priebehu 2 rokov. Prináša výhody ako raňajky zdarma a bezplatný upgrade na lepšiu izbu pri vybraných pobytoch. Dostupnosť závisí od konkrétneho ubytovania.', url: 'https://www.booking.com/genius.sk.html' },
  { key: 'genius-3', title: 'Genius úroveň 3: viac zliav po 15 rezerváciách', desc: 'Podľa Booking.com sa úroveň Genius 3 odomkne po 15 dokončených rezerváciách v priebehu 2 rokov a prináša vyššie zľavy a ďalšie výhody pri vybraných ubytovaniach. Dosiahnutú úroveň vám Booking.com ponecháva.', url: 'https://www.booking.com/genius.sk.html' },
];
const db = openTarget(target);
const now = Math.floor(Date.now() / 1000);
const store = (await db.first<{ id: number }>("SELECT id FROM stores WHERE market = 'sk' AND slug = 'booking'"))!;
console.log(`${apply ? '+' : '·'} booking store ${store.id} → ${TRACK}?url=…`);
if (!apply) process.exit(0);
const acc = 2;
await db.run(
  "INSERT INTO campaigns (network_id, account_id, market, external_id, name, web_url, country, approval_status, coupon_allowed, store_id, tracking_url, deeplink_template, priority, fetched_at, updated_at) VALUES ('cj', ?, 'sk', 'manual-booking', 'Booking.com', ?, 'SK', 'approved', 'yes', ?, ?, ?, 10, ?, ?) ON CONFLICT (network_id, account_id, market, external_id) DO UPDATE SET store_id = excluded.store_id, tracking_url = excluded.tracking_url, deeplink_template = excluded.deeplink_template, approval_status = 'approved', updated_at = excluded.updated_at",
  [acc, HOME, store.id, aff(HOME), `${TRACK}?url={url}`, now, now],
);
const camp = (await db.first<{ id: number }>("SELECT id FROM campaigns WHERE network_id = 'cj' AND external_id = 'manual-booking' AND market = 'sk'"))!.id;
await db.run('UPDATE stores SET preferred_campaign_id = ?, updated_at = ? WHERE id = ?', [camp, now, store.id]);
for (const o of OFFERS) {
  const dedup = `manual:booking:${o.key}`;
  await db.run(
    `INSERT INTO offers (market, store_id, source, network_id, account_id, campaign_id, dedup_key, type, title, description, target_url, affiliate_url, link_status, publish_status, market_status, market_evidence, verify_status, verify_note, search_norm, created_at, updated_at)
     VALUES ('sk', ?, 'manual', 'cj', ?, ?, ?, 'deal', ?, ?, ?, ?, 'affiliate', 'review', 'confirmed', ?, 'unverified', 'Údaj zo stránky Genius na booking.com (sk)', ?, ?, ?)
     ON CONFLICT (dedup_key) DO UPDATE SET title = excluded.title, description = excluded.description, affiliate_url = excluded.affiliate_url, target_url = excluded.target_url, updated_at = excluded.updated_at`,
    [store.id, acc, camp, dedup, o.title, o.desc, o.url, aff(o.url), JSON.stringify(['booking.com/genius.sk.html']), normalize(`${o.title} booking`), now, now],
  );
  const id = (await db.first<{ id: number }>('SELECT id FROM offers WHERE dedup_key = ?', [dedup]))!.id;
  console.log('  ', o.key, (await decideOffer(db, id, 'publish', true, { actor: 'add-booking', market: 'sk', now })).ok ? 'published' : 'NOT published');
}
await db.run("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now]);
console.log('APPLIED');
