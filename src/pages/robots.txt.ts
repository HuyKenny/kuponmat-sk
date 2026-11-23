/** robots.txt — production only allows crawling; staging/local disallow everything (plus noindex headers). */
import type { APIRoute } from 'astro';
import { getEnv, siteUrl } from '../lib/server/env';

export const prerender = false;

export const GET: APIRoute = () => {
  const env = getEnv();
  const body = env.ENVIRONMENT === 'production'
    ? ['User-agent: *', 'Disallow: /admin/', 'Disallow: /api/', 'Disallow: /go/', 'Disallow: /hladat/', 'Disallow: /*?*typ=', 'Disallow: /*?*kategoria=', 'Disallow: /zlavove-kupony/typ/', 'Disallow: /obchody/kategoria/', '', `Sitemap: ${siteUrl(env)}/sitemap.xml`, ''].join('\n')
    : ['User-agent: *', 'Disallow: /', ''].join('\n');
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
};
