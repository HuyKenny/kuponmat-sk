/**
 * Read-only audit of thin published SK store pages: live offers, codes, description length, FAQ, logo, joined (approved campaign).
 * Thin = ≤ 1 live offer OR description < 800 chars. Writes a ranked list (joined first, then by Ahrefs volume when seo-priority tier is known via --tiers).
 *   tsx scripts/thin-pages.ts --target production [--json path] [--max 60]
 */
import { writeFileSync } from 'node:fs';
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const jsonPath = argv.includes('--json') ? argv[argv.indexOf('--json') + 1]! : null;
const max = argv.includes('--max') ? Number(argv[argv.indexOf('--max') + 1]) : 60;
const db = openTarget(target);
const rows = await db.all<{ slug: string; name: string; domain: string | null; joined: number; live: number; codes: number; txt: number; faq: number; logo: number }>(
  `SELECT s.slug, s.name, s.domain,
     (SELECT COUNT(*) FROM campaigns c WHERE c.store_id = s.id AND c.approval_status = 'approved') AS joined,
     (SELECT COUNT(*) FROM offers o WHERE o.store_id = s.id AND o.publish_status = 'published' AND (o.ends_at IS NULL OR o.ends_at > strftime('%s','now'))) AS live,
     (SELECT COUNT(*) FROM offers o WHERE o.store_id = s.id AND o.publish_status = 'published' AND o.code IS NOT NULL AND o.code != '') AS codes,
     length(COALESCE(s.description_html, '')) AS txt,
     CASE WHEN s.faq_json IS NOT NULL AND s.faq_json != '' THEN 1 ELSE 0 END AS faq,
     CASE WHEN EXISTS (SELECT 1 FROM brands b WHERE b.id = s.brand_id AND b.logo_key IS NOT NULL) THEN 1 ELSE 0 END AS logo
   FROM stores s WHERE s.market = 'sk' AND s.status = 'published' AND s.restricted_reason IS NULL ORDER BY s.name`,
);
const thin = rows.filter((r) => r.live <= 1 || r.txt < 800);
const rank = (r: (typeof rows)[number]) => (r.joined ? 0 : 1);
thin.sort((a, b) => rank(a) - rank(b) || a.live - b.live || a.txt - b.txt);
const c = (f: (r: (typeof rows)[number]) => boolean) => thin.filter(f).length;
console.log(`published ${rows.length}; thin ${thin.length} (joined ${c((r) => !!r.joined)}); no text ${c((r) => r.txt < 100)}; text<800 ${c((r) => r.txt < 800)}; live<=1 ${c((r) => r.live <= 1)}; no faq ${c((r) => !r.faq)}; no logo ${c((r) => !r.logo)}`);
for (const r of thin.slice(0, max)) console.log(`${r.joined ? 'J' : '-'} ${r.slug.padEnd(30)} live ${r.live} codes ${r.codes} txt ${r.txt} faq ${r.faq} logo ${r.logo}`);
if (jsonPath) writeFileSync(jsonPath, JSON.stringify(thin, null, 1));
