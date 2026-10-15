/**
 * Sitemaps from published data only. lastmod = last real content change (store/offer/article edit),
 * never the request time. Noindex pages (search, filters, pages > 1, expired flyers, thin hubs) are left out.
 */
import { escapeHtml } from '../core/text';
import { letterOf, type Site } from './site';

export interface UrlEntry { loc: string; lastmod?: number | null }

export function urlset(entries: UrlEntry[]): string {
  const body = entries
    .map((e) => `<url><loc>${escapeHtml(e.loc)}</loc>${e.lastmod ? `<lastmod>${new Date(e.lastmod * 1000).toISOString().slice(0, 10)}</lastmod>` : ''}</url>`)
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</urlset>\n`;
}

export function sitemapIndex(locs: Array<{ loc: string; lastmod: number | null }>): string {
  const body = locs.map((l) => `<sitemap><loc>${escapeHtml(l.loc)}</loc>${l.lastmod ? `<lastmod>${new Date(l.lastmod * 1000).toISOString().slice(0, 10)}</lastmod>` : ''}</sitemap>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</sitemapindex>\n`;
}

export async function storeEntries(s: Site): Promise<UrlEntry[]> {
  const rows = await s.db.all<{ slug: string; t: number }>(
    `SELECT s.slug, MAX(s.updated_at, COALESCE((SELECT MAX(o.updated_at) FROM offers o WHERE o.store_id = s.id AND o.publish_status = 'published'), 0)) AS t
     FROM stores s WHERE s.market = ? AND s.status = 'published' AND s.kind != 'casino' ORDER BY s.slug`,
    [s.market],
  );
  return rows.map((r) => ({ loc: `${s.siteUrl}/obchod/${r.slug}/`, lastmod: r.t }));
}

export async function pageEntries(s: Site): Promise<UrlEntry[]> {
  const latest = await s.db.first<{ t: number | null }>("SELECT MAX(updated_at) AS t FROM offers WHERE market = ? AND publish_status = 'published'", [s.market]);
  const t = latest?.t ?? null;
  const out: UrlEntry[] = [
    { loc: `${s.siteUrl}/`, lastmod: t },
    { loc: `${s.siteUrl}/zlavove-kupony/`, lastmod: t },
    { loc: `${s.siteUrl}/obchody/`, lastmod: t },
    { loc: `${s.siteUrl}/kategorie/`, lastmod: t },
    { loc: `${s.siteUrl}/black-friday/`, lastmod: t },
  ];
  const cats = await s.db.all<{ slug: string; t: number }>("SELECT slug, updated_at AS t FROM categories WHERE market = ? AND status = 'published' AND hidden = 0", [s.market]);
  for (const c of cats) out.push({ loc: `${s.siteUrl}/kupony/${c.slug}/`, lastmod: Math.max(c.t, t ?? 0) });
  const names = await s.db.all<{ name: string }>("SELECT name FROM stores WHERE market = ? AND status = 'published'", [s.market]);
  for (const l of [...new Set(names.map((n) => letterOf(n.name)))].sort()) out.push({ loc: `${s.siteUrl}/obchody/pismeno/${l === '#' ? '0-9' : l.toLowerCase()}/` });
  const ship = await s.db.first<{ n: number }>("SELECT COUNT(DISTINCT store_id) n FROM offers WHERE market = ? AND publish_status = 'published' AND (discount_kind = 'free_shipping' OR search_norm LIKE '%doprava zadarmo%')", [s.market]);
  if ((ship?.n ?? 0) >= 3) out.push({ loc: `${s.siteUrl}/doprava-zadarmo/`, lastmod: t });
  const best = await s.db.first<{ n: number }>("SELECT COUNT(*) n FROM offers WHERE market = ? AND publish_status = 'published' AND discount_kind = 'percent' AND discount_value BETWEEN 1000 AND 9000", [s.market]);
  if ((best?.n ?? 0) >= 3) out.push({ loc: `${s.siteUrl}/najlepsie-zlavy/`, lastmod: t });
  const pages = await s.db.all<{ slug: string; t: number }>("SELECT slug, updated_at AS t FROM pages WHERE market = ? AND status = 'published' AND noindex = 0", [s.market]);
  for (const p of pages) out.push({ loc: `${s.siteUrl}/${p.slug}/`, lastmod: p.t });
  return out;
}

export async function contentEntries(s: Site): Promise<UrlEntry[]> {
  const today = s.repo.today();
  const out: UrlEntry[] = [];
  const arts = await s.db.all<{ slug: string; t: number }>("SELECT slug, updated_at AS t FROM articles WHERE market = ? AND status = 'published' AND published_at <= ?", [s.market, s.now]);
  if (arts.length) out.push({ loc: `${s.siteUrl}/blog/`, lastmod: Math.max(...arts.map((a) => a.t)) });
  for (const a of arts) out.push({ loc: `${s.siteUrl}/${a.slug}/`, lastmod: a.t });
  const flyers = await s.db.all<{ slug: string; t: number }>("SELECT f.slug, f.updated_at AS t FROM flyers f JOIN flyer_chains c ON c.id = f.chain_id AND c.disabled = 0 WHERE f.market = ? AND f.status = 'published' AND f.valid_to >= ?", [s.market, today]);
  if (flyers.length) out.push({ loc: `${s.siteUrl}/letaky/`, lastmod: Math.max(...flyers.map((f) => f.t)) });
  for (const f of flyers) out.push({ loc: `${s.siteUrl}/letak/${f.slug}/`, lastmod: f.t });
  const chains = await s.db.all<{ slug: string; t: number }>('SELECT slug, updated_at AS t FROM flyer_chains WHERE market = ? AND disabled = 0', [s.market]);
  for (const c of chains) out.push({ loc: `${s.siteUrl}/letaky/${c.slug}/`, lastmod: c.t });
  const products = await s.db.all<{ product_slug: string; n: number; t: number }>("SELECT product_slug, COUNT(*) n, MAX(updated_at) t FROM product_deals WHERE market = ? AND status = 'published' AND valid_to >= ? GROUP BY product_slug HAVING n >= 3", [s.market, today]);
  if (products.length >= 3) out.push({ loc: `${s.siteUrl}/akcie/` });
  for (const p of products) out.push({ loc: `${s.siteUrl}/akcie/${p.product_slug}/`, lastmod: p.t });
  return out;
}
