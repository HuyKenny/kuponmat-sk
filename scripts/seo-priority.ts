/**
 * Which store pages matter most for money: joins D1 (approved campaign = we earn, live offers/codes, text length) with the Ahrefs content-gap
 * rows (search volume of the store's brand queries that competitors win) and Search Console (28 d, page x query).
 * Tier 1 = joined + Ahrefs volume >= 1000; Tier 2 = joined + (volume 300-999 or >= 30 GSC impressions); Tier 3 = the other joined stores.
 * Not-joined stores with volume are listed separately (traffic, no commission).
 *   tsx scripts/seo-priority.ts --target production [--report /home/kenny/ai/reports/kuponmat-sk/seo-priority-2026-11-30.md]
 * Inputs: reports/kuponmat-sk/ahrefs-gap-2026-11-30.json, reports/kuponmat-sk/gsc-store-pages-2026-11-30.json (both written by the SEO session).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { normalize } from '../src/lib/core/text';
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const reportPath = argv.includes('--report') ? argv[argv.indexOf('--report') + 1]! : null;
const R = '/home/kenny/ai/reports/kuponmat-sk';
const gap = JSON.parse(readFileSync(`${R}/ahrefs-gap-2026-11-30.json`, 'utf8')).rows as Array<{ keyword: string; volume: number; best_pos: number; best_domain: string; best_url: string }>;
const gsc = JSON.parse(readFileSync(`${R}/gsc-store-pages-2026-11-30.json`, 'utf8')).rows as Array<{ page: string; query: string; clicks: number; impressions: number; position: number }>;

const key = (s: string) => normalize(s).replace(/[^a-z0-9]/g, '');
const db = openTarget(target);
const stores = await db.all<{ id: number; slug: string; name: string; domain: string | null; nets: string | null; live: number; codes: number; review: number; txt: number }>(
  `SELECT s.id, s.slug, s.name, s.domain,
     (SELECT group_concat(DISTINCT c.network_id) FROM campaigns c WHERE c.store_id = s.id AND c.approval_status = 'approved') AS nets,
     (SELECT COUNT(*) FROM offers o WHERE o.store_id = s.id AND o.publish_status = 'published' AND (o.ends_at IS NULL OR o.ends_at > strftime('%s','now'))) AS live,
     (SELECT COUNT(*) FROM offers o WHERE o.store_id = s.id AND o.publish_status = 'published' AND o.code IS NOT NULL AND o.code != '') AS codes,
     (SELECT COUNT(*) FROM offers o WHERE o.store_id = s.id AND o.publish_status = 'review') AS review,
     length(COALESCE(s.description_html, '')) AS txt
   FROM stores s WHERE s.market = 'sk' AND s.status = 'published'`,
);
const keys = new Map<string, (typeof stores)[number]>();
for (const s of stores) for (const k of [key(s.slug.replace(/-sk$/, '')), key((s.domain ?? '').split('.')[0] ?? ''), key(s.name.replace(/\.(sk|cz|com|eu)$/i, ''))]) if (k.length >= 4 && !keys.has(k)) keys.set(k, s);
const vol = new Map<string, { v: number; q: string[]; comp: string }>();
for (const g of gap) {
  const n = key(g.keyword);
  const hit = [...keys.keys()].filter((k) => n.includes(k)).sort((a, b) => b.length - a.length)[0];
  if (!hit) continue;
  const s = keys.get(hit)!;
  const e = vol.get(s.slug) ?? { v: 0, q: [], comp: `${g.best_domain} (${g.best_pos})` };
  e.v += g.volume; e.q.push(g.keyword); vol.set(s.slug, e);
}
const g28 = new Map<string, { imp: number; clk: number; posW: number }>();
for (const r of gsc) {
  const slug = r.page.split('/obchod/')[1]?.replace(/\/$/, '') ?? '';
  const e = g28.get(slug) ?? { imp: 0, clk: 0, posW: 0 };
  e.imp += r.impressions; e.clk += r.clicks; e.posW += r.position * r.impressions; g28.set(slug, e);
}
type Row = { s: (typeof stores)[number]; v: number; imp: number; clk: number; pos: number; tier: number };
const rows: Row[] = stores.map((s) => {
  const v = vol.get(s.slug)?.v ?? 0; const g = g28.get(s.slug);
  const joined = !!s.nets;
  const tier = !joined ? 0 : v >= 1000 ? 1 : v >= 300 || (g?.imp ?? 0) >= 30 ? 2 : 3;
  return { s, v, imp: g?.imp ?? 0, clk: g?.clk ?? 0, pos: g ? g.posW / g.imp : 0, tier };
});
const line = (r: Row) => `| ${r.s.slug} | ${r.s.nets ?? '—'} | ${r.v || ''} | ${r.imp ? `${Math.round(r.imp)} / ${r.clk} / ${r.pos.toFixed(1)}` : ''} | ${r.s.live} | ${r.s.codes} | ${r.s.review} | ${r.s.txt} | ${(vol.get(r.s.slug)?.q ?? []).slice(0, 3).join(', ')} |`;
const head = '| obchod | síť | Ahrefs obj. | GSC zobr. / kliky / poz. | živé | kódy | review | text | dotazy |\n|---|---|---|---|---|---|---|---|---|';
const out: string[] = [`# SEO priorita obchodů (${new Date().toISOString().slice(0, 10)})`, '', `Joined = schválená kampaň (provize). Tier 1 = joined + objem ≥ 1 000; Tier 2 = joined + objem 300–999 nebo ≥ 30 zobrazení v GSC; Tier 3 = ostatní joined.`, ''];
for (const [t, title] of [[1, 'Tier 1'], [2, 'Tier 2']] as const) {
  const list = rows.filter((r) => r.tier === t).sort((a, b) => b.v - a.v || b.imp - a.imp);
  out.push(`## ${title} (${list.length})`, head, ...list.map(line), '');
}
const nj = rows.filter((r) => r.tier === 0 && r.v >= 1000).sort((a, b) => b.v - a.v);
out.push(`## Bez provize, ale s hledaností ≥ 1 000 (${nj.length}) — jen návštěvnost`, head, ...nj.map(line), '');
out.push(`Tier 3: ${rows.filter((r) => r.tier === 3).length} obchodů.`);
console.log(out.join('\n'));
if (reportPath) writeFileSync(reportPath, out.join('\n') + '\n');
