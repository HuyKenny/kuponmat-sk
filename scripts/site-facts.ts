/**
 * Literal facts from a shop's own homepage ("Doprava zadarmo od 49 €", "zľava až 30 %") for published SK stores with < 2 offers.
 * Stored as manual deals in `review` (never published here): the editor checks the cited sentence, then publishes.
 * Polite: robots.txt respected, 1 page per shop, ≥ 1 s between requests, no redirect to private hosts, no bot-wall bypassing.
 *   tsx scripts/site-facts.ts --target production            dry run (prints the sentences found)
 *   tsx scripts/site-facts.ts --target production --apply    insert as review
 *   … --joined-no-code   instead: joined stores (approved campaign) without a live code, homepage only, looking just for a public
 *                        sign-up discount ("10 % zľava za odber newslettera / registráciu / na prvý nákup") → deal `…:signup`
 *   … --publish   additionally publish the site-facts offers (editor decision: every shop gets ≥ 1 real offer); shops without an
 *                 approved campaign get a plain, non-affiliate link (link_status = non_affiliate_intentional)
 */
import { normalize } from '../src/lib/core/text';
import { buildDeeplink, isSafeOutboundUrl } from '../src/lib/core/affiliate';
import { decideOffer } from '../src/lib/admin/save';
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
const publish = argv.includes('--publish');
const joinedNoCode = argv.includes('--joined-no-code');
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

type Fact = { kind: 'shipping' | 'percent' | 'signup'; sentence: string; value: number; upTo?: boolean; why?: string };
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
  // public sign-up discount: a percentage tied to newsletter / registration / first order in one sentence
  const SIGN = /(newslett\w*|odber\w* noviniek|registráci\w*|registrova\w*|prv(?:ý|ú|ého|ej|om)\s+(?:nákup\w*|objednáv\w*))/i;
  const su = new RegExp(`[^.!?|]{0,60}?(\\d{1,2})\\s?%[^.!?|]{0,60}?${SIGN.source}|${SIGN.source}[^.!?|]{0,60}?(\\d{1,2})\\s?%`, 'i').exec(t);
  if (su) {
    const v = Number(su[1] ?? su[4]);
    const w = (su[2] ?? su[3] ?? '').toLowerCase();
    if (v >= 3 && v <= 50) out.push({ kind: 'signup', sentence: su[0].trim(), value: v, why: /newslett|odber/.test(w) ? 'za odber newslettera' : /registr/.test(w) ? 'za registráciu' : 'na prvý nákup' });
  }
  return out;
}

const decodeEnt = (x: string) => x.replace(/&amp;/g, '&').replace(/&#0*38;/g, '&');
function anchors(html: string, base: string): Array<{ url: string; label: string }> {
  const host = new URL(base).host;
  const out: Array<{ url: string; label: string }> = [];
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    try {
      const u = new URL(decodeEnt(m[1]!), base);
      if (u.host === host && /^https?:$/.test(u.protocol) && u.pathname.length > 1) out.push({ url: u.toString(), label: text(m[2]!).slice(0, 60) });
    } catch {
      /* skip */
    }
  }
  return out;
}
const SHIP_PAGE = /(doprav|dodani|dodanie|platb|poštovn|postovn)/i;
const SALE_PAGE = /(akci[ae]|akcie|výpredaj|vypredaj|zľav|zlav|outlet|black-?friday|sale|clearance)/i;

