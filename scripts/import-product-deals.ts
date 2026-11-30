/**
 * Loads discounted products of one chain (JSON from apps/kuponmat-akce `python -m akce_sk.<chain>`) into `product_deals`
 * (hub /akcie/ + /akcie/<produkt>/). Replaces the chain's rows in one batch (tens–thousands of rows per day, well inside the D1 budget).
 * Rows without a valid_to are skipped (never guessed). Chain must exist in flyer_chains.
 *   tsx scripts/import-product-deals.ts --target production --chain lidl --file /path/lidl.json [--apply]
 * JSON row: {product_name, product_slug, price, old_price?, valid_from, valid_to, unit?, note?}
 */
import { readFileSync } from 'node:fs';
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const arg = (n: string) => (argv.includes(n) ? argv[argv.indexOf(n) + 1]! : '');
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');
const chainSlug = arg('--chain');
const rows = JSON.parse(readFileSync(arg('--file'), 'utf8')) as Array<{ product_name: string; product_slug: string; price: number; old_price?: number | null; valid_from: string; valid_to?: string | null; unit?: string | null; note?: string | null }>;
const db = openTarget(target);
const chain = await db.first<{ id: number }>("SELECT id FROM flyer_chains WHERE market = 'sk' AND slug = ?", [chainSlug]);
if (!chain) throw new Error(`unknown chain ${chainSlug}`);
const ok = rows.filter((r) => r.valid_to && /^\d{4}-\d{2}-\d{2}$/.test(r.valid_to) && /^[a-z0-9-]{1,90}$/.test(r.product_slug) && r.price > 0 && r.price < 100000);
console.log(`${chainSlug}: ${rows.length} rows, importable ${ok.length}, distinct products ${new Set(ok.map((r) => r.product_slug)).size}`);
if (!apply) { console.log('DRY RUN'); process.exit(0); }
if (!ok.length) { console.log('nothing to import — existing rows kept'); process.exit(0); }
const now = Math.floor(Date.now() / 1000);
const stmts = [
  { sql: "DELETE FROM product_deals WHERE market = 'sk' AND chain_id = ? AND flyer_id IS NULL", params: [chain.id] },
  ...ok.map((r) => ({
    sql: "INSERT INTO product_deals (market, product_slug, product_name, chain_id, flyer_id, price_minor, old_price_minor, unit, valid_from, valid_to, note, status, created_at, updated_at) VALUES ('sk', ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, 'published', ?, ?)",
    params: [r.product_slug, r.product_name, chain.id, Math.round(r.price * 100), r.old_price ? Math.round(r.old_price * 100) : null, r.unit ?? null, r.valid_from, r.valid_to!, r.note ?? null, now, now],
  })),
  { sql: "UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", params: [now] },
];
for (let i = 0; i < stmts.length; i += 60) await db.batch(stmts.slice(i, i + 60));
console.log(`APPLIED ${ok.length}`);
