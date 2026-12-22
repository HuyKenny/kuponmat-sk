/**
 * Affial partner sheet ("Slevové kupóny Affial.com", the same manual code table kuponmat.cz uses) → Slovak codes.
 * The sheet id lives in credentials/.affial-credentials.env (AFFIAL_SHEET_ID), never in the repo.
 * Only rows that are clearly for Slovakia are taken: campaign host *.sk, a "SK:" code prefix, or a continuation row
 * (blank campaign) under such a campaign. Czech rows (.cz, "CZ:", Kč) are ignored. Codes are copied literally.
 * Conditions are re-worded in Slovak from the few facts in the sheet (min. order, exclusions); nothing else is added.
 * For a store that already has the code from the XML feed the existing offer is enriched and published;
 * otherwise a manual code offer is created. Stores that are not published are only reported.
 *   tsx scripts/import-affial-sheet.ts --target production [--apply]
 */
import { readFileSync } from 'node:fs';
import { decideOffer } from '../src/lib/admin/save';
import { parseFeedDate } from '../src/lib/core/dates';
import { parseMinOrderEur } from '../src/lib/core/money';
import { blockedBrand } from '../src/lib/core/blocked';
import { normalize } from '../src/lib/core/text';
import { openTarget, parseTarget } from './lib/target';
import { AFFIAL_LINKED } from './lib/affial';

const argv = process.argv.slice(2);
const target = parseTarget(argv);
const apply = argv.includes('--apply');
if (apply && target === 'production' && process.env.KSK_PRODUCTION_APPROVED !== 'yes') throw new Error('production needs KSK_PRODUCTION_APPROVED=yes');
const sheetId = /^AFFIAL_SHEET_ID=(.+)$/m.exec(readFileSync('/home/kenny/ai/credentials/.affial-credentials.env', 'utf8'))?.[1]?.trim();
if (!sheetId) throw new Error('AFFIAL_SHEET_ID missing');

function parseCsv(t: string): string[][] {
  const rows: string[][] = [];
  let r: string[] = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]!;
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { r.push(c); c = ''; }
    else if (ch === '\n') { r.push(c); rows.push(r); r = []; c = ''; }
    else if (ch !== '\r') c += ch;
  }
  if (c || r.length) { r.push(c); rows.push(r); }
  return rows;
}
const key = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '').replace(/\.(cz|sk|com|eu|hu|ro|pl)$/, '').replace(/[^a-z0-9]/g, '');

const res = await fetch(`https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=0`);
if (!res.ok) throw new Error(`sheet HTTP ${res.status}`);
const rows = parseCsv(await res.text()).slice(1);

interface Row { campaign: string; code: string; value: string; note: string }
const picked: Row[] = [];
let camp = '';
for (const r of rows) {
  if (/^XML feed/i.test(r[0] ?? '')) break;
  if ((r[0] ?? '').trim()) camp = r[0]!.trim();
  let code = (r[1] ?? '').trim();
  if (!camp || !code) continue;
  const sk = /^SK:\s*/i.test(code);
  if (/^CZ:/i.test(code)) continue;
  code = code.replace(/^SK:\s*/i, '').trim();
  const note = (r[3] ?? '').trim();
  const skCampaign = /\.sk$/i.test(camp) || /^www\..*\.sk$/i.test(camp) || /^clovecina|lovecina/i.test(normalize(camp)) || sk;
  // .eu/.com campaigns only when the sheet marks the Slovak variant or the campaign is a known SK one in D1 (Remoska, Proerecta.com)
  const known = /^(remoska\.eu|proerecta\.com)$/i.test(camp);
  if (!skCampaign && !known) continue;
  if (/kč|czk/i.test(`${r[2]} ${note}`)) continue;
  picked.push({ campaign: camp, code, value: (r[2] ?? '').trim(), note });
}

function slovakConditions(note: string, min: number | null): string | null {
  const out: string[] = [];
  if (min) out.push(`Platí pri nákupe nad ${min / 100} €.`);
  if (/neplat\w*\s+na\s+produkty\s+ve\s+slev\w*\s+a\s+akci/i.test(note)) out.push('Neplatí na produkty v zľave a akcii.');
  else if (/neplat\w*\s+na\s+ji[zž]\s+slevn[eě]n/i.test(note)) out.push('Neplatí na už zlacnený tovar.');
  if (/krom\w*\s+d[aá]rkov\w*\s+poukaz/i.test(note)) out.push('Platí na všetko okrem darčekových poukazov a príplatkov.');
  if (/1 z[aá]kazn[ií]k.*1x/i.test(note) || /m[oô][zž]e pou[zž]i[tť] len 1x/i.test(note)) out.push('Jeden zákazník môže kód použiť len raz.');
  return out.length ? out.join(' ') : null;
}

