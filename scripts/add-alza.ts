/**
 * Alza (eHUB campaign rejected → plain link, no coupons we can verify): one literal fact read on alza.sk on 17. 10. 2026
 * (AlzaPlus+ membership price shown on the homepage). Manual deal, plain link (non_affiliate_intentional), unverified.
 *   tsx scripts/add-alza.ts --target production [--apply]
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
const st = (await db.first<{ id: number; homepage_url: string }>("SELECT id, homepage_url FROM stores WHERE market = 'sk' AND slug = 'alza'"))!;
const title = 'AlzaPlus+: doručenie zadarmo a zľavy za 11,90 € ročne';
const desc = 'Podľa domovskej stránky Alza.sk: ročné členstvo AlzaPlus+ za 11,90 € prináša doručenie zadarmo a zľavy počas celého roka. Podmienky členstva určuje Alza.';
console.log(`${apply ? '+' : '·'} alza: ${title}`);
if (apply) {
  await db.run(
    `INSERT INTO offers (market, store_id, source, dedup_key, type, title, description, target_url, link_status, publish_status, market_status, market_evidence, verify_status, verify_note, search_norm, created_at, updated_at)
     VALUES ('sk', ?, 'manual', 'manual:alza:alzaplus', 'deal', ?, ?, ?, 'non_affiliate_intentional', 'review', 'confirmed', ?, 'unverified', 'Údaj z webu alza.sk (prehliadač), 17. 10. 2026', ?, ?, ?)
     ON CONFLICT (dedup_key) DO UPDATE SET title = excluded.title, description = excluded.description, updated_at = excluded.updated_at`,
    [st.id, title, desc, st.homepage_url, JSON.stringify(['alza.sk – AlzaPlus+']), normalize(`${title} alza`), now, now],
  );
  const o = (await db.first<{ id: number }>("SELECT id FROM offers WHERE dedup_key = 'manual:alza:alzaplus'"))!;
  console.log((await decideOffer(db, o.id, 'publish', true, { actor: 'add-alza', market: 'sk', now })).ok ? 'published' : 'NOT published');
  await db.run("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now]);
}
