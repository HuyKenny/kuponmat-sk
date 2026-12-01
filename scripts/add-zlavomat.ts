/**
 * Zľavomat.sk (Slevomat group deal marketplace): joined affiliate programme with a fixed UTM link format (no deeplinks, no AffilBox code;
 * clicks are matched through the UTM parameters). Link lives in credentials/.kuponmat-sk-credentials.env (KSK_ZLAVOMAT_LINK), never in the repo.
 * Network 'own' (manual campaign, tracking_url = that link) + one published offer. Only facts from the programme terms are stated
 * (voucher categories); no discount amounts. Run add-stores.ts first (creates the store).
 *   tsx scripts/add-zlavomat.ts --target production [--apply]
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
const link = /^KSK_ZLAVOMAT_LINK=(.+)$/m.exec(env)?.[1]?.trim();
if (!link || !isSafeOutboundUrl(link) || !link.includes('utm_source=affiliate')) throw new Error('missing/unsafe KSK_ZLAVOMAT_LINK');
const SLUG = 'zlavomat';
const title = 'Zľavové poukazy na Zľavomat.sk: cestovanie, wellness, reštaurácie a zážitky';
const desc = 'Zľavomat.sk je slovenský portál s ponukami poukazov na cestovanie, relax a wellness, reštaurácie, zážitky a zábavu aj tovar. Aktuálne ponuky a ceny nájdeš priamo na Zľavomate; podmienky každej ponuky určuje jej poskytovateľ.';
const db = openTarget(target);
const now = Math.floor(Date.now() / 1000);
const store = await db.first<{ id: number }>("SELECT id FROM stores WHERE market = 'sk' AND slug = ?", [SLUG]);
if (!store) throw new Error('store zlavomat missing — run add-stores.ts first');
console.log(`${apply ? '+' : '·'} ${SLUG} → ${link.slice(0, 60)}…`);
if (apply) {
  await db.run("INSERT OR IGNORE INTO networks (id, name, status) VALUES ('own', 'Vlastné odkazy (referral)', 'active')");
  await db.run("INSERT INTO network_accounts (network_id, label, status) SELECT 'own', 'referral-links', 'active' WHERE NOT EXISTS (SELECT 1 FROM network_accounts WHERE network_id = 'own')");
  const acc = (await db.first<{ id: number }>("SELECT id FROM network_accounts WHERE network_id = 'own'"))!.id;
  await db.run(
    "INSERT INTO campaigns (network_id, account_id, market, external_id, name, web_url, country, approval_status, coupon_allowed, store_id, tracking_url, deeplink_template, priority, fetched_at, updated_at) VALUES ('own', ?, 'sk', ?, 'Zľavomat', 'https://www.zlavomat.sk/', 'SK', 'approved', 'yes', ?, ?, NULL, 50, ?, ?) ON CONFLICT (network_id, account_id, market, external_id) DO UPDATE SET tracking_url = excluded.tracking_url, approval_status = 'approved', store_id = excluded.store_id, updated_at = excluded.updated_at",
    [acc, `affiliate-${SLUG}`, store.id, link, now, now],
  );
  const camp = (await db.first<{ id: number }>("SELECT id FROM campaigns WHERE network_id = 'own' AND external_id = ?", [`affiliate-${SLUG}`]))!.id;
  await db.run('UPDATE stores SET preferred_campaign_id = ?, priority = 50, updated_at = ? WHERE id = ?', [camp, now, store.id]);
  const dedup = `manual:affiliate:${SLUG}`;
  await db.run(
    `INSERT INTO offers (market, store_id, source, network_id, account_id, campaign_id, dedup_key, type, title, description, target_url, affiliate_url, link_status, publish_status, market_status, market_evidence, verify_status, verify_note, search_norm, created_at, updated_at)
     VALUES ('sk', ?, 'manual', 'own', ?, ?, ?, 'deal', ?, ?, 'https://www.zlavomat.sk/', ?, 'affiliate', 'review', 'confirmed', ?, 'unverified', 'Podmienky programu Zľavomat/Slevomat; konkrétne zľavy určuje portál', ?, ?, ?)
     ON CONFLICT (dedup_key) DO UPDATE SET title = excluded.title, description = excluded.description, affiliate_url = excluded.affiliate_url, updated_at = excluded.updated_at`,
    [store.id, acc, camp, dedup, title, desc, link, JSON.stringify(['slovenský portál zlavomat.sk', 'pridružený program, SK UTM odkaz']), normalize(`${title} ${SLUG}`), now, now],
  );
  const o = await db.first<{ id: number }>('SELECT id FROM offers WHERE dedup_key = ?', [dedup]);
  if (o) console.log('  ', (await decideOffer(db, o.id, 'publish', true, { actor: 'add-zlavomat', market: 'sk', now })).ok ? 'offer published' : 'offer NOT published');
  await db.run("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now]);
}

// Extra landing pages given by the editor (the shop blocks bots, so texts stay neutral: no discounts, no dates).
// Same UTM tracking parameters as the home link, only path and utm_content differ.
const PAGES = [
  { key: 'advent', path: '/adventny-kalendar', content: 'adventny-kalendar', title: 'Adventný kalendár na Zľavomate', desc: 'Zľavomat.sk má samostatnú stránku s adventným kalendárom. Aktuálne ponuky, ceny a podmienky nájdeš priamo na nej; kuponmat.sk ich neuvádza, aby nezobrazoval neaktuálne údaje.' },
];
for (const p of PAGES) {
  const u = new URL(link);
  u.pathname = p.path;
  u.searchParams.set('utm_content', p.content);
  const url = u.toString();
  if (!isSafeOutboundUrl(url)) throw new Error(`unsafe url for ${p.key}`);
  console.log(`${apply ? '+' : '·'} offer ${p.key} → ${u.origin}${u.pathname}`);
  if (!apply) continue;
  const acc = (await db.first<{ id: number }>("SELECT id FROM network_accounts WHERE network_id = 'own'"))!.id;
  const camp = (await db.first<{ id: number }>("SELECT id FROM campaigns WHERE network_id = 'own' AND external_id = ?", [`affiliate-${SLUG}`]))!.id;
  const dedup = `manual:affiliate:${SLUG}-${p.key}`;
  await db.run(
    `INSERT INTO offers (market, store_id, source, network_id, account_id, campaign_id, dedup_key, type, title, description, target_url, affiliate_url, link_status, publish_status, market_status, market_evidence, verify_status, verify_note, search_norm, created_at, updated_at)
     VALUES ('sk', ?, 'manual', 'own', ?, ?, ?, 'deal', ?, ?, ?, ?, 'affiliate', 'review', 'confirmed', ?, 'unverified', 'Stránku zadal redaktor; obsah za botovým štítom nečítaný', ?, ?, ?)
     ON CONFLICT (dedup_key) DO UPDATE SET title = excluded.title, description = excluded.description, affiliate_url = excluded.affiliate_url, target_url = excluded.target_url, updated_at = excluded.updated_at`,
    [store.id, acc, camp, dedup, p.title, p.desc, `https://www.zlavomat.sk${p.path}`, url, JSON.stringify(['stránka zlavomat.sk zadaná redaktorom']), normalize(`${p.title} ${SLUG}`), now, now],
  );
  const o = await db.first<{ id: number }>('SELECT id FROM offers WHERE dedup_key = ?', [dedup]);
  if (o) console.log('  ', (await decideOffer(db, o.id, 'publish', true, { actor: 'add-zlavomat', market: 'sk', now })).ok ? 'offer published' : 'offer NOT published');
}
