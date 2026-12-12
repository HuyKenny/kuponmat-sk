/** Morning digest for kuponmat.sk (plain text): what appeared in the last 24 h and what waits for a decision. */
import { existsSync, readFileSync } from 'node:fs';
import { openTarget, parseTarget } from './lib/target';

const db = openTarget(parseTarget(process.argv.slice(2)));
const nowS = Math.floor(Date.now() / 1000);
const since = nowS - 26 * 3600;
const n = async (sql: string, p: Array<string | number> = []) => (await db.first<{ n: number }>(sql, p))!.n;
const names = async (sql: string, p: Array<string | number> = []) => (await db.all<{ name: string }>(sql, p)).map((r) => r.name);

const newOffers = await n("SELECT COUNT(*) n FROM offers WHERE market = 'sk' AND publish_status = 'published' AND published_at >= ?", [since]);
const newCodes = await n("SELECT COUNT(*) n FROM offers WHERE market = 'sk' AND publish_status = 'published' AND published_at >= ? AND code IS NOT NULL AND code != ''", [since]);
const newStores = await names("SELECT name FROM stores WHERE market = 'sk' AND status = 'published' AND published_at >= ? ORDER BY name LIMIT 15", [since]);
const reviewOffers = await n("SELECT COUNT(*) n FROM offers WHERE market = 'sk' AND publish_status = 'review' AND market_status != 'rejected'");
const reviewStores = await n("SELECT COUNT(*) n FROM stores WHERE market = 'sk' AND status = 'review' AND restricted_reason IS NULL");
const noOffer = await n("SELECT COUNT(*) n FROM stores s WHERE s.market = 'sk' AND s.status = 'published' AND NOT EXISTS (SELECT 1 FROM offers o WHERE o.store_id = s.id AND o.publish_status = 'published' AND (o.ends_at IS NULL OR o.ends_at > ?))", [nowS]);
const total = await n("SELECT COUNT(*) n FROM stores WHERE market = 'sk' AND status = 'published'");
const noText = await n("SELECT COUNT(*) n FROM stores WHERE market = 'sk' AND status = 'published' AND (description_html IS NULL OR description_html = '')");
// affiliate health: joined shops missing from the site or without offers, links that earn nothing / should earn
const joinedHidden = await names("SELECT DISTINCT s.name FROM campaigns c JOIN stores s ON s.id = c.store_id WHERE c.market = 'sk' AND c.approval_status = 'approved' AND s.status = 'review' AND s.restricted_reason IS NULL ORDER BY s.name LIMIT 15");
const joinedNoOffer = await n("SELECT COUNT(*) n FROM stores s WHERE s.market = 'sk' AND s.status = 'published' AND EXISTS (SELECT 1 FROM campaigns c WHERE c.store_id = s.id AND c.approval_status = 'approved') AND NOT EXISTS (SELECT 1 FROM offers o WHERE o.store_id = s.id AND o.publish_status = 'published' AND (o.ends_at IS NULL OR o.ends_at > ?))", [nowS]);
const deadAff = await names("SELECT DISTINCT s.name FROM offers o JOIN stores s ON s.id = o.store_id WHERE o.market = 'sk' AND o.publish_status = 'published' AND o.link_status = 'affiliate' AND s.slug NOT IN ('vimax', 'breastextra', 'kloubus') AND NOT EXISTS (SELECT 1 FROM campaigns c WHERE c.store_id = s.id AND c.approval_status = 'approved') ORDER BY s.name LIMIT 15");
const toRelink = await names("SELECT DISTINCT s.name FROM offers o JOIN stores s ON s.id = o.store_id WHERE o.market = 'sk' AND o.publish_status = 'published' AND o.link_status IN ('non_affiliate_intentional', 'missing') AND o.target_url IS NOT NULL AND EXISTS (SELECT 1 FROM campaigns c WHERE c.store_id = s.id AND c.approval_status = 'approved' AND c.coupon_allowed != 'no' AND (c.tracking_url IS NOT NULL OR c.deeplink_template IS NOT NULL)) ORDER BY s.name LIMIT 15");
// joined stores Google already shows for coupon queries (weekly GSC file) but without a live code: here a real code would win the click
const gscFile = 'tmp/gsc-store-demand.json';
const gsc = existsSync(gscFile) ? (JSON.parse(readFileSync(gscFile, 'utf8')) as Array<{ slug: string; impressions: number; position: number }>) : [];
const noCodeRows = gsc.length
  ? await db.all<{ slug: string; name: string }>(
      `SELECT s.slug, s.name FROM stores s WHERE s.market = 'sk' AND s.status = 'published' AND s.slug IN (${gsc.map(() => '?').join(',')})
         AND EXISTS (SELECT 1 FROM campaigns c WHERE c.store_id = s.id AND c.approval_status = 'approved')
         AND NOT EXISTS (SELECT 1 FROM offers o WHERE o.store_id = s.id AND o.type = 'code' AND o.publish_status = 'published' AND (o.ends_at IS NULL OR o.ends_at > ?))`,
      [...gsc.map((x) => x.slug), nowS],
    )
  : [];
const gscNoCode = gsc.filter((x) => noCodeRows.some((r) => r.slug === x.slug)).slice(0, 10).map((x) => `${noCodeRows.find((r) => r.slug === x.slug)!.name} (${x.impressions}×, poz. ${x.position})`);
const failed = await db.all<{ source_id: string }>("SELECT r.source_id FROM import_runs r WHERE r.id IN (SELECT MAX(id) FROM import_runs WHERE dry_run = 0 GROUP BY source_id) AND r.status IN ('failed', 'aborted')");
console.log(
  [
    '**kuponmat.sk — ranní kontrola**',
    `Nové ponuky za 24 h: **${newOffers}** (z toho s kódem ${newCodes}); nové obchody: ${newStores.length ? newStores.join(', ') : '—'}`,
    `Veřejných obchodů ${total}, z nich bez živé ponuky ${noOffer}, bez dlouhého textu ${noText}`,
    `Čeká na rozhodnutí: ${reviewOffers} ponuk a ${reviewStores} obchodů v kontrole (/admin/kontrola/)`,
    `Joined bez živé ponuky: ${joinedNoOffer}${joinedHidden.length ? `; joined, ale skryté: ${joinedHidden.join(', ')}` : ''}`,
    deadAff.length ? `⚠️ Affiliate odkaz bez schválené kampaně (unlink-ended-affiliate.ts): ${deadAff.join(', ')}` : 'Ukončené programy: odkazy OK',
    toRelink.length ? `⚠️ Schválené, ale čistý odkaz (relink-affiliate.ts): ${toRelink.join(', ')}` : 'Nově schválené: odkazy OK',
    gscNoCode.length ? `Joined, Google je ukazuje na „kód/kupón“, ale chybí kód (síť/obchod): ${gscNoCode.join(', ')}` : '',
    failed.length ? `⚠️ Poslední běh selhal: ${failed.map((f) => f.source_id).join(', ')}` : 'Importy: bez chyb',
  ].filter(Boolean).join('\n'),
);
