/**
 * Re-reads the shop websites behind published `manual:site-facts:*` offers (free-shipping threshold, "zľavy až X %",
 * sign-up discount, sale section). These offers have no end date, so without a re-check a changed threshold or a finished
 * sale would stay on the site for months.
 *   same value found again  → keep, fetched_at = now, note "znova nájdené {date}"   (no "verified" claim — it is a re-read)
 *   different value found   → title / value updated from the shop's current sentence (unless the editor locked the title)
 *   not found any more      → publish_status = 'hidden' (page was readable, the fact is gone)
 *   page not readable       → left alone, listed in the report (bot wall, robots.txt, timeout)
 * Same politeness as site-facts.ts: robots.txt, ≥ 1 s between requests, no bot-wall bypassing.
 *   tsx scripts/recheck-site-facts.ts --target production [--apply] [--only slug,slug] [--except slug,slug] [--report file.md]
 */
import { writeFileSync } from 'node:fs';
import { normalize } from '../src/lib/core/text';
import { anchors, type Fact, facts, get, robotsAllows, SHIP_PAGE, text } from './lib/site-facts-lib';
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
const only = argv.includes('--only') ? new Set(argv[argv.indexOf('--only') + 1]!.split(',')) : null;
const except = argv.includes('--except') ? new Set(argv[argv.indexOf('--except') + 1]!.split(',')) : new Set<string>();
const reportPath = argv.includes('--report') ? argv[argv.indexOf('--report') + 1] : null;
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');

type Row = {
  id: number; dedup_key: string; title: string; discount_value: number | null; min_order_minor: number | null; target_url: string | null;
  locked_fields: string; slug: string; name: string; homepage_url: string | null;
};
const db = openTarget(target);
const now = Math.floor(Date.now() / 1000);
const date = new Date().toISOString().slice(0, 10).split('-').reverse().join('. ').replace(/^0|(?<= )0/g, '');
const rows = (await db.all<Row>(
  `SELECT o.id, o.dedup_key, o.title, o.discount_value, o.min_order_minor, o.target_url, o.locked_fields, s.slug, s.name, s.homepage_url
   FROM offers o JOIN stores s ON s.id = o.store_id
   WHERE o.market = 'sk' AND o.publish_status = 'published' AND o.dedup_key LIKE 'manual:site-facts:%' AND s.homepage_url IS NOT NULL
   ORDER BY s.id, o.id`,
)).filter((r) => (!only || only.has(r.slug)) && !except.has(r.slug));

const sleep = () => new Promise((r) => setTimeout(r, 1000));
const pageCache = new Map<string, string | null>();
async function page(url: string): Promise<string | null> {
  if (!pageCache.has(url)) {
    await sleep();
    pageCache.set(url, await get(url));
  }
  return pageCache.get(url)!;
}
const robotsCache = new Map<string, boolean>();
async function allowed(url: string): Promise<boolean> {
  const origin = new URL(url).origin;
  if (!robotsCache.has(origin)) robotsCache.set(origin, await robotsAllows(origin));
  return robotsCache.get(origin)!;
}

const titleOf = (f: Fact) =>
  f.kind === 'shipping' ? `Doprava zadarmo pri nákupe od ${String(f.value).replace('.', ',')} €` : f.kind === 'signup' ? `Zľava ${f.value} % ${f.why}` : `${f.upTo ? 'Zľavy až ' : 'Zľavy '}${f.value} % na vybraný tovar`;
function stillStated(texts: string[], kind: string, v: number): boolean {
  if (!v) return false;
  const num = String(v).replace('.', '[.,]');
  const re = kind === 'shipping' ? new RegExp(`(?<![\\d.,])${num}(?:[.,]0{1,2})?\\s?(€|eur)`, 'i') : new RegExp(`(až|do)\\s*-?${num}\\s?%`, 'i');
  const ctx = kind === 'shipping' ? /doprav|zadarmo|zdarma|poštovn/i : kind === 'signup' ? /newslett|registr|prv/i : /zľav|zlav|výpredaj|vypredaj/i;
  return texts.some((t) => re.test(t) && ctx.test(t));
}
const oldValue = (r: Row, kind: string) => (kind === 'shipping' ? (r.min_order_minor ?? 0) / 100 : (r.discount_value ?? 0) / 100);

const same: string[] = [];
const changed: string[] = [];
const gone: string[] = [];
const unreadable: string[] = [];
const stmts: Array<{ sql: string; params: Array<string | number | null> }> = [];

