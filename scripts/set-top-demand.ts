/**
 * Homepage block "Najhľadanejšie obchody" (settings.top_demand_store_ids): SK brands with the largest search demand
 * (Marketing Miner, reports/kuponmat-sk/seo-baseline-2026-10-16.md) in this order. Since 30. 11. 2026 the joined (commission) stores with the highest Ahrefs demand lead (reports/kuponmat-sk/seo-priority-2026-11-30.md); 12. 12. 2026 the GSC striking-distance stores (pos. 5–10, no clicks) follow them. Linked from the homepage so Google crawls them.
 *   tsx scripts/set-top-demand.ts --target production [--apply]
 */
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');
const SLUGS = 'dr-max 4home footshop erikafashion zoohit smarty okfish krasnevone carvertical stylevana notino allegro heliumking myprotein sky-showtime manutea olivie kare eobuv autodoc bezednamiska sinsay sizeer emp vidaxl superzoo diablochairs datacomp panta-rhei svetkadernictva nejlevnejsipneu kidero megaknihy istores puzzleyou new-balance ironaesthetics d-sport alza decathlon about-you temu jysk zalando reserved bistro etabletka nay grizly hebe ikea mobelix answear gymbeam brain-market bonprix douglas dm-drogerie benu-lekaren pilulka planeo fann vilgain remixshop aliexpress shein booking bolt wolt'.split(' ');
const db = openTarget(target);
const rows = await db.all<{ id: number; slug: string }>(`SELECT id, slug FROM stores WHERE market = 'sk' AND status = 'published' AND slug IN (${SLUGS.map(() => '?').join(',')})`, SLUGS);
const ids = SLUGS.map((s) => rows.find((r) => r.slug === s)?.id).filter((x): x is number => !!x);
console.log(`${ids.length}/${SLUGS.length} stores`, SLUGS.filter((s) => !rows.find((r) => r.slug === s)).join(' ') || '');
if (apply) {
  const now = Math.floor(Date.now() / 1000);
  await db.run("INSERT INTO settings (market, key, value, updated_at) VALUES ('sk', 'top_demand_store_ids', ?, ?) ON CONFLICT (market, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at", [JSON.stringify(ids), now]);
  await db.run("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now]);
  console.log('APPLIED');
}
