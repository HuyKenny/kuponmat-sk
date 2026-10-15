# Nasazení

## Prostředí
| | local | staging | production |
|---|---|---|---|
| Web Worker | `wrangler dev` (miniflare) | `kuponmat-sk-staging` → `https://kuponmat-sk-staging.huy-kenny.workers.dev` | `kuponmat-sk` → `https://kuponmat.sk` (custom domain) — **živě od 15. 10. 2026** |
| Import Worker | (CLI dry-run) | `kuponmat-sk-import-staging`, cron `*/30 * * * *` | `kuponmat-sk-import`, cron `*/30 * * * *` |
| D1 | `.wrangler/state` (testovací data) | `kuponmat-sk-staging` (701a77f3-…) | `kuponmat-sk-production` |
| R2 | lokální | `kuponmat-sk-media-staging` | `kuponmat-sk-media` |
| Přístup | bez Access (bypass jen local) | **celý host za Cloudflare Access** (Kenny e-maily + servisní token pro kontroly), `noindex`, robots `Disallow: /` | Access jen `/admin`, `/api/admin` |
| Konfigurace | `wrangler.jsonc` top-level | `env.staging` | `env.production` |

Přístupy a ID: `~/ai/credentials/.kuponmat-sk-credentials.env` (600). Wrangler používá globální klíč z `.cloudflare-credentials.env`
(token pixuvo nemá práva na R2).

## Lokální spuštění
```bash
cd ~/ai/apps/kuponmat-sk
pnpm install
pnpm db:migrate:local && pnpm db:seed:local     # testovací data jen z fixtures (označená TEST)
pnpm build
pnpm preview -- --port 8791 --var ADMIN_DEV_BYPASS:1   # web + admin bez Access (jen ENVIRONMENT=local)
```

## Staging
```bash
pnpm deploy:staging -- --secrets   # první nasazení / změna tajemství
pnpm deploy:staging                # běžné nasazení
```
Skript `scripts/deploy.ts`: (1) export D1 do `backups/` (2) migrace (3) secrets přes stdin, nikdy se nevypisují
(4) import Worker (5) build s `CLOUDFLARE_ENV=staging`, kontrola tajemství v buildu, deploy webu (6) smoke test:
anonymně 302 na Access, se servisním tokenem 200.

Ruční operace na stagingu přes servisní token: `python3 scripts/staging-admin.py import ehub-sk cj-sk …`.

## Produkce — spuštěno 15. 10. 2026
Spuštěno skriptem `KSK_PRODUCTION_APPROVED=yes bash scripts/launch-production.sh` (idempotentní). DNS záloha před spuštěním:
`~/ai/backups/kuponmat-sk/dns-*.json` (smazány jen parkovací A/AAAA WEDOS na apexu; www → apex 301 přes Redirect Rule;
wildcard `*.kuponmat.sk` dál míří na parkování). Běžné nasazení: `KSK_PRODUCTION_APPROVED=yes npx tsx scripts/deploy.ts --env production`.
Po změně DNS může malina chvíli cachovat NXDOMAIN — kontrolovat přes `curl --resolve kuponmat.sk:443:<CF IP>`.

### Původní checklist spuštění (proveden)
1. `wrangler d1 create kuponmat-sk-production --location weur` → ID do `wrangler.jsonc` a `workers/import/wrangler.jsonc`.
2. `wrangler r2 bucket create kuponmat-sk-media`.
3. Access aplikace pro `kuponmat.sk/admin` a `kuponmat.sk/api/admin` (stejná politika), AUD → `ACCESS_AUD_PRODUCTION`.
4. Vygenerovat `CSRF_SECRET_PRODUCTION`, `IP_HASH_SALT_PRODUCTION`, `IMPORT_SHARED_SECRET_PRODUCTION` do credentials.
5. `KSK_PRODUCTION_APPROVED=yes npx tsx scripts/deploy.ts --env production --secrets`
6. Migrace dat ze stagingu (`pnpm backup` + `pnpm restore --target production`) nebo čistý import + `migrate:wp --target production --apply --logos`.
7. DNS: custom domain vytvoří Worker route; zóna kuponmat.sk teď ukazuje na parkovací stránku WEDOS — přepnutí je změna produkce.
8. Kontrola před spuštěním: [OPERATIONS.md](OPERATIONS.md#kontrola-pred-spustenim).

## Návrat k předchozí verzi
- Web: `npx wrangler rollback --name kuponmat-sk-staging` (nebo `wrangler deployments list` + `wrangler rollback <id>`).
- Import: `npx wrangler rollback --name kuponmat-sk-import-staging`.
- Data: D1 Time Travel `npx wrangler d1 time-travel restore kuponmat-sk-staging --timestamp=<ISO>` nebo SQL záloha
  z `backups/` / JSON export z adminu (`pnpm restore`). Migrace jsou jen přidávající — starší kód funguje s novějším schématem.