for (const r of rows) {
  const kind = r.dedup_key.split(':')[3]!;
  const label = `${r.name} (/obchod/${r.slug}/) · ${r.title}`;
  let home: string | null = null;
  try {
    home = (await allowed(r.homepage_url!)) ? await page(r.homepage_url!) : null;
  } catch {
    home = null;
  }
  // a JS-only shell has almost no text: absence of the fact there proves nothing
  if (!home || text(home).length < 1500) {
    unreadable.push(label);
    continue;
  }
  if (kind === 'sale') {
    const ok = r.target_url ? (await page(r.target_url)) !== null : false;
    if (ok) {
      same.push(label);
      stmts.push({ sql: "UPDATE offers SET fetched_at = ?, verify_note = ? WHERE id = ?", params: [now, `Akciová sekcia obchodu, znova otvorená ${date}`, r.id] });
    } else {
      gone.push(`${label} — sekcia ${r.target_url ?? '?'} už neodpovedá`);
      stmts.push({ sql: "UPDATE offers SET publish_status = 'hidden', updated_at = ?, verify_note = ? WHERE id = ?", params: [now, `Akciová sekcia už neodpovedá (kontrola ${date})`, r.id] });
    }
    continue;
  }
  const texts = [text(home)];
  let f = facts(texts[0]!).find((x) => x.kind === kind);
  if (kind === 'shipping') {
    // the threshold often lives on the shop's shipping page — same 2nd chance as site-facts.ts
    for (const l of anchors(home, r.homepage_url!).filter((l) => SHIP_PAGE.test(l.url) || SHIP_PAGE.test(l.label)).slice(0, 2)) {
      if (f && stillStated(texts, kind, oldValue(r, kind))) break;
      const ph = await page(l.url);
      if (!ph) continue;
      texts.push(text(ph));
      f ??= facts(texts.at(-1)!).find((x) => x.kind === kind);
    }
  }
  // the stored value is still on the site in other words ("Nakúp ešte za 39 € a máš dopravu zadarmo") or next to a narrower promo
  // ("doprava zdarma na Eucerin nad 18 €") — keep it rather than hide or rewrite on a pattern miss
  if (stillStated(texts, kind, oldValue(r, kind))) {
    same.push(label);
    stmts.push({ sql: "UPDATE offers SET fetched_at = ?, verify_note = ? WHERE id = ?", params: [now, `Údaj zo stránky obchodu, znova nájdený ${date}`, r.id] });
    continue;
  }
  if (!f) {
    gone.push(label);
    stmts.push({ sql: "UPDATE offers SET publish_status = 'hidden', updated_at = ?, verify_note = ? WHERE id = ?", params: [now, `Na webe obchodu už nenájdené (kontrola ${date})`, r.id] });
    continue;
  }
  const nt = titleOf(f);
  if (Math.abs(f.value - oldValue(r, kind)) < 0.01 && nt === r.title) {
    same.push(label);
    stmts.push({ sql: "UPDATE offers SET fetched_at = ?, verify_note = ? WHERE id = ?", params: [now, `Údaj zo stránky obchodu, znova nájdený ${date}`, r.id] });
    continue;
  }
  if ((JSON.parse(r.locked_fields || '[]') as string[]).includes('title')) {
    changed.push(`${label} → web teraz: „${f.sentence.slice(0, 100)}“ (titulok zamknutý editorom — nemenené)`);
    continue;
  }
  changed.push(`${label} → ${nt}  ←  „${f.sentence.slice(0, 100)}“`);
  stmts.push({
    sql: `UPDATE offers SET title = ?, description = ?, discount_value = ?, min_order_minor = ?, search_norm = ?, fetched_at = ?, updated_at = ?, verify_note = ? WHERE id = ?`,
    params: [
      nt, `Podľa webu obchodu: „${f.sentence.slice(0, 160)}“. Podmienky overte priamo u obchodu.`,
      kind === 'shipping' ? null : f.value * 100, kind === 'shipping' ? Math.round(f.value * 100) : null,
      normalize(`${nt} ${r.name}`), now, now, `Údaj zo stránky obchodu, zmenený ${date}`, r.id,
    ],
  });
}

const lines = [
  `# Re-check of site-facts offers — ${date} (${target})`, '',
  `Checked ${rows.length}: same ${same.length}, changed ${changed.length}, gone → hidden ${gone.length}, not readable ${unreadable.length}.`, '',
  `## Changed (${changed.length})`, ...changed.map((x) => `- ${x}`), '',
  `## Gone from the shop's website → hidden (${gone.length})`, ...gone.map((x) => `- ${x}`), '',
  `## Not readable — left as is (${unreadable.length})`, ...unreadable.map((x) => `- ${x}`), '',
];
console.log(lines.join('\n'));
if (reportPath) writeFileSync(reportPath, lines.join('\n'));
if (apply && stmts.length) {
  for (let i = 0; i < stmts.length; i += 50) await db.batch(stmts.slice(i, i + 50));
  await db.run("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now]);
}
console.log(`${apply ? 'APPLIED' : 'DRY RUN'} ${target}: ${stmts.length} updates`);
