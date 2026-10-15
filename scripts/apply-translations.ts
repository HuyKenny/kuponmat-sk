/**
 * Applies editorial Slovak titles (scripts/data/translations-sk.json) to imported offers and publishes them through the
 * same rules as the admin review queue (approved campaign, tracking link, not expired, SK confirmed by the editor).
 * Title/description get locked so the next import cannot overwrite the translation. Dry run by default.
 */
import { readFileSync } from 'node:fs';
import { normalize } from '../src/lib/core/text';
import { decideOffer } from '../src/lib/admin/save';
import { locked } from '../src/lib/import/engine';
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');
const file = JSON.parse(readFileSync(new URL('./data/translations-sk.json', import.meta.url), 'utf8')) as { offers: Array<{ id: number; store: string; title: string; description?: string }> };

const db = openTarget(target);
const now = Math.floor(Date.now() / 1000);
let ok = 0;
for (const t of file.offers) {
  const row = await db.first<{ id: number; title: string; locked_fields: string; store: string; publish_status: string }>('SELECT o.id, o.title, o.locked_fields, s.name AS store, o.publish_status FROM offers o JOIN stores s ON s.id = o.store_id WHERE o.id = ? AND o.market = ?', [t.id, 'sk']);
  if (!row || normalize(row.store) !== normalize(t.store)) {
    console.log(`skip #${t.id}: ${row ? `store is "${row.store}", expected "${t.store}"` : 'not found'}`);
    continue;
  }
  if (row.publish_status === 'published') {
    console.log(`skip #${t.id}: already published`);
    continue;
  }
  const lk = new Set(locked(row.locked_fields));
  lk.add('title');
  if (t.description) lk.add('description');
  console.log(`${apply ? '→' : '·'} #${t.id} ${t.store}: ${row.title.slice(0, 60)}  ⇒  ${t.title.slice(0, 80)}`);
  if (!apply) continue;
  await db.batch([
    { sql: `UPDATE offers SET title = ?, ${t.description ? 'description = ?,' : ''} search_norm = ?, locked_fields = ?, updated_at = ? WHERE id = ?`, params: [t.title, ...(t.description ? [t.description] : []), normalize(t.title), JSON.stringify([...lk].sort()), now, t.id] },
    { sql: "INSERT INTO audit_log (at, actor, action, entity, entity_id, market, diff_json) VALUES (?, 'apply-translations', 'translate', 'offers', ?, 'sk', ?)", params: [now, String(t.id), JSON.stringify({ title: [row.title, t.title] })] },
  ]);
  const r = await decideOffer(db, t.id, 'publish', true, { actor: 'apply-translations', market: 'sk', now });
  console.log(r.ok ? '   published' : `   NOT published: ${r.error}`);
  if (r.ok) ok++;
}
console.log(`${apply ? 'APPLIED' : 'DRY RUN'} ${target}: ${apply ? ok : file.offers.length} offers ${apply ? 'published' : 'planned'}`);
