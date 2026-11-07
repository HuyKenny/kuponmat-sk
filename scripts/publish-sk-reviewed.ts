/**
 * Editor review of 20. 10. 2026: two review shops confirmed to have a real Slovak storefront (read on the sites).
 * Homepage is switched to the SK version, store published (Dognet campaign link applies through the deeplink template).
 *   tsx scripts/publish-sk-reviewed.ts --target production [--apply]
 */
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');
const LIST = [
  { slug: 'mannavita-com', home: 'https://www.mannavita.sk/', domain: 'mannavita.sk', evidence: 'mannavita.sk: slovenský e-shop (lang sk, € ceny)' },
  { slug: 'canatura', home: 'https://www.canatura.com/sk/', domain: 'canatura.com', evidence: 'canatura.com/sk/: slovenská verzia (lang sk, € ceny), Dognet SK kanál schválený (7. 11. 2026)' },
  { slug: 'eshop-hillvital', home: 'https://eshop.hillvital.eu/', domain: 'eshop.hillvital.eu', evidence: 'eshop.hillvital.eu: slovenský e-shop (lang sk, € ceny), Dognet SK kanál schválený (7. 11. 2026)' },
  { slug: 'watchclick-com', home: 'https://watchclick.com/sk/', domain: 'watchclick.com', evidence: 'watchclick.com/sk/: slovenská verzia (lang sk, € ceny)' },
];
const db = openTarget(target);
const now = Math.floor(Date.now() / 1000);
for (const x of LIST) {
  const s = await db.first<{ id: number; status: string }>("SELECT id, status FROM stores WHERE market = 'sk' AND slug = ?", [x.slug]);
  console.log(`${apply ? '+' : '·'} ${x.slug}: ${s?.status} → published (${x.home})`);
  if (!apply || !s || s.status !== 'review') continue;
  await db.run("UPDATE stores SET homepage_url = ?, domain = ?, status = 'published', published_at = COALESCE(published_at, ?), updated_at = ? WHERE id = ?", [x.home, x.domain, now, now, s.id]);
  await db.run("INSERT INTO audit_log (at, actor, action, entity, entity_id, market, diff_json) VALUES (?, 'publish-sk-reviewed', 'store.publish', 'stores', ?, 'sk', ?)", [now, String(s.id), JSON.stringify({ status: ['review', 'published'], evidence: x.evidence })]);
}
if (apply) await db.run("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now]);
