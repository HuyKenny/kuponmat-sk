// 410 Gone for removed pages of the static kuponmat.sk (wrangler.static.jsonc).
// The production Worker is otherwise assets-only; this script runs ONLY for the paths listed in
// assets.run_worker_first there (keep both lists in sync), so normal traffic never invokes it (Free plan: 0 $).
// Brand opt-outs: src/lib/core/blocked.ts. Mixit asked on 2026-12-22 not to be listed at all.
const GONE = ['/obchod/mixit', '/go/s/mixit'];

const BODY = `<!doctype html><html lang="sk"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Stránka bola odstránená | Kuponmat.sk</title></head>
<body style="font-family:system-ui,sans-serif;max-width:40rem;margin:4rem auto;padding:0 1rem">
<h1>Stránka bola odstránená</h1><p>Tento obsah už na Kuponmat.sk nie je dostupný.</p><p><a href="/">Prejsť na úvodnú stránku</a></p>
</body></html>`;

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname.replace(/\/+$/, '');
    if (GONE.some((p) => path === p || path.startsWith(p + '/'))) {
      return new Response(request.method === 'HEAD' ? null : BODY, {
        status: 410,
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=86400', 'x-robots-tag': 'noindex' },
      });
    }
    return env.ASSETS.fetch(request);
  },
};
