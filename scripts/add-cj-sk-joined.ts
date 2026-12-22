/**
 * CJ advertisers we are JOINED with (kuponmat.sk PID) whose link-search returns links to a Slovak storefront (7. 11. 2026 audit:
 * tmp/cj-joined-sk-links.json). The CJ catalog import only picks advertisers with ".sk"/"SK" in the name, so these were missing or
 * stuck in review with their .cz homepage. For each: pick a joined text link to the SK host (deep linking allowed → deeplink template),
 * upsert the campaign (external_id = advertiser id, approved), attach to the existing SK store (by domain/slug) or create it,
 * switch homepage to the SK storefront, lock homepage/domain against the catalog import and publish.
 *   tsx scripts/add-cj-sk-joined.ts --target production [--apply] [--only 7174533]
 */
import { readFileSync } from 'node:fs';
import { blockedBrand } from '../src/lib/core/blocked';
import { normalize, slugify } from '../src/lib/core/text';
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');
const env = Object.fromEntries(['.kuponmat-credentials.env', '.kuponmat-sk-credentials.env'].flatMap((f) => readFileSync(`/home/kenny/ai/credentials/${f}`, 'utf8').split('\n')).map((l) => /^([A-Z0-9_]+)=(.*)$/.exec(l.trim())).filter((m): m is RegExpExecArray => !!m).map((m) => [m[1]!, m[2]!.replace(/^["']|["']$/g, '')]));

// [advertiser id, store name, SK homepage, category slug for new stores, existing slug]
const LIST: Array<[string, string, string, string | null, string | null]> = [
  ['6065245', 'Dopplershop', 'https://www.dopplershop.sk/', null, 'dopplershop'],
  ['5584046', 'Lanotte', 'https://lanotte.cz/sk/', null, 'lanotte'],
  ['6002445', 'Svet plodov', 'https://www.svetplodu.sk/', null, 'svet-plodu'],
  ['7443558', '2sport', 'https://www.2sport.sk/', null, '2sport'],
  ['5417788', 'Veselý drak', 'https://www.vesely-drak.sk/', null, 'vesely-drak'],
  ['7787127', 'Musclesupplements', 'https://musclesupplements.sk/', null, 'musclesupplements'],
  ['5300173', 'Pneuboss', 'https://www.pneuboss.sk/', null, 'pneuboss'],
  ['5316217', 'Kabea', 'https://www.kabea.sk/', null, 'kabea'],
  ['7133039', 'Byrokko World', 'https://www.byrokko.com/slovakia/', null, 'byrokko-world'],
  ['7022611', 'Refundio', 'https://www.refundio.sk/', null, 'refundio'],
  ['5260576', 'Bibelot', 'https://bibelot.sk/', null, 'activa-cz-bibelot'],
  ['5744714', 'EZshop', 'https://www.ezshop.sk/', null, 'ezshop'],
  ['5321357', 'Grada', 'https://www.grada.sk/', null, 'grada'],
  ['7859657', 'Jan Nowak', 'https://jannowak.com/sk/', null, 'jan-nowak'],
  ['6215286', 'E-sportshop', 'https://www.e-sportshop.sk/', null, 'e-sportshop'],
  ['6846973', 'Zepter Live100', 'https://live100.sk/', null, 'zepter-live100'],
  ['6867972', 'Zapakuj', 'https://www.zapakuj.sk/', null, 'zapakuj'],
  ['5780936', 'Horsefeathers', 'https://www.horsefeathers.sk/', 'panska-a-damska-moda', null],
  ['5957450', 'Elisdesign', 'https://www.elisdesign.sk/', 'nabytok-a-byvanie', null],
  ['5079004', 'Bagalio', 'https://bagalio.sk/', 'doplnky-hodinky-a-sperky', null],
  ['5177969', 'Sportisimo', 'https://www.sportisimo.sk/', 'sport-a-vybavenie', null],
  ['6358042', 'Sanitino', 'https://www.sanitino.sk/', 'dom-a-zahrada', null],
  ['5421525', 'Najlacnejšie knihy', 'https://www.najlacnejsie-knihy.sk/', 'knihy-filmy-a-hry', null],
  ['6796197', 'Warsaw Sneaker Store', 'https://warsawsneakerstore.com/sk', 'obuv', null],
  ['6260137', 'The Streets', 'https://www.thestreets.sk/', 'obuv', null],
  ['6976980', 'Dormeo', 'https://www.dormeo.sk/', null, 'dormeo'],
  ['7424533', 'Bruderland', 'https://www.bruderland.sk/', 'detsky-tovar-a-hracky', null],
  ['4917328', 'D-SPORT', 'https://www.dsport.sk/', 'obuv', null],
  ['5217822', 'Decoronline', 'https://www.decoronline.sk/', 'nabytok-a-byvanie', null],
  ['6100840', 'eSky', 'https://www.esky.sk/', 'cestovanie-a-ubytovanie', null],
  ['5889034', 'vidaXL', 'https://www.vidaxl.sk/', 'dom-a-zahrada', null],
  ['5938081', 'Trenírkáreň', 'https://www.trenirkaren.sk/', 'panska-a-damska-moda', null],
  ['6404612', 'Swimaholic', 'https://www.swimaholic.sk/', 'sport-a-vybavenie', null],
  ['6203294', 'Tvrdené sklá', 'https://tvrdeneskla.eu/', 'telefony-tablety-a-foto', null],
  ['7643241', 'Puella', 'https://www.puellavone.sk/', 'kozmetika-zdravie-vyziva', null],
  ['7174533', 'Dedoles', 'https://www.dedoles.sk/', 'panska-a-damska-moda', 'dedoles'], // Dedoles Europe: SK text link 15909263 (no deep linking)
];
const host = (u: string) => new URL(u).host.replace(/^www[0-9]?\./, '');

async function skLink(adv: string, skHost: string): Promise<{ click: string; deep: boolean; dest: string } | null> {
  const p = new URLSearchParams({ 'website-id': env.CJ_WEBSITE_ID_SK!, 'advertiser-ids': adv, 'records-per-page': '100' });
  const x = await (await fetch(`https://link-search.api.cj.com/v2/link-search?${p}`, { headers: { authorization: `Bearer ${env.CJ_API_KEY}` } })).text();
  const links = [...x.matchAll(/<link>([\s\S]*?)<\/link>/g)].map((m) => {
    const g = (t: string) => new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(m[1]!)?.[1]?.trim() ?? '';
    return { click: g('clickUrl').replace(/&amp;/g, '&'), deep: g('allow-deep-linking') === 'true', dest: g('destination').replace(/&amp;/g, '&'), type: g('link-type'), rel: g('relationship-status') };
  });
  const ok = links.filter((l) => l.rel === 'joined' && l.click && l.dest && (() => { try { return host(l.dest) === skHost; } catch { return false; } })());
  ok.sort((a, b) => Number(b.deep) - Number(a.deep) || Number(b.type === 'Text Link') - Number(a.type === 'Text Link') || a.dest.length - b.dest.length);
  return ok[0] ?? null;
}

const db = openTarget(target);
const now = Math.floor(Date.now() / 1000);
const cats = new Map((await db.all<{ id: number; slug: string }>("SELECT id, slug FROM categories WHERE market = 'sk'")).map((c) => [c.slug, c.id]));
let done = 0;
// --only <advertiserId>[,<id>…]: handle just those advertisers (new joins) instead of re-upserting the whole list
const only = argv.includes('--only') ? new Set((argv[argv.indexOf('--only') + 1] ?? '').split(',')) : null;
for (const [adv, name, home, cat, slug] of LIST) {
  if (only && !only.has(adv)) continue;
  if (blockedBrand(name, home, slug)) { console.log(`✗ ${name}: brand opted out (src/lib/core/blocked.ts)`); continue; }
  const skHost = host(home);
  const link = await skLink(adv, skHost);
  await new Promise((r) => setTimeout(r, 500));
  if (!link) { console.log(`! ${name}: no joined link to ${skHost} — skipped`); continue; }
  let st = await db.first<{ id: number; slug: string; status: string; locked_fields: string | null }>(
    `SELECT id, slug, status, locked_fields FROM stores WHERE market = 'sk' AND (slug = ? OR domain = ? OR domain = ?) ORDER BY slug = ? DESC LIMIT 1`, [slug ?? slugify(name), skHost, `www.${skHost}`, slug ?? slugify(name)]);
  console.log(`${apply ? '+' : '·'} ${name.padEnd(22)} ${st ? `${st.slug} (${st.status})` : 'NEW'} → ${home} | ${link.deep ? 'deeplink' : 'fixed link'} ${link.dest.slice(0, 50)}`);
  if (!apply) continue;
  if (!st) {
    const key = skHost.replace(/\.[a-z]{2,4}$/, '').split('.').pop() ?? skHost;
    await db.run('INSERT OR IGNORE INTO brands (name, slug, root_domain, created_at, updated_at) VALUES (?,?,?,?,?)', [name, slugify(key), key, now, now]);
    await db.run("INSERT INTO stores (market, brand_id, slug, name, domain, homepage_url, kind, status, search_norm, created_at, updated_at, published_at) VALUES ('sk', (SELECT id FROM brands WHERE root_domain = ?), ?, ?, ?, ?, 'eshop', 'review', ?, ?, ?, NULL) ON CONFLICT (market, slug) DO NOTHING", [key, slugify(name), name, skHost, home, normalize(name), now, now]);
    st = (await db.first<{ id: number; slug: string; status: string; locked_fields: string | null }>("SELECT id, slug, status, locked_fields FROM stores WHERE market = 'sk' AND slug = ?", [slugify(name)]))!;
    if (cat && cats.has(cat)) await db.run('INSERT OR IGNORE INTO store_categories (store_id, category_id) VALUES (?, ?)', [st.id, cats.get(cat)!]);
  }
  const tpl = link.deep ? `${link.click.split('?')[0]}?url={url}` : null;
  const track = link.deep ? `${link.click.split('?')[0]}?url=${encodeURIComponent(home)}` : link.click;
  await db.run(
    "INSERT INTO campaigns (network_id, account_id, market, external_id, name, web_url, country, approval_status, coupon_allowed, store_id, tracking_url, deeplink_template, priority, fetched_at, updated_at) VALUES ('cj', 2, 'sk', ?, ?, ?, 'SK', 'approved', 'unknown', ?, ?, ?, 5, ?, ?) ON CONFLICT (network_id, account_id, market, external_id) DO UPDATE SET store_id = excluded.store_id, tracking_url = excluded.tracking_url, deeplink_template = excluded.deeplink_template, web_url = excluded.web_url, country = 'SK', approval_status = 'approved', updated_at = excluded.updated_at",
    [adv, name, home, st.id, track, tpl, now, now],
  );
  const camp = (await db.first<{ id: number }>("SELECT id FROM campaigns WHERE network_id = 'cj' AND market = 'sk' AND external_id = ?", [adv]))!.id;
  const locked = new Set<string>(JSON.parse(st.locked_fields || '[]') as string[]);
  for (const f of ['homepage_url', 'domain', 'status', 'name']) locked.add(f);
  await db.run("UPDATE stores SET name = ?, homepage_url = ?, domain = ?, preferred_campaign_id = ?, status = 'published', published_at = COALESCE(published_at, ?), locked_fields = ?, search_norm = ?, updated_at = ? WHERE id = ?",
    [name, home, skHost, camp, now, JSON.stringify([...locked]), normalize(name), now, st.id]);
  await db.run("INSERT INTO audit_log (at, actor, action, entity, entity_id, market, diff_json) VALUES (?, 'add-cj-sk-joined', 'store.publish', 'stores', ?, 'sk', ?)", [now, String(st.id), JSON.stringify({ status: [st.status, 'published'], cj_advertiser: adv, sk_link: link.dest })]);
  done++;
}
if (apply && done) await db.run("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now]);
console.log(`${apply ? 'APPLIED' : 'DRY RUN'} ${apply ? done : LIST.length}`);
