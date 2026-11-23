# Kuponmat.sk

Slovenská verze Kuponmatu — zľavové kódy a kupóny pro slovenské e-shopy. Přestavba konceptu kuponmat.cz (WordPress)
do **Astro 7 + Cloudflare Workers + D1 + R2**, design „Ústřižek“ převzatý 1:1. Český web zůstává beze změny a SK web
na něm nezávisí.

**Stav (15. 10. 2026):** **ŽIVĚ na https://kuponmat.sk** (spuštěno se souhlasem Kennyho, `scripts/launch-production.sh`).
Staging za Cloudflare Access: `https://kuponmat-sk-staging.huy-kenny.workers.dev`. Otevřené body: [docs/BLOCKERS.md](docs/BLOCKERS.md).

**Od 23. 11. 2026 statický web (Cloudflare Free plan):** produkce `kuponmat-sk` je Worker **jen se statickými assety** (žádný skript,
žádné D1/R2 při požadavku). `scripts/static/build.sh` exportuje produkční D1, lokálně pustí importy (`run-imports.ts`), změněné řádky
pošle zpět do D1 (`d1-diff.py`, bez `import_errors`), SSR aplikaci spustí lokálně (`wrangler dev`, env `render`) a `freeze.py` ji
uloží do `dist-static/` (stránky, `/api/index.json` pro hledání, `/api/offer/{id}.json` pro okno s kódem, `/go/` jako `_redirects`
302 + HTML záložka, `/media/` z cache/živého webu/R2). Nasazení `wrangler deploy -c wrangler.static.jsonc`, kontrola `smoke.py`.
Denně v GitHub Actions (`.github/workflows/static.yml`, 06:15 SEČ po letácích z Maliny); rychlá cesta pro opravy = ruční běh s `mode: quick`.
Potřebuje GitHub secrets: `CLOUDFLARE_API_TOKEN` (`scripts/static/cf-token.py`) a síťové klíče (`scripts/static/set-secrets.sh`).
D1 `kuponmat-sk-production` zůstává zdrojem dat (Malina do ní zapisuje letáky), web ji při požadavku nečte. Admin `/admin/` v produkci
není — data se mění skripty v `scripts/`. Import Worker `kuponmat-sk-import` a jeho cron jsou smazané; `scripts/launch-production.sh`
a SSR prostředí `production` ve `wrangler.jsonc` už nenasazovat (vrátilo by SSR s CPU nad limitem Free).

## Rychlý start
```bash
pnpm install
pnpm db:migrate:local && pnpm db:seed:local   # lokální D1 + testovací data z fixtures (označené TEST)
pnpm build && pnpm preview -- --port 8791 --var ADMIN_DEV_BYPASS:1
# web http://localhost:8791/  ·  admin http://localhost:8791/admin/ (bypass jen v ENVIRONMENT=local)
```

## Příkazy
| | |
|---|---|
| `pnpm check` / `pnpm lint` / `pnpm test` | typy, lint, unit + integrační testy |
| `pnpm test:e2e:setup && pnpm test:e2e` | Playwright (desktop + mobil, produkční guard) |
| `pnpm verify:secrets` / `pnpm verify:cz-untouched` | tajemství v buildu / český projekt nezměněn |
| `pnpm deploy:staging [-- --secrets]` | záloha D1, migrace, oba Workery, smoke test |
| `pnpm migrate:wp [-- --target staging --apply --logos]` | kategorie + značky + loga z CZ podkladů (výchozí dry-run) |
| `pnpm backup -- --env staging` / `pnpm restore -- --target local --file x.json` | záloha / obnova |
| `python3 scripts/staging-admin.py import cj-sk …` | ruční import na stagingu přes servisní token Access |

## Struktura
```
src/pages/          veřejné stránky (Astro SSR), /go, /api, /admin, sitemapy, robots
src/components/     komponenty se stejnými třídami jako CZ (km-*)
src/lib/core/       čistá logika: text, data/časová pásma, peníze, SK trh, affiliate, sanitizer
src/lib/import/     engine + adaptéry sítí (eHUB, CJ, AffiliatePort, Affial, Dognet)
src/lib/server/     D1 read model, Access JWT, CSRF, cache, prokliky
src/lib/admin/      deklarativní entity, ukládání se zámky/auditem, upload, záloha
workers/import/     samostatný import Worker (cron + ruční běh přes service binding)
migrations/         D1 schéma + referenční data + obsahové stránky
scripts/            deploy, migrace z WP, seed, záloha/obnova, měření, vizuální srovnání, kontroly
tests/              unit, integrační (node:sqlite), e2e (Playwright), anonymizované fixtures sítí
docs/               audit, parita, design, architektura, integrace, nasazení, provoz, testy, blokátory
```

## Dokumentace
[SOURCE-AUDIT](docs/SOURCE-AUDIT.md) · [FEATURE-PARITY](docs/FEATURE-PARITY.md) · [DESIGN-REFERENCE](docs/DESIGN-REFERENCE.md) ·
[ARCHITECTURE](docs/ARCHITECTURE.md) · [AFFILIATE-INTEGRATIONS](docs/AFFILIATE-INTEGRATIONS.md) · [DEPLOYMENT](docs/DEPLOYMENT.md) ·
[OPERATIONS](docs/OPERATIONS.md) · [TEST-REPORT](docs/TEST-REPORT.md) · [BLOCKERS](docs/BLOCKERS.md)

## Tajemství
Nikdy v gitu ani v klientském kódu. Hodnoty: `~/ai/credentials/.kuponmat-sk-credentials.env` (+ sdílené `.kuponmat-credentials.env`,
`.affial-credentials.env`, `.cloudflare-credentials.env`); ve Workerech jako secrets (`wrangler secret bulk` ze stdin).
Lokálně `.dev.vars` (gitignored). Příklad bez hodnot: `.dev.vars.example`.
