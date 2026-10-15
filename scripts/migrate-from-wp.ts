/**
 * One-way transfer of REUSABLE basics from kuponmat.cz (WordPress) into kuponmat.sk (D1/R2).
 *
 *   pnpm migrate:wp                         dry run against the local D1 (default — writes nothing)
 *   pnpm migrate:wp --target staging        dry run against staging
 *   pnpm migrate:wp --target staging --apply [--logos]
 *
 * Source (read-only): public WP REST GET of coupon categories + the local logo backup + the attribution CSV.
 * Never transferred: coupons, flyers, shipping terms, users, passwords, newsletter contacts, any Czech text body.
 * Idempotent: categories upsert by (market, slug); brands by root_domain; legacy_map records old → new ids.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATEGORY_MAP } from './data/categories';
import { imageSize } from './lib/image-size';
import { assertNotCzech, openTarget, parseTarget, ROOT, STATE_DIR, wrangler } from './lib/target';
import { normalize } from '../src/lib/core/text';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
const withLogos = argv.includes('--logos');
const LOGO_DIR = '/home/kenny/ai/backups/kuponmat-logos-pred-trim-2026-10-12';
const SOURCE_CATEGORIES = 'https://kuponmat.cz/wp-json/wp/v2/coupon-category?per_page=100&_fields=id,name,slug,count';
const BUCKET = target === 'local' ? 'kuponmat-sk-media-local' : target === 'staging' ? 'kuponmat-sk-media-staging' : 'kuponmat-sk-media';
assertNotCzech(BUCKET, target);

const report = { target, apply, at: new Date().toISOString(), categories: { created: [] as string[], existing: [] as string[], sourceMissing: [] as string[], sourceUnmapped: [] as string[] }, brands: { created: [] as string[], linkedStores: [] as string[], noLogo: [] as string[], logosUploaded: [] as string[], errors: [] as string[] } };

async function main(): Promise<void> {
  const db = openTarget(target);
  const now = Math.floor(Date.now() / 1000);

  // 1) categories (structure only)
  const res = await fetch(SOURCE_CATEGORIES, { method: 'GET', headers: { 'user-agent': 'Mozilla/5.0 (kuponmat-sk migration; read-only)' } });
  if (!res.ok) throw new Error(`source categories HTTP ${res.status}`);
  const source = (await res.json()) as Array<{ id: number; slug: string; name: string }>;
  const srcIds = new Set(source.map((c) => c.id));
  for (const c of source) if (!CATEGORY_MAP.some((m) => m.czId === c.id)) report.categories.sourceUnmapped.push(`${c.id} ${c.slug}`);
  const existingCats = new Set((await db.all<{ slug: string }>("SELECT slug FROM categories WHERE market = 'sk'")).map((r) => r.slug));
  const catStmts: Array<{ sql: string; params: Array<string | number | null> }> = [];
  for (const m of CATEGORY_MAP) {
    if (!srcIds.has(m.czId)) report.categories.sourceMissing.push(m.czSlug);
    if (existingCats.has(m.skSlug)) {
      report.categories.existing.push(m.skSlug);
      continue;
    }
    report.categories.created.push(m.skSlug);
    catStmts.push({ sql: 'INSERT INTO categories (market, slug, name, sort, hidden, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT (market, slug) DO NOTHING', params: ['sk', m.skSlug, m.skName, m.sort, m.hidden ? 1 : 0, 'published', now, now] });
    catStmts.push({ sql: "INSERT INTO legacy_map (source, source_type, source_id, target_type, target_id, created_at) SELECT 'wp-cz', 'coupon-category', ?, 'category', id, ? FROM categories WHERE market = 'sk' AND slug = ? ON CONFLICT DO NOTHING", params: [String(m.czId), now, m.skSlug] });
  }
  if (apply && catStmts.length) await db.batch(catStmts);

  // 2) brands + logos for SK stores that exist in the target (logos only for brands we actually show)
  const files = existsSync(LOGO_DIR) ? readdirSync(LOGO_DIR) : [];
  const byKey = new Map<string, string>();
  for (const f of files) {
    const m = /^(.+?)-(cz|com|eu|sk|net|de|at)\.(png|jpe?g|webp|svg|gif)$/i.exec(f) ?? /^(.+)\.(png|jpe?g|webp|svg|gif)$/i.exec(f);
    if (m && !byKey.has(m[1]!)) byKey.set(m[1]!, f);
  }
  const stores = await db.all<{ id: number; slug: string; name: string; domain: string | null; brand_id: number | null }>("SELECT s.id, s.slug, s.name, s.domain, s.brand_id FROM stores s WHERE s.market = 'sk' AND (s.status = 'published' OR EXISTS (SELECT 1 FROM offers o WHERE o.store_id = s.id AND o.publish_status IN ('published', 'review')))");
  const keyOf = (d: string | null) => (d ?? '').replace(/\.[a-z]{2,4}$/, '').split('.').pop() ?? '';
  // create missing brands in one batch, then read them all back
  const brandRows = new Map((await db.all<{ id: number; root_domain: string; logo_key: string | null }>('SELECT id, root_domain, logo_key FROM brands')).map((b) => [b.root_domain, b]));
  const newBrands = new Map<string, string>();
  for (const st of stores) {
    const key = keyOf(st.domain);
    if (key && !brandRows.has(key) && !newBrands.has(key)) newBrands.set(key, st.name.replace(/\.(sk|cz|com|eu)$/i, ''));
  }
  report.brands.created.push(...newBrands.keys());
  if (apply && newBrands.size) {
    await db.batch([...newBrands].map(([key, name]) => ({ sql: 'INSERT INTO brands (name, slug, root_domain, created_at, updated_at) VALUES (?,?,?,?,?) ON CONFLICT (slug) DO NOTHING', params: [name, normalize(key).replace(/\s+/g, '-'), key, now, now] })));
    for (const b of await db.all<{ id: number; root_domain: string; logo_key: string | null }>('SELECT id, root_domain, logo_key FROM brands')) brandRows.set(b.root_domain, b);
  }
  const linkStmts: Array<{ sql: string; params: Array<string | number | null> }> = [];
  const logoDone = new Set<string>();
  for (const st of stores) {
    const key = keyOf(st.domain);
    if (!key) continue;
    const brand = brandRows.get(key) ?? null;
    const file = byKey.get(key);
    if (!st.brand_id) {
      report.brands.linkedStores.push(`${st.slug} → ${key}`);
      if (brand) linkStmts.push({ sql: 'UPDATE stores SET brand_id = ? WHERE id = ? AND brand_id IS NULL', params: [brand.id, st.id] });
    }
    if (logoDone.has(key)) continue;
    logoDone.add(key);
    if (!file) {
      report.brands.noLogo.push(key);
      continue;
    }
    if (withLogos && brand && !brand.logo_key) {
      const buf = readFileSync(join(LOGO_DIR, file));
      const ext = file.split('.').pop()!.toLowerCase().replace('jpeg', 'jpg');
      const size = imageSize(buf, ext);
      const sha = createHash('sha256').update(buf).digest('hex');
      const r2key = `logos/${sha.slice(0, 12)}-${key}.${ext}`;
      const ct = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', gif: 'image/gif' }[ext] ?? 'application/octet-stream';
      if (apply) {
        try {
          wrangler(['r2', 'object', 'put', `${BUCKET}/${r2key}`, '--file', join(LOGO_DIR, file), '--content-type', ct, ...(target === 'local' ? ['--local', '--persist-to', STATE_DIR] : ['--remote'])]);
          linkStmts.push(
            { sql: 'UPDATE brands SET logo_key = ?, logo_w = ?, logo_h = ?, updated_at = ? WHERE id = ?', params: [r2key, size?.width ?? null, size?.height ?? null, now, brand.id] },
            { sql: 'INSERT INTO media (market, r2_key, mime, bytes, width, height, alt, sha256, purpose, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT (r2_key) DO NOTHING', params: ['sk', r2key, ct, buf.length, size?.width ?? null, size?.height ?? null, `${key} logo`, sha, 'logo', 'migrate-from-wp', now] },
          );
          report.brands.logosUploaded.push(r2key);
        } catch (e) {
          report.brands.errors.push(`${key}: ${e instanceof Error ? e.message.slice(0, 200) : e}`);
        }
      } else report.brands.logosUploaded.push(`(dry) ${r2key}`);
    }
  }
  if (apply && linkStmts.length) await db.batch(linkStmts);
  if (apply) await db.run("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now]);

  mkdirSync(join(ROOT, 'tmp'), { recursive: true });
  const out = join(ROOT, `tmp/migrate-report-${target}.json`);
  writeFileSync(out, JSON.stringify(report, null, 2));
  console.log(`${apply ? 'APPLIED' : 'DRY RUN (nothing written)'} → ${target}`);
  console.log(`categories: +${report.categories.created.length}, existing ${report.categories.existing.length}, unmapped in source ${report.categories.sourceUnmapped.length}, missing in source ${report.categories.sourceMissing.length}`);
  console.log(`brands: +${report.brands.created.length}, stores linked ${report.brands.linkedStores.length}, logos ${report.brands.logosUploaded.length}, without logo ${report.brands.noLogo.length}, errors ${report.brands.errors.length}`);
  console.log(`report: ${out}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
