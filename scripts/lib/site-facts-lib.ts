/** Shared by site-facts.ts (find literal offers on a shop's own website) and recheck-site-facts.ts (re-read them later). */
import { isSafeOutboundUrl } from '../../src/lib/core/affiliate';

export const UA = 'Mozilla/5.0 (compatible; KuponmatSK-facts/1.0; +https://kuponmat.sk/)';

export async function get(url: string, hops = 3): Promise<string | null> {
  for (let i = 0; i <= hops; i++) {
    if (!isSafeOutboundUrl(url)) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15_000);
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'sk', accept: 'text/html,text/plain' }, redirect: 'manual', signal: ctrl.signal });
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        url = new URL(res.headers.get('location')!, url).toString();
        continue;
      }
      if (!res.ok || !/text\/(html|plain)/i.test(res.headers.get('content-type') ?? '')) return null;
      return new TextDecoder().decode((await res.arrayBuffer()).slice(0, 600_000));
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

export async function robotsAllows(origin: string): Promise<boolean> {
  const txt = await get(`${origin}/robots.txt`);
  if (!txt) return true;
  let star = false;
  for (const line of txt.split(/\r?\n/)) {
    const l = line.replace(/#.*/, '').trim();
    if (/^user-agent:/i.test(l)) star = /:\s*\*$/.test(l);
    else if (star && /^disallow:\s*\/\s*$/i.test(l)) return false;
  }
  return true;
}

export const text = (html: string) => html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&euro;/g, '€').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

export type Fact = { kind: 'shipping' | 'percent' | 'signup'; sentence: string; value: number; upTo?: boolean; why?: string };
export function facts(t: string): Fact[] {
  const out: Fact[] = [];
  const ship = /(doprava|dopravné|poštovné|doručenie)[^.!?|]{0,30}?(zadarmo|zdarma|bezplatn\w+)[^.!?|]{0,25}?(od|nad|pri nákupe nad|pri objednávke nad)\s+(\d{1,4}(?:[.,]\d{1,2})?)\s*(€|eur)/i.exec(t) ?? /(zadarmo|zdarma)[^.!?|]{0,40}?(od|nad)\s+(\d{1,4}(?:[.,]\d{1,2})?)\s*(€|eur)/i.exec(t);
  if (ship) {
    const nums = ship.filter((p) => p && /^\d/.test(p));
    const v = Number(nums[0]!.replace(',', '.'));
    if (v >= 10 && v <= 500) out.push({ kind: 'shipping', sentence: ship[0].trim(), value: v });
  }
  const pct = /(zľav\w*|výpredaj\w*)[^.!?|]{0,25}?(až\s+do|až|do)?\s*-?(\d{1,2})\s?%/i.exec(t);
  // only "až X %" banners: a bare "Zľava 5 %" is usually one product or a registration bonus
  if (pct && /až|do/i.test(pct[2] ?? '')) {
    const v = Number(pct[3]);
    if (v >= 10 && v <= 80) out.push({ kind: 'percent', sentence: pct[0].trim(), value: v, upTo: /až|do/i.test(pct[2] ?? '') });
  }
  // public sign-up discount: a percentage tied to newsletter / registration / first order in one sentence
  const SIGN = /(newslett\w*|odber\w* noviniek|registráci\w*|registrova\w*|prv(?:ý|ú|ého|ej|om)\s+(?:nákup\w*|objednáv\w*))/i;
  const su = new RegExp(`[^.!?|]{0,60}?(\\d{1,2})\\s?%[^.!?|]{0,60}?${SIGN.source}|${SIGN.source}[^.!?|]{0,60}?(\\d{1,2})\\s?%`, 'i').exec(t);
  if (su) {
    const v = Number(su[1] ?? su[4]);
    const w = (su[2] ?? su[3] ?? '').toLowerCase();
    if (v >= 3 && v <= 50) out.push({ kind: 'signup', sentence: su[0].trim(), value: v, why: /newslett|odber/.test(w) ? 'za odber newslettera' : /registr/.test(w) ? 'za registráciu' : 'na prvý nákup' });
  }
  return out;
}

const decodeEnt = (x: string) => x.replace(/&amp;/g, '&').replace(/&#0*38;/g, '&');
export function anchors(html: string, base: string): Array<{ url: string; label: string }> {
  const host = new URL(base).host;
  const out: Array<{ url: string; label: string }> = [];
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    try {
      const u = new URL(decodeEnt(m[1]!), base);
      if (u.host === host && /^https?:$/.test(u.protocol) && u.pathname.length > 1) out.push({ url: u.toString(), label: text(m[2]!).slice(0, 60) });
    } catch {
      /* skip */
    }
  }
  return out;
}
export const SHIP_PAGE = /(doprav|dodani|dodanie|platb|poštovn|postovn)/i;
export const SALE_PAGE = /(akci[ae]|akcie|výpredaj|vypredaj|zľav|zlav|outlet|black-?friday|sale|clearance)/i;
