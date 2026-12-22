/**
 * Adds SK shops that people search for ("{obchod} zľavový kód") but we do not have yet (content gap vs. topkody/vasekupony/tipli, 16. 10. 2026).
 * Input: scripts/data/new-stores.json [{name, domain, cat}]. For each: skip when the domain/slug exists; skip when the domain does not answer
 * at all (DNS error) — a 403/redirect from a bot wall counts as alive. Creates brand + published store (kind eshop, plain homepage link — an
 * affiliate link takes over automatically when a campaign is approved, see relink-affiliate.ts) + category link.
 *   tsx scripts/add-stores.ts --target production [--apply]
 */
import { readFileSync } from 'node:fs';
import { isSafeOutboundUrl } from '../src/lib/core/affiliate';
import { blockedBrand } from '../src/lib/core/blocked';
import { normalize, slugify } from '../src/lib/core/text';
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');
const list = JSON.parse(readFileSync(new URL('./data/new-stores.json', import.meta.url), 'utf8')) as Array<{ name: string; domain: string; cat?: string; kind?: string }>;
const db = openTarget(target);
const now = Math.floor(Date.now() / 1000);

async function alive(host: string): Promise<string | null> {
  for (const url of [`https://www.${host}/`, `https://${host}/`]) {
    if (!isSafeOutboundUrl(url)) continue;
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; KuponmatSK-check/1.0)' }, redirect: 'manual', signal: AbortSignal.timeout(12_000) });
      if (res.status < 500) return url;
    } catch {
      /* try next */
    }
  }
  return null;
}

const cats = new Map((await db.all<{ id: number; slug: string }>("SELECT id, slug FROM categories WHERE market = 'sk'")).map((c) => [c.slug, c.id]));
let added = 0;
for (const x of list) {
  const host = x.domain.replace(/^www\./, '');
  if (blockedBrand(x.name, host)) { console.log(`✗ ${x.name}: brand opted out (src/lib/core/blocked.ts)`); continue; }
  const exists = await db.first<{ id: number; status: string }>("SELECT id, status FROM stores WHERE market = 'sk' AND (domain = ? OR domain = ? OR slug = ?)", [host, `www.${host}`, slugify(x.name)]);
  if (exists) {
    console.log(`= ${x.name}: already there (${exists.status})`);
    continue;
  }
  const home = await alive(host);
  if (!home) {
    console.log(`! ${x.name}: ${host} does not answer — skipped`);
    continue;
  }
  console.log(`${apply ? '+' : '·'} ${x.name} (${home})`);
  if (!apply) continue;
  const key = host.replace(/\.[a-z]{2,4}$/, '').split('.').pop() ?? host;
  await db.run('INSERT OR IGNORE INTO brands (name, slug, root_domain, created_at, updated_at) VALUES (?,?,?,?,?)', [x.name, slugify(key), key, now, now]);
  await db.run("INSERT INTO stores (market, brand_id, slug, name, domain, homepage_url, kind, status, search_norm, created_at, updated_at, published_at) VALUES ('sk', (SELECT id FROM brands WHERE root_domain = ?), ?, ?, ?, ?, ?, 'published', ?, ?, ?, ?) ON CONFLICT (market, slug) DO NOTHING", [key, slugify(x.name), x.name, host, home, x.kind ?? 'eshop', normalize(x.name), now, now, now]);
  const sid = (await db.first<{ id: number }>("SELECT id FROM stores WHERE market = 'sk' AND slug = ?", [slugify(x.name)]))?.id;
  if (sid && x.cat && cats.has(x.cat)) await db.run('INSERT OR IGNORE INTO store_categories (store_id, category_id) VALUES (?, ?)', [sid, cats.get(x.cat)!]);
  added++;
}
if (apply && added) await db.run("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now]);
console.log(`${apply ? 'ADDED' : 'DRY RUN'} ${target}: ${apply ? added : 'see list'}`);
