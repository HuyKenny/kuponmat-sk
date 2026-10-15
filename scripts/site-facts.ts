/**
 * Literal facts from a shop's own homepage ("Doprava zadarmo od 49 €", "zľava až 30 %") for published SK stores with < 2 offers.
 * Stored as manual deals in `review` (never published here): the editor checks the cited sentence, then publishes.
 * Polite: robots.txt respected, 1 page per shop, ≥ 1 s between requests, no redirect to private hosts, no bot-wall bypassing.
 *   tsx scripts/site-facts.ts --target production            dry run (prints the sentences found)
 *   tsx scripts/site-facts.ts --target production --apply    insert as review
 */
import { normalize } from '../src/lib/core/text';
import { buildDeeplink, isSafeOutboundUrl } from '../src/lib/core/affiliate';
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');
const UA = 'Mozilla/5.0 (compatible; KuponmatSK-facts/1.0; +https://kuponmat.sk/)';

async function get(url: string, hops = 3): Promise<string | null> {
  for (let i = 0; i <= hops; i++) {
    if (!isSafeOutboundUrl(url)) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15_000);
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'sk', accept: 'text/html,text/plain' }, redirect: 'manual', signal: ctrl.signal });
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        url = new URL(res.headers.get('location')!, url).toString();
        continue;
      }
      if (!res.ok || !/text\/(html|plain)/i.test(res.headers.get('content-type') ?? '')) return null;
      return new TextDecoder().decode((await res.arrayBuffer()).slice(0, 600_000));
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

async function robotsAllows(origin: string): Promise<boolean> {
  const txt = await get(`${origin}/robots.txt`);
  if (!txt) return true;
  let star = false;
  for (const line of txt.split(/\r?\n/)) {
    const l = line.replace(/#.*/, '').trim();
    if (/^user-agent:/i.test(l)) star = /:\s*\*$/.test(l);
    else if (star && /^disallow:\s*\/\s*$/i.test(l)) return false;
  }
  return true;
}

const text = (html: string) => html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&euro;/g, '€').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

type Fact = { kind: 'shipping' | 'percent'; sentence: string; value: number; upTo?: boolean };
function facts(t: string): Fact[] {
  const out: Fact[] = [];
  const ship = /(doprava|dopravné|poštovné|doručenie)[^.!?|]{0,30}?(zadarmo|zdarma|bezplatn\w+)[^.!?|]{0,25}?(od|nad|pri nákupe nad|pri objednávke nad)\s+(\d{1,4}(?:[.,]\d{1,2})?)\s*(€|eur)/i.exec(t) ?? /(zadarmo|zdarma)[^.!?|]{0,40}?(od|nad)\s+(\d{1,4}(?:[.,]\d{1,2})?)\s*(€|eur)/i.exec(t);
  if (ship) {
    const nums = ship.filter((p) => p && /^\d/.test(p));
    const v = Number(nums[0]!.replace(',', '.'));
    if (v >= 10 && v <= 500) out.push({ kind: 'shipping', sentence: ship[0].trim(), value: v });
  }
  const pct = /(zľav\w*|výpredaj\w*)[^.!?|]{0,25}?(až\s+do|až|do)?\s*-?(\d{1,2})\s?%/i.exec(t);
  // only "až X %" banners: a bare "Zľava 5 %" is usually one product or a registration bonus
  if (pct && /až|do/i.test(pct[2] ?? '')) {
    const v = Number(pct[3]);
    if (v >= 10 && v <= 80) out.push({ kind: 'percent', sentence: pct[0].trim(), value: v, upTo: /až|do/i.test(pct[2] ?? '') });
  }
  return out;
}