const db = openTarget(target);
const now = Math.floor(Date.now() / 1000);
const stores = await db.all<{ id: number; slug: string; name: string; domain: string | null; homepage_url: string | null; status: string }>("SELECT id, slug, name, domain, homepage_url, status FROM stores WHERE market = 'sk'");
const byKey = new Map<string, (typeof stores)[number]>();
for (const s of stores) { byKey.set(key(s.domain ?? ''), s); byKey.set(key(s.slug), s); }
const seen = new Set<string>();
let changed = 0;
for (const p of picked) {
  if (blockedBrand(p.campaign, p.code, p.value, p.note)) { console.log(`✗ ${p.campaign}: brand opted out (src/lib/core/blocked.ts)`); continue; }
  const st = byKey.get(key(p.campaign)) ?? (/lovecina/i.test(normalize(p.campaign)) ? byKey.get('clovecina') : undefined);
  const label = `${p.campaign} ${p.code}`;
  if (!st) { console.log(`✗ ${label}: no store on kuponmat.sk`); continue; }
  if (st.status !== 'published') { console.log(`✗ ${label}: store ${st.slug} is ${st.status}`); continue; }
  const dk = `${st.id}|${p.code.toLowerCase()}`;
  if (seen.has(dk)) continue;
  seen.add(dk);
  const exp = (/\b(\d{1,2}\.\s?\d{1,2}\.\s?\d{4})\b/.exec(p.note + ' ' + p.value)?.[1]) ?? null;
  const ends = exp ? parseFeedDate(exp, 'Europe/Bratislava', true) : null;
  if (ends && ends.ts <= now) { console.log(`✗ ${label}: expired ${exp}`); continue; }
  const min = parseMinOrderEur(`${p.value} ${p.note}`);
  const cond = slovakConditions(p.note, min);
  const pct = /^(\d+(?:[.,]\d+)?)\s*%$/.exec(p.value.replace(/\s/g, ''));
  const eur = /^(\d+(?:[.,]\d+)?)\s*€$/.exec(p.value.replace(/\s/g, ''));
  const kind = pct ? 'percent' : eur ? 'amount' : null;
  const val = pct ? Math.round(Number(pct[1]!.replace(',', '.')) * 100) : eur ? Math.round(Number(eur[1]!.replace(',', '.')) * 100) : null;
  const disp = pct ? `${pct[1]} %` : eur ? `${eur[1]} €` : null;
  const title = disp ? `Zľava ${disp} na ${st.name}` : `Zľavový kód na ${st.name}`;
  const existing = await db.all<{ id: number; publish_status: string; code: string | null; conditions: string | null; campaign_id: number | null }>(
    "SELECT id, publish_status, code, conditions, campaign_id FROM offers WHERE store_id = ? AND type = 'code' AND lower(code) = lower(?)", [st.id, p.code]);
  console.log(`${apply ? '+' : '·'} ${label} → ${st.slug} [${disp ?? '?'}${min ? `, od ${min / 100} €` : ''}${exp ? `, do ${exp}` : ''}] ${existing.length ? `(upgrade ${existing[0]!.publish_status})` : '(new)'}`);
  if (!apply) continue;
  changed++;
  if (existing.length) {
    const o = existing[0]!;
    await db.run('UPDATE offers SET conditions = COALESCE(conditions, ?), min_order_minor = COALESCE(min_order_minor, ?), ends_at = CASE WHEN ends_at IS NULL OR ends_at <= ? THEN ? ELSE ends_at END, ends_date_only = CASE WHEN ends_at IS NULL OR ends_at <= ? THEN ? ELSE ends_date_only END, updated_at = ? WHERE id = ?', [cond, min, now, ends?.ts ?? null, now, ends ? 1 : 0, now, o.id]);
    if (o.publish_status !== 'published') console.log('   ', (await decideOffer(db, o.id, 'publish', true, { actor: 'import-affial-sheet', market: 'sk', now })).ok ? 'published' : 'NOT published');
    continue;
  }
  const c = await db.first<{ id: number; network_id: string; account_id: number; tracking_url: string | null; web_url: string | null }>(
    "SELECT id, network_id, account_id, tracking_url, web_url FROM campaigns WHERE store_id = ? AND market = 'sk' AND tracking_url IS NOT NULL ORDER BY priority DESC LIMIT 1", [st.id]);
  if (!c?.tracking_url) { console.log('    no campaign link, skipped'); continue; }
  const dedup = `manual:affial-sheet:${st.id}:${p.code.toLowerCase()}`;
  // only campaigns in our PAP link list track; the rest link to the shop itself (same rule as unlink-ended-affiliate.ts)
  const linked = AFFIAL_LINKED.includes(st.slug);
  await db.run(
    `INSERT INTO offers (market, store_id, source, network_id, account_id, campaign_id, dedup_key, type, title, conditions, code, discount_kind, discount_value, currency, min_order_minor, ends_at, ends_date_only, source_tz, target_url, affiliate_url, link_status, publish_status, market_status, market_evidence, verify_status, verify_note, search_norm, created_at, updated_at)
     VALUES ('sk', ?, 'manual', ?, ?, ?, ?, 'code', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Europe/Bratislava', ?, ?, ?, 'review', 'confirmed', ?, 'unverified', 'Kód z partnerskej tabuľky Affial; nie je overený na e-shope', ?, ?, ?)
     ON CONFLICT (dedup_key) DO UPDATE SET conditions = excluded.conditions, ends_at = excluded.ends_at, updated_at = excluded.updated_at`,
    [st.id, c.network_id, c.account_id, c.id, dedup, title, cond, p.code, kind, val, eur ? 'EUR' : null, min, ends?.ts ?? null, ends ? 1 : 0, st.homepage_url ?? c.web_url, linked ? c.tracking_url : null, linked ? 'affiliate' : 'non_affiliate_intentional', JSON.stringify(['kód pre slovenskú kampaň z tabuľky Affial']), normalize(`${title} ${p.code} ${st.slug}`), now, now],
  );
  const o = await db.first<{ id: number }>('SELECT id FROM offers WHERE dedup_key = ?', [dedup]);
  if (o) console.log('   ', (await decideOffer(db, o.id, 'publish', true, { actor: 'import-affial-sheet', market: 'sk', now })).ok ? 'published' : 'NOT published');
}
console.log(`${picked.length} SK rows, ${changed} applied`);
