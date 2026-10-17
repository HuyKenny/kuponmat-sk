/**
 * Alza (eHUB campaign rejected → plain link, no coupons we can verify): one literal fact read on alza.sk on 17. 10. 2026
 * (AlzaPlus+ membership price shown on the homepage). Manual deal, plain link (non_affiliate_intentional), unverified.
 *   tsx scripts/add-drmax.ts --target production [--apply]
 */
import { normalize } from '../src/lib/core/text';
import { decideOffer } from '../src/lib/admin/save';
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');
const db = openTarget(target);
const now = Math.floor(Date.now() / 1000);
const st = (await db.first<{ id: number; homepage_url: string }>("SELECT id, homepage_url FROM stores WHERE market = 'sk' AND slug = 'dr-max'"))!;
const title = 'Doprava zadarmo v aplikácii Dr. Max – kód APP';
const desc = 'Podľa domovskej stránky Dr. Max: „Doprava zadarmo v appke – kód APP“. Podmienky (minimálna hodnota objednávky, platnosť) určuje obchod.';
console.log(`${apply ? '+' : '·'} dr-max: ${title}`);
if (apply) {
  await db.run(
    `INSERT INTO offers (market, store_id, source, dedup_key, type, code, title, description, target_url, link_status, publish_status, market_status, market_evidence, verify_status, verify_note, search_norm, created_at, updated_at)
     VALUES ('sk', ?, 'manual', 'manual:drmax:app', 'code', 'APP', ?, ?, ?, 'non_affiliate_intentional', 'review', 'confirmed', ?, 'unverified', 'Údaj z webu drmax.sk (prehliadač), 17. 10. 2026', ?, ?, ?)
     ON CONFLICT (dedup_key) DO UPDATE SET title = excluded.title, description = excluded.description, updated_at = excluded.updated_at`,
    [st.id, title, desc, st.homepage_url, JSON.stringify(['drmax.sk – doprava zadarmo v appke, kód APP']), normalize(`${title} dr max`), now, now],
  );
  const o = (await db.first<{ id: number }>("SELECT id FROM offers WHERE dedup_key = 'manual:drmax:app'"))!;
  console.log((await decideOffer(db, o.id, 'publish', true, { actor: 'add-drmax', market: 'sk', now })).ok ? 'published' : 'NOT published');
  await db.run("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now]);
}
