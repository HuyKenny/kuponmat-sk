/**
 * Editorial pass over the review queue (7. 11. 2026): publish offers whose landing page is the shop's Slovak site (.sk host or /sk/ path)
 * and whose content is a real deal. Czech/English/Polish titles are translated literally into Slovak (numbers unchanged) and the title
 * is locked against the next import. Everything else stays in review (CZ/PL/RO/HU landing pages, codes without a stated value,
 * shops that forbid coupon sites, adult supplements).
 *   tsx scripts/review-pass-2026-11.ts --target production [--apply]
 */
import { decideOffer } from '../src/lib/admin/save';
import { normalize } from '../src/lib/core/text';
import { openTarget, parseTarget } from './lib/target';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');
// id → new Slovak title (null = keep the network title, already Slovak)
const PASS: Array<[number, string | null]> = [
  [153, 'Outlet adidas – zľavnený tovar'],
  [711, null], [144, null], [177, null], [754, null], [176, null],
  [651, 'Najväčšia zľava tohto roka – 20 % na všetko'],
  [500, null], [667, null],
  [450, 'Expondo outlet – tovar z druhej ruky so zľavou'],
  [662, 'Black Friday výpredaj až 70 %'],
  [173, null], [175, null],
  [72, 'Zľava 8 % na všetky produkty okrem zľavnených'],
  [726, 'Black Friday zľavy až 70 %'],
  [765, 'Pri kúpe 2 kusov zľava 20 %, 3 kusov 30 %, 4 kusov 40 %'],
  [180, null], [777, null], [174, null], [117, null], [182, null],
  [713, 'Zľava 20 % na obálky'],
  [91, null], [730, null],
  [774, 'Black Weekend: -30 % na vybrané produkty'],
  [178, null], [179, null], [491, 'Doprava zadarmo pri nákupe nad 60 €'], [731, null],
];
const db = openTarget(target);
const now = Math.floor(Date.now() / 1000);
let ok = 0;
for (const [id, title] of PASS) {
  const o = await db.first<{ title: string; target_url: string | null; publish_status: string; locked_fields: string; slug: string }>(
    "SELECT o.title, o.target_url, o.publish_status, o.locked_fields, s.slug FROM offers o JOIN stores s ON s.id = o.store_id WHERE o.id = ?", [id]);
  if (!o || o.publish_status !== 'review') { console.log(`- ${id}: ${o?.publish_status ?? 'missing'}, skipped`); continue; }
  const host = o.target_url ? new URL(o.target_url).host + new URL(o.target_url).pathname : '';
  if (!/\.sk(\/|$)|\/sk(\/|$)|lovemosh\.eu|diablochairs\.com\/sk/.test(host)) { console.log(`- ${id}: not a Slovak landing page (${host}), skipped`); continue; }
  console.log(`${apply ? '+' : '·'} ${o.slug}: ${title ?? o.title}`);
  if (!apply) continue;
  if (title) {
    const locked = new Set<string>(JSON.parse(o.locked_fields || '[]') as string[]);
    locked.add('title');
    await db.run('UPDATE offers SET title = ?, search_norm = ?, locked_fields = ?, updated_at = ? WHERE id = ?', [title, normalize(`${title} ${o.slug}`), JSON.stringify([...locked]), now, id]);
  }
  const r = await decideOffer(db, id, 'publish', true, { actor: 'review-pass-2026-11', market: 'sk', now });
  if (r.ok) ok++;
  else console.log(`   NOT published: ${r.error}`);
}
console.log(`${apply ? 'PUBLISHED' : 'DRY RUN'} ${apply ? ok : PASS.length}`);
