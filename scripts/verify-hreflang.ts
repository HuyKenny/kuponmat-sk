/** Verifies both sides of every non-rejected hreflang pair and marks it 'verified_both' (SK then starts emitting it).
 *  CZ page must carry cs-CZ (self) + sk-SK (our URL, absolute, entity-decoded); SK page must return 200 with a self canonical.
 *   tsx scripts/verify-hreflang.ts --target production [--apply] */
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');
const UA = 'MalinaCron/1.0 (kuponmat hreflang overeni)';
const resolveIp = process.env.KSK_RESOLVE; // optional: skip a stale local NXDOMAIN cache by fetching the IP with a Host header

async function page(url: string): Promise<{ status: number; html: string }> {
  try {
    const u = new URL(url);
    const direct = resolveIp && u.hostname === 'kuponmat.sk';
    const res = await fetch(direct ? `https://${resolveIp}${u.pathname}${u.search}` : url, { headers: { 'user-agent': UA, ...(direct ? { host: u.hostname } : {}) }, redirect: 'manual' });
    return { status: res.status, html: res.status === 200 ? await res.text() : '' };
  } catch {
    return { status: 0, html: '' };
  }
}
const links = (html: string) => [...html.matchAll(/<link\b[^>]*rel=["']alternate["'][^>]*hreflang=["']([^"']+)["'][^>]*href=["']([^"']+)["']/gi)].map((m) => [m[1]!, m[2]!.replace(/&#0*58;|&colon;/g, ':').replace(/&amp;/g, '&')] as const);

const db = openTarget(target);
const pairs = await db.all<{ id: number; sk_path: string; cz_url: string; status: string }>("SELECT id, sk_path, cz_url, status FROM hreflang_pairs WHERE market = 'sk' AND status != 'rejected' ORDER BY sk_path");
const now = Math.floor(Date.now() / 1000);
const stmts: Array<{ sql: string; params: Array<string | number> }> = [];
let ok = 0;
for (const p of pairs) {
  const sk = `https://kuponmat.sk${p.sk_path}`;
  const [cz, ksk] = [await page(p.cz_url), await page(sk)];
  const czLinks = links(cz.html);
  const czOk = cz.status === 200 && czLinks.some(([l, h]) => l === 'cs-CZ' && h === p.cz_url) && czLinks.some(([l, h]) => l === 'sk-SK' && h === sk);
  const skOk = ksk.status === 200 && new RegExp(`<link[^>]*rel=["']canonical["'][^>]*href=["']${sk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`, 'i').test(ksk.html);
  const status = czOk && skOk ? 'verified_both' : skOk ? 'verified_sk_only' : 'proposed';
  console.log(`${status.padEnd(16)} ${p.sk_path}  (CZ ${cz.status}${czOk ? ' ✓' : ' ✗'}, SK ${ksk.status}${skOk ? ' ✓' : ' ✗'})`);
  if (czOk && skOk) ok++;
  if (apply && status !== p.status) stmts.push({ sql: 'UPDATE hreflang_pairs SET status = ?, verified_at = ? WHERE id = ?', params: [status, now, p.id] });
  await new Promise((r) => setTimeout(r, 400));
}
if (apply && stmts.length) {
  stmts.push({ sql: "UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", params: [now] });
  await db.batch(stmts);
}
console.log(`${apply ? 'APPLIED' : 'DRY RUN'}: ${ok}/${pairs.length} verified on both sides`);