const db = openTarget(target);
const now = Math.floor(Date.now() / 1000);
const stores = await db.all<{ id: number; name: string; homepage_url: string | null; cid: number; tracking_url: string | null; deeplink_template: string | null; offers: number }>(
  `SELECT s.id, s.name, s.homepage_url, c.id AS cid, c.tracking_url, c.deeplink_template,
     (SELECT COUNT(*) FROM offers o WHERE o.store_id = s.id AND o.market = 'sk' AND o.publish_status IN ('published', 'review') AND (o.ends_at IS NULL OR o.ends_at > ?)) AS offers
   FROM stores s JOIN campaigns c ON c.store_id = s.id AND c.approval_status = 'approved' AND c.coupon_allowed != 'no' AND (c.tracking_url IS NOT NULL OR c.deeplink_template IS NOT NULL)
   WHERE s.market = 'sk' AND s.status = 'published' AND s.homepage_url IS NOT NULL AND s.restricted_reason IS NULL
   GROUP BY s.id HAVING offers < 2 ORDER BY s.name`,
  [now],
);
console.log(`${stores.length} published stores with < 2 offers and an approved campaign`);
let found = 0;
const stmts: Array<{ sql: string; params: Array<string | number | null> }> = [];
for (const s of stores) {
  await new Promise((r) => setTimeout(r, 1000));
  let origin: string;
  try {
    origin = new URL(s.homepage_url!).origin;
  } catch {
    continue;
  }
  if (!(await robotsAllows(origin))) {
    console.log(`- ${s.name}: robots.txt disallows`);
    continue;
  }
  const html = await get(s.homepage_url!);
  if (!html) {
    console.log(`- ${s.name}: page not readable`);
    continue;
  }
  const fs = facts(text(html));
  if (!fs.length) {
    console.log(`- ${s.name}: nothing literal found`);
    continue;
  }
  const aff = s.deeplink_template ? buildDeeplink(s.deeplink_template, s.homepage_url!) : s.tracking_url;
  for (const f of fs) {
    if (s.offers + stmts.filter((x) => x.params[0] === s.id).length >= 2) break;
    const title = f.kind === 'shipping' ? `Doprava zadarmo pri nákupe od ${String(f.value).replace('.', ',')} €` : `${f.upTo ? 'Zľavy až ' : 'Zľavy '}${f.value} % na vybraný tovar`;
    const description = `Podľa webu obchodu: „${f.sentence.slice(0, 160)}“. Podmienky overte priamo u obchodu.`;
    found++;
    console.log(`+ ${s.name}: ${title}  ←  "${f.sentence.slice(0, 120)}"`);
    stmts.push({
      sql: `INSERT INTO offers (market, store_id, source, campaign_id, dedup_key, type, title, description, discount_kind, discount_value, currency, min_order_minor, target_url, affiliate_url, link_status, publish_status, market_status, market_evidence, verify_status, verify_note, search_norm, created_at, updated_at)
            VALUES ('sk', ?, 'manual', ?, ?, 'deal', ?, ?, ?, ?, ?, ?, ?, ?, 'affiliate', 'review', 'confirmed', ?, 'unverified', 'Údaj zo stránky obchodu, čaká na kontrolu editora', ?, ?, ?) ON CONFLICT (dedup_key) DO NOTHING`,
      params: [s.id, s.cid, `manual:site-facts:${s.id}:${f.kind}`, title, description, f.kind === 'shipping' ? 'free_shipping' : 'percent', f.kind === 'percent' ? f.value * 100 : null, f.kind === 'shipping' ? 'EUR' : null, f.kind === 'shipping' ? Math.round(f.value * 100) : null, s.homepage_url, aff, JSON.stringify(['site-facts: .sk web obchodu, text v slovenčine']), normalize(`${title} ${s.name}`), now, now],
    });
  }
}
if (apply && stmts.length) {
  for (let i = 0; i < stmts.length; i += 50) await db.batch(stmts.slice(i, i + 50));
  await db.run("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now]);
}
console.log(`${apply ? 'APPLIED' : 'DRY RUN'} ${target}: ${found} facts for review`);
