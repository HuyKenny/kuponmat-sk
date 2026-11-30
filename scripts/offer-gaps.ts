/**
 * Read-only audit: published SK stores with no / few live offers, split by whether we earn (approved campaign), whether a
 * review-state offer waits for the editor, and what the store row already knows (domain, free-shipping threshold).
 *   tsx scripts/offer-gaps.ts --target production [--max 1] [--json path]
 * --max N  = list stores with at most N live published offers (default 0).
 */
import { writeFileSync } from 'node:fs';
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const max = argv.includes('--max') ? Number(argv[argv.indexOf('--max') + 1]) : 0;
const jsonPath = argv.includes('--json') ? argv[argv.indexOf('--json') + 1]! : null;
const db = openTarget(target);
const rows = await db.all<{ id: number; slug: string; name: string; domain: string | null; nets: string | null; live: number; review: number; removed: number; ship: number | null; restricted: string | null }>(
  `SELECT s.id, s.slug, s.name, s.domain, s.free_shipping_from_minor AS ship, s.restricted_reason AS restricted,
     (SELECT group_concat(DISTINCT c.network_id) FROM campaigns c WHERE c.store_id = s.id AND c.approval_status = 'approved') AS nets,
     (SELECT COUNT(*) FROM offers o WHERE o.store_id = s.id AND o.publish_status = 'published' AND (o.ends_at IS NULL OR o.ends_at > strftime('%s','now'))) AS live,
     (SELECT COUNT(*) FROM offers o WHERE o.store_id = s.id AND o.publish_status = 'review') AS review,
     (SELECT COUNT(*) FROM offers o WHERE o.store_id = s.id AND o.publish_status = 'removed') AS removed
   FROM stores s WHERE s.market = 'sk' AND s.status = 'published' ORDER BY s.name`,
);
const gaps = rows.filter((r) => r.live <= max);
const joined = gaps.filter((r) => r.nets);
console.log(`published stores ${rows.length}; with ≤ ${max} live offers: ${gaps.length} (joined ${joined.length}, with review offers waiting ${gaps.filter((r) => r.review > 0).length}, with removed offers ${gaps.filter((r) => r.removed > 0).length}, with known shipping threshold ${gaps.filter((r) => r.ship !== null).length}, restricted ${gaps.filter((r) => r.restricted).length})`);
for (const r of gaps) console.log(`${r.nets ? 'J' : '-'} ${r.slug.padEnd(34)} ${(r.domain ?? '').padEnd(28)} live ${r.live} review ${r.review} removed ${r.removed} ship ${r.ship ?? ''} ${r.restricted ?? ''}`);
if (jsonPath) writeFileSync(jsonPath, JSON.stringify(gaps, null, 1));
