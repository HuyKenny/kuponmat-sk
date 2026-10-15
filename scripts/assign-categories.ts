/**
 * Suggests store categories from network data (CJ program category in offers.raw_json, store/campaign names) for
 * stores that have NO category yet. Editors can change them in the admin; existing assignments are never touched.
 *
 *   tsx scripts/assign-categories.ts --target staging            dry run (prints the plan)
 *   tsx scripts/assign-categories.ts --target staging --apply
 */
import { openTarget, parseTarget } from './lib/target';
import { normalize } from '../src/lib/core/text';

const target = parseTarget(process.argv.slice(2));
const apply = process.argv.includes('--apply');
// keyword (normalised, no diacritics) → SK category slug; first match wins
const RULES: Array<[RegExp, string]> = [
  [/lekaren|pharm|drug|zdravi|vitamin|supplement|doplnk/, 'lekaren-a-zdravie'],
  [/obuv|shoe|footwear|tenisk|sneaker|skinners/, 'obuv'],
  [/kvet|flower|roses|darcek|gift/, 'kvety-a-darceky'],
  [/kozmet|cosmetic|beauty|parfum|perfume|\bskin\b|vlas|hair/, 'kozmetika-zdravie-vyziva'],
  [/vyziva|nutri|protein|fitness|superpotrav|organic|bio\b/, 'zdrava-vyziva-a-superpotraviny'],
  [/jeans|apparel|clothing|fashion|moda|oblec|wrangler|footshop/, 'panska-a-damska-moda'],
  [/bielizen|lingerie|dessous|pradlo/, 'spodna-bielizen'],
  [/hodink|sperk|jewel|watch|bags|kabelk|accessor/, 'doplnky-hodinky-a-sperky'],
  [/pneu|tire|tyre|auto|moto|car\b/, 'auto-moto'],
  [/travel|vacation|cestov|zajazd|hotel|daka|austria|tour|flight|letenk/, 'cestovanie-a-ubytovanie'],
  [/kniha|book|albatros|film|hry|game/, 'knihy-filmy-a-hry'],
  [/elektro|electronic|computer|phone|mobil|tipa|tech/, 'elektronika-a-spotrebice'],
  [/home|garden|dom\b|zahrad|furniture|nabytok|byvan|kuchyn|kitchen/, 'dom-a-zahrada'],
  [/kava|coffee|gourmet|caj|tea\b|vino|wine|deli/, 'vina-kava-a-delikatesy'],
  [/potravin|food|grocery/, 'potraviny-a-napoje'],
  [/obal|packag|office|kancel|papier/, 'kancelaria-a-papiernictvo'],
  [/sport|outdoor|bike|bicyk|run/, 'sport-a-vybavenie'],
  [/det|kid|child|hrack|toy|baby/, 'detsky-tovar-a-hracky'],
  [/zviera|pet\b|pets|chovat/, 'chovatelske-potreby'],
  [/erot|sex|vimax|erecta/, 'eroticky-tovar'],
  [/course|kurz|language|jazyk|council|sluzb|service/, 'sluzby'],
];

async function main() {
  const db = openTarget(target);
  const stores = await db.all<{ id: number; name: string; slug: string; domain: string | null; cj: string | null }>(
    `SELECT s.id, s.name, s.slug, s.domain,
      (SELECT GROUP_CONCAT(DISTINCT json_extract(o.raw_json, '$.category')) FROM offers o WHERE o.store_id = s.id AND o.network_id = 'cj') AS cj
     FROM stores s WHERE s.market = 'sk' AND NOT EXISTS (SELECT 1 FROM store_categories sc WHERE sc.store_id = s.id)
       AND (s.status = 'published' OR EXISTS (SELECT 1 FROM offers o WHERE o.store_id = s.id AND o.publish_status IN ('published', 'review')))`,
  );
  const cats = new Map((await db.all<{ id: number; slug: string }>("SELECT id, slug FROM categories WHERE market = 'sk'")).map((c) => [c.slug, c.id]));
  const stmts: Array<{ sql: string; params: Array<number | string> }> = [];
  let unmatched = 0;
  for (const st of stores) {
    const hay = normalize(`${st.cj ?? ''} ${st.name} ${st.domain ?? ''} ${st.slug}`);
    const rule = RULES.find(([re]) => re.test(hay));
    if (!rule || !cats.has(rule[1])) {
      unmatched++;
      console.log(`  ?  ${st.name} (${st.cj ?? 'no network category'}) → editor`);
      continue;
    }
    console.log(`  ✓  ${st.name} → ${rule[1]}`);
    stmts.push({ sql: 'INSERT OR IGNORE INTO store_categories (store_id, category_id) VALUES (?, ?)', params: [st.id, cats.get(rule[1])!] });
  }
  if (apply && stmts.length) {
    stmts.push({ sql: "INSERT INTO audit_log (at, actor, action, entity, entity_id, market, diff_json) VALUES (?, 'assign-categories', 'bulk', 'store_categories', '', 'sk', ?)", params: [Math.floor(Date.now() / 1000), JSON.stringify({ assigned: stmts.length })] });
    stmts.push({ sql: "UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT) WHERE market = 'sk' AND key = 'data_version'", params: [] });
    await db.batch(stmts);
  }
  console.log(`${apply ? 'APPLIED' : 'DRY RUN'}: ${stmts.length} stores assigned, ${unmatched} left for the editor`);
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
