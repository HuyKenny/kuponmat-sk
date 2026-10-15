/**
 * Proposes hreflang pairs kuponmat.sk ↔ kuponmat.cz (read-only on CZ: public WP REST GET only).
 * Pairs: home, published SK stores whose shop key matches a CZ coupon-store with coupons, mapped categories.
 *   tsx scripts/build-hreflang-pairs.ts --target production           dry run
 *   tsx scripts/build-hreflang-pairs.ts --target production --apply   upsert as 'proposed' (never downgrades verified rows)
 */
import { CATEGORY_MAP } from './data/categories';
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');
const UA = 'Mozilla/5.0 (kuponmat-sk hreflang pairing; read-only)';

type CzStore = { slug: string; link: string; count: number };
const cz: CzStore[] = [];
for (let page = 1; page <= 30; page++) {
  const res = await fetch(`https://kuponmat.cz/wp-json/wp/v2/coupon-store?per_page=100&page=${page}&_fields=slug,link,count`, { headers: { 'user-agent': UA } });
  if (res.status === 400) break;
  if (!res.ok) throw new Error(`CZ stores HTTP ${res.status}`);
  const rows = (await res.json()) as CzStore[];
  cz.push(...rows);
  if (rows.length < 100) break;
}
// shop key: "footshop-cz" / "footshop-sk" / "footshop-com" → "footshop"
const keyOf = (slug: string) => slug.replace(/-(cz|sk|com|eu|net|de|at|pl)$/, '');
const byKey = new Map<string, CzStore[]>();
for (const s of cz.filter((x) => x.count > 0)) byKey.set(keyOf(s.slug), [...(byKey.get(keyOf(s.slug)) ?? []), s]);

const db = openTarget(target);
const stores = await db.all<{ slug: string; domain: string | null }>("SELECT slug, domain FROM stores WHERE market = 'sk' AND status = 'published'");
const pairs: Array<{ sk: string; cz: string; note: string }> = [{ sk: '/', cz: 'https://kuponmat.cz/', note: 'home' }];
let ambiguous = 0;
for (const s of stores) {
  const dk = (s.domain ?? '').replace(/^www\./, '').replace(/\.[a-z]{2,3}$/, '').replace(/[^a-z0-9]+/g, '-');
  const cands = byKey.get(dk) ?? byKey.get(keyOf(s.slug)) ?? [];
  if (cands.length === 1) pairs.push({ sk: `/obchod/${s.slug}/`, cz: cands[0]!.link, note: `store ${cands[0]!.slug}` });
  else if (cands.length > 1) {
    ambiguous++;
    const pick = cands.find((c) => c.slug.endsWith('-cz')) ?? cands[0]!;
    pairs.push({ sk: `/obchod/${s.slug}/`, cz: pick.link, note: `store ${pick.slug} (picked of ${cands.length})` });
  }
}
const cats = await db.all<{ slug: string }>("SELECT slug FROM categories WHERE market = 'sk' AND hidden = 0");
const catSlugs = new Set(cats.map((c) => c.slug));
for (const m of CATEGORY_MAP) if (!m.hidden && catSlugs.has(m.skSlug)) pairs.push({ sk: `/kupony/${m.skSlug}/`, cz: `https://kuponmat.cz/kupony/${m.czSlug}/`, note: 'category' });

console.log(`CZ stores with coupons ${cz.filter((x) => x.count > 0).length}; SK published ${stores.length}; pairs ${pairs.length} (stores ${pairs.filter((p) => p.note.startsWith('store')).length}, ambiguous ${ambiguous})`);
for (const p of pairs.slice(0, 200)) console.log(`${p.sk}  ↔  ${p.cz}  [${p.note}]`);
const unmatched = stores.filter((s) => !pairs.some((p) => p.sk === `/obchod/${s.slug}/`)).map((s) => s.slug);
console.log(`SK stores without CZ twin (${unmatched.length}): ${unmatched.join(', ')}`);
if (apply) {
  const now = Math.floor(Date.now() / 1000);
  await db.batch(pairs.map((p) => ({ sql: "INSERT INTO hreflang_pairs (market, sk_path, cz_url, status, note) VALUES ('sk', ?, ?, 'proposed', ?) ON CONFLICT (market, sk_path) DO UPDATE SET cz_url = excluded.cz_url, note = excluded.note WHERE hreflang_pairs.status IN ('proposed')", params: [p.sk, p.cz, p.note] as Array<string | number> })));
  await db.run("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now]);
  console.log(`APPLIED ${pairs.length} pairs`);
}
