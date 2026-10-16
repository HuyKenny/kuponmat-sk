/**
 * Writes the literal facts read from shop sites in a real browser (tmp/browser-facts-*.json: {slug, kind: shipping|sale|percent, value, sentence, page_url})
 * as one manual deal per store and publishes it (same rules as site-facts.ts: shipping first, "až X %" only, sale section = link without any value).
 *   tsx scripts/apply-browser-facts.ts --target production [--apply]
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalize } from '../src/lib/core/text';
import { buildDeeplink, isSafeOutboundUrl } from '../src/lib/core/affiliate';
import { decideOffer } from '../src/lib/admin/save';
import { openTarget, parseTarget, ROOT } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');
type Fact = { slug: string; kind: string; value?: number | string | null; sentence?: string | null; page_url?: string | null };
const dir = join(ROOT, 'tmp');
const facts: Fact[] = readdirSync(dir).filter((f) => /^browser-facts-\d+\.json$/.test(f)).flatMap((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Fact[]);
const rank: Record<string, number> = { shipping: 0, sale: 1, percent: 2 };
const best = new Map<string, Fact>();
for (const f of facts) if (f.kind in rank && (!best.has(f.slug) || rank[f.kind]! < rank[best.get(f.slug)!.kind]!)) best.set(f.slug, f);

const db = openTarget(target);
const now = Math.floor(Date.now() / 1000);
let n = 0;
for (const f of best.values()) {
  const s = await db.first<{ id: number; name: string; homepage_url: string | null; cid: number | null; tracking_url: string | null; deeplink_template: string | null }>(
    `SELECT s.id, s.name, s.homepage_url, c.id AS cid, c.tracking_url, c.deeplink_template FROM stores s
     LEFT JOIN campaigns c ON c.id = (SELECT c2.id FROM campaigns c2 WHERE c2.store_id = s.id AND c2.approval_status = 'approved' AND (c2.tracking_url IS NOT NULL OR c2.deeplink_template IS NOT NULL) ORDER BY (c2.coupon_allowed != 'no') DESC, c2.id LIMIT 1)
     WHERE s.market = 'sk' AND s.slug = ? AND s.status = 'published'`,
    [f.slug],
  );
  if (!s || !s.homepage_url) continue;
  const live = await db.first<{ n: number }>("SELECT COUNT(*) n FROM offers WHERE store_id = ? AND publish_status = 'published' AND (ends_at IS NULL OR ends_at > ?)", [s.id, now]);
  if (live!.n > 0) continue;
  const num = typeof f.value === 'number' ? f.value : Number(String(f.value ?? '').replace(',', '.'));
  let title: string;
  let desc: string;
  let dest = s.homepage_url;
  let kind: 'free_shipping' | 'percent' | 'other' = 'other';
  const quote = (f.sentence ?? '').replace(/\s+/g, ' ').slice(0, 160);
  if (f.kind === 'shipping' && num >= 10 && num <= 500) {
    kind = 'free_shipping';
    title = `Doprava zadarmo pri nákupe od ${String(num).replace('.', ',')} €`;
    desc = `Podľa webu obchodu: „${quote}“. Podmienky overte priamo u obchodu.`;
  } else if (f.kind === 'percent' && num >= 10 && num <= 80) {
    kind = 'percent';
    title = `Zľavy až ${num} % na vybraný tovar`;
    desc = `Podľa webu obchodu: „${quote}“. Podmienky overte priamo u obchodu.`;
  } else if (f.kind === 'sale' && f.page_url && isSafeOutboundUrl(f.page_url) && new URL(f.page_url).host.replace(/^www\./, '') === new URL(s.homepage_url).host.replace(/^www\./, '')) {
    title = `Akciová sekcia ${s.name}`;
    desc = `Obchod má na svojom webe samostatnú sekciu s akciami a výpredajom. Aktuálne zľavy a ich výšku nájdete priamo tam (${new URL(f.page_url).host}).`;
    dest = f.page_url;
  } else continue;
  const aff = s.deeplink_template ? buildDeeplink(s.deeplink_template, dest) : s.tracking_url;
  console.log(`${apply ? '+' : '·'} ${s.name}: ${title}`);
  if (!apply) continue;
  await db.run(
    `INSERT INTO offers (market, store_id, source, campaign_id, dedup_key, type, title, description, discount_kind, discount_value, currency, min_order_minor, target_url, affiliate_url, link_status, publish_status, market_status, market_evidence, verify_status, verify_note, search_norm, created_at, updated_at)
     VALUES ('sk', ?, 'manual', ?, ?, 'deal', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'review', 'confirmed', ?, 'unverified', 'Údaj z webu obchodu (prehliadač)', ?, ?, ?) ON CONFLICT (dedup_key) DO NOTHING`,
    [s.id, s.cid, `manual:site-facts:${s.id}:${f.kind === 'sale' ? 'sale' : f.kind}`, title, desc, kind, kind === 'percent' ? num * 100 : null, kind === 'free_shipping' ? 'EUR' : null, kind === 'free_shipping' ? Math.round(num * 100) : null, dest, aff, aff ? 'affiliate' : 'non_affiliate_intentional', JSON.stringify(['browser-facts: web obchodu']), normalize(`${title} ${s.name}`), now, now],
  );
  const row = await db.first<{ id: number }>('SELECT id FROM offers WHERE dedup_key = ?', [`manual:site-facts:${s.id}:${f.kind === 'sale' ? 'sale' : f.kind}`]);
  if (row && (await decideOffer(db, row.id, 'publish', true, { actor: 'browser-facts', market: 'sk', now })).ok) n++;
}
if (apply && n) await db.run("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now]);
console.log(`${apply ? 'PUBLISHED' : 'DRY RUN'}: ${apply ? n : best.size} offers`);
