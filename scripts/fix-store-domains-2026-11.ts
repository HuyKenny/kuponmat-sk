/**
 * Fixes from scripts/check-store-domains.ts (7. 11. 2026):
 *  - housebrand.sk is a parked domain (domains.atom.com) → House Brand homepage = the brand's live SK store on housebrand.com
 *  - homepages that only redirect elsewhere on the same brand → the final URL (mobelix, svet-svietidiel, el-nino), volumizer had no scheme
 * Hairburst (hairburst.sk now serves slot spam) was unpublished separately.
 *   tsx scripts/fix-store-domains-2026-11.ts --target production [--apply]
 */
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');
const FIX: Array<[string, string]> = [
  ['house-brand', 'https://www.housebrand.com/sk/sk/'],
  ['mobelix', 'https://www.moebelix.sk/'],
  ['svet-svietidiel', 'https://www.svet-svietidiel.sk/'],
  ['el-nino', 'https://www.parfemy-elnino.sk/'],
  ['volumizer', 'https://www.volumizer.sk/'],
];
const db = openTarget(target);
const now = Math.floor(Date.now() / 1000);
for (const [slug, url] of FIX) {
  const s = await db.first<{ id: number; homepage_url: string }>("SELECT id, homepage_url FROM stores WHERE market = 'sk' AND slug = ?", [slug]);
  if (!s) continue;
  console.log(`${apply ? '+' : '·'} ${slug}: ${s.homepage_url} → ${url}`);
  if (!apply) continue;
  await db.run('UPDATE stores SET homepage_url = ?, updated_at = ? WHERE id = ?', [url, now, s.id]);
  // plain-link offers pointing at the old homepage follow it
  await db.run("UPDATE offers SET target_url = ?, updated_at = ? WHERE store_id = ? AND target_url = ? AND affiliate_url IS NULL", [url, now, s.id, s.homepage_url]);
  await db.run("INSERT INTO audit_log (at, actor, action, entity, entity_id, market, diff_json) VALUES (?, 'fix-store-domains', 'store.update', 'stores', ?, 'sk', ?)", [now, String(s.id), JSON.stringify({ homepage_url: [s.homepage_url, url] })]);
}
if (apply) await db.run("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now]);
