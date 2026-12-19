/**
 * Adds hand-picked categories to stores that have none (scripts/data/store-categories-joined-2026-12.json: slug → [category slugs]).
 * A store without a category is on no category page and in no "Podobné obchody" block — 349 joined stores were like that (19. 12. 2026).
 * Never removes or changes an existing assignment: a store that already has any category is skipped.
 *   tsx scripts/apply-store-categories.ts --target staging|production [--apply] [file.json]   (dry run by default)
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openTarget, parseTarget, ROOT } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');
const file = argv.find((a) => a.endsWith('.json')) ?? join(ROOT, 'scripts/data/store-categories-joined-2026-12.json');
const map = JSON.parse(readFileSync(file, 'utf8')) as Record<string, string[] | string>;

const db = openTarget(target);
const now = Math.floor(Date.now() / 1000);
const cats = new Map((await db.all<{ id: number; slug: string }>("SELECT id, slug FROM categories WHERE market = 'sk'")).map((c) => [c.slug, c.id]));
const stores = new Map(
  (await db.all<{ id: number; slug: string; n: number }>("SELECT s.id, s.slug, (SELECT COUNT(*) FROM store_categories sc WHERE sc.store_id = s.id) AS n FROM stores s WHERE s.market = 'sk'")).map((s) => [s.slug, s]),
);

const rows: Array<[number, number]> = [];
let skipped = 0;
for (const [slug, list] of Object.entries(map)) {
  if (slug.startsWith('_') || !Array.isArray(list)) continue;
  const st = stores.get(slug);
  if (!st) { console.log(`skip ${slug}: store not found`); skipped++; continue; }
  if (st.n > 0) { console.log(`skip ${slug}: already has ${st.n} categories`); skipped++; continue; }
  for (const c of list) {
    const cid = cats.get(c);
    if (!cid) throw new Error(`${slug}: unknown category ${c}`);
    rows.push([st.id, cid]);
  }
}
console.log(`${rows.length} assignments for ${new Set(rows.map((r) => r[0])).size} stores, ${skipped} skipped`);
if (apply && rows.length) {
  for (let i = 0; i < rows.length; i += 50) {
    const chunk = rows.slice(i, i + 50);
    await db.batch([
      { sql: `INSERT OR IGNORE INTO store_categories (store_id, category_id) VALUES ${chunk.map(() => '(?, ?)').join(', ')}`, params: chunk.flat() },
    ]);
  }
  await db.batch([
    { sql: "INSERT INTO audit_log (at, actor, action, entity, entity_id, market, diff_json) VALUES (?, 'apply-store-categories', 'edit', 'store_categories', 'bulk', 'sk', ?)", params: [now, JSON.stringify({ file: file.replace(ROOT, ''), rows: rows.length })] },
    { sql: "UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", params: [now] },
  ]);
}
console.log(`${apply ? 'APPLIED' : 'DRY RUN'} ${target}`);