const db = openTarget(target);
const now = Math.floor(Date.now() / 1000);
const stores = await db.all<{ id: number; name: string; homepage_url: string | null; cid: number | null; tracking_url: string | null; deeplink_template: string | null; offers: number }>(
  `SELECT s.id, s.name, s.homepage_url, c.id AS cid, c.tracking_url, c.deeplink_template,
     (SELECT COUNT(*) FROM offers o WHERE o.store_id = s.id AND o.market = 'sk' AND o.publish_status = 'published' AND (o.ends_at IS NULL OR o.ends_at > ?)) AS offers
   FROM stores s LEFT JOIN campaigns c ON c.store_id = s.id AND c.approval_status = 'approved' AND c.coupon_allowed != 'no' AND (c.tracking_url IS NOT NULL OR c.deeplink_template IS NOT NULL)
   WHERE s.market = 'sk' AND s.status = 'published' AND s.homepage_url IS NOT NULL AND (s.restricted_reason IS NULL OR s.restricted_reason = 'obsah pre dospelých')
   GROUP BY s.id HAVING offers < 1 ORDER BY s.name`,
  [now],
);
if (joinedNoCode) {
  stores.length = 0;
  stores.push(...(await db.all<(typeof stores)[number]>(
    `SELECT s.id, s.name, s.homepage_url, c.id AS cid, c.tracking_url, c.deeplink_template,
       (SELECT COUNT(*) FROM offers o WHERE o.store_id = s.id AND o.market = 'sk' AND o.publish_status = 'published' AND o.type = 'code' AND (o.ends_at IS NULL OR o.ends_at > ?)) AS offers
     FROM stores s JOIN campaigns c ON c.store_id = s.id AND c.approval_status = 'approved' AND c.coupon_allowed != 'no' AND (c.tracking_url IS NOT NULL OR c.deeplink_template IS NOT NULL)
     WHERE s.market = 'sk' AND s.status = 'published' AND s.kind = 'eshop' AND s.homepage_url IS NOT NULL AND s.restricted_reason IS NULL
       AND NOT EXISTS (SELECT 1 FROM offers x WHERE x.dedup_key = 'manual:site-facts:' || s.id || ':signup')
     GROUP BY s.id HAVING offers < 1 ORDER BY s.name`,
    [now],
  )));
}
console.log(`${stores.length} published stores without a live offer`);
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
  let fs = facts(text(html));
  let saleUrl: string | null = null;
  if (joinedNoCode) fs = fs.filter((f) => f.kind === 'signup');
  if (!fs.length && !joinedNoCode) {
    const links = anchors(html, s.homepage_url!);
    // 2nd chance: the shop's own shipping / payment page often states the free-shipping threshold
    for (const l of links.filter((l) => SHIP_PAGE.test(l.url) || SHIP_PAGE.test(l.label)).slice(0, 2)) {
      await new Promise((r) => setTimeout(r, 1000));
      const ph = await get(l.url);
      if (ph) fs = facts(text(ph));
      if (fs.length) break;
    }
    // 3rd: a real sale / outlet section exists on the site → point to it without claiming any discount value
    if (!fs.length) {
      const sale = links.find((l) => SALE_PAGE.test(l.url) || SALE_PAGE.test(l.label));
      if (sale) saleUrl = sale.url;
    }
  }
  if (!fs.length && !saleUrl) {
    console.log(`- ${s.name}: nothing literal found`);
    continue;
  }
  if (saleUrl) {
    const dest = saleUrl;
    const affSale = s.deeplink_template ? buildDeeplink(s.deeplink_template, dest) : s.tracking_url;
    const title = `Akciová sekcia ${s.name}`;
    const description = `Obchod má na svojom webe samostatnú sekciu s akciami a výpredajom. Aktuálne zľavy a ich výšku nájdete priamo tam (${new URL(dest).host}).`;
    found++;
    console.log(`+ ${s.name}: ${title}  ←  ${dest}`);
    stmts.push({
      sql: `INSERT INTO offers (market, store_id, source, campaign_id, dedup_key, type, title, description, discount_kind, target_url, affiliate_url, link_status, publish_status, market_status, market_evidence, verify_status, verify_note, search_norm, created_at, updated_at)
            VALUES ('sk', ?, 'manual', ?, ?, 'deal', ?, ?, 'other', ?, ?, ?, 'review', 'confirmed', ?, 'unverified', 'Odkaz na akciovú sekciu obchodu', ?, ?, ?) ON CONFLICT (dedup_key) DO NOTHING`,
      params: [s.id, s.cid, `manual:site-facts:${s.id}:sale`, title, description, dest, affSale, affSale ? 'affiliate' : 'non_affiliate_intentional', JSON.stringify(['site-facts: akciová sekcia na .sk webe obchodu']), normalize(`${title} ${s.name}`), now, now],
    });
    continue;
  }
  const aff = s.deeplink_template ? buildDeeplink(s.deeplink_template, s.homepage_url!) : s.tracking_url;
  const linkStatus = aff ? 'affiliate' : 'non_affiliate_intentional';
  for (const f of fs) {
    if (stmts.some((x) => x.params[0] === s.id)) break; // one offer per shop is enough; shipping facts come first
    const title = f.kind === 'shipping' ? `Doprava zadarmo pri nákupe od ${String(f.value).replace('.', ',')} €` : f.kind === 'signup' ? `Zľava ${f.value} % ${f.why}` : `${f.upTo ? 'Zľavy až ' : 'Zľavy '}${f.value} % na vybraný tovar`;
    const description = `Podľa webu obchodu: „${f.sentence.slice(0, 160)}“. Podmienky overte priamo u obchodu.`;
    found++;
    console.log(`+ ${s.name}: ${title}  ←  "${f.sentence.slice(0, 120)}"`);
    stmts.push({
      sql: `INSERT INTO offers (market, store_id, source, campaign_id, dedup_key, type, title, description, discount_kind, discount_value, currency, min_order_minor, target_url, affiliate_url, link_status, publish_status, market_status, market_evidence, verify_status, verify_note, search_norm, created_at, updated_at)
            VALUES ('sk', ?, 'manual', ?, ?, 'deal', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'review', 'confirmed', ?, 'unverified', 'Údaj zo stránky obchodu, čaká na kontrolu editora', ?, ?, ?) ON CONFLICT (dedup_key) DO NOTHING`,
      params: [s.id, s.cid, `manual:site-facts:${s.id}:${f.kind}`, title, description, f.kind === 'shipping' ? 'free_shipping' : 'percent', f.kind !== 'shipping' ? f.value * 100 : null, f.kind === 'shipping' ? 'EUR' : null, f.kind === 'shipping' ? Math.round(f.value * 100) : null, s.homepage_url, aff, linkStatus, JSON.stringify(['site-facts: .sk web obchodu, text v slovenčine']), normalize(`${title} ${s.name}`), now, now],
    });
  }
}
if (apply && stmts.length) {
  for (let i = 0; i < stmts.length; i += 50) await db.batch(stmts.slice(i, i + 50));
  await db.run("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now]);
}
if (apply && publish) {
  const pend = await db.all<{ id: number }>(`SELECT id FROM offers WHERE market = 'sk' AND dedup_key LIKE ${joinedNoCode ? "'manual:site-facts:%:signup'" : "'manual:site-facts:%'"} AND publish_status = 'review'`);
  let okN = 0;
  for (const o of pend) if ((await decideOffer(db, o.id, 'publish', true, { actor: 'site-facts', market: 'sk', now })).ok) okN++;
  console.log(`published ${okN}/${pend.length} site-facts offers`);
}
console.log(`${apply ? 'APPLIED' : 'DRY RUN'} ${target}: ${found} facts for review`);
