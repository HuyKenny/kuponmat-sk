# Provoz

## Denní chod
- **Importy:** cron import Workeru každých 30 min (UTC) spustí zdroje, kterým uplynul interval (eHUB/CJ/AffiliatePort 6 h, Affial 12 h,
  Dognet vypnutý), max. 2 zdroje a 10 stránek na běh. Přerušený běh pokračuje od checkpointu.
- **Kontrola:** `/admin/kontrola/` — co se nepublikovalo automaticky (nejasný SK trh, neschválená kampaň, český/anglický text,
  zakázané kupónové weby). „Publikovať“ vyžaduje potvrzení SK; rozhodnutí se zamkne proti importu.
- **Schválení kampaní:** `/admin/e/kampane/` — ruční „Schválené“ u AffiliatePort/Affial kampaní, kde víme, že náš účet je přijatý;
  pak se jejich potvrzené SK ponuky publikují samy.
- **Hlasy „nefunguje“:** dashboard ukazuje ponuky s převahou negativních hlasů → otestovat, případně `verify_status = Nefunguje` a skrýt.
- **Úklid:** cron maže denní součty prokliků starší 14 měsíců a běhy importu starší 180 dní.

- **Katalog:** `*-catalog-sk` zdroje běží denně (cron), mění kampaně/obchody/značky a zdroje log; po schválení kampaně v síti se obchod sám zveřejní.
  Loga se stahují ručně po novém katalogu: `pnpm tsx scripts/fetch-logos.ts --target production --apply` (idempotentní, ~3 min).
- **AffiliatePort katalog** ručně z malinny (viz BLOCKERS).
- **Názvy/loga/nabídky (16. 10.):** `scripts/normalize-store-names.ts`, `scripts/fetch-logos.ts`, `scripts/apply-translations.ts` (+ `scripts/data/translations-sk.json`),
  `scripts/restrict-stores.ts` (hazard/erotika/seznamky → skryje), `scripts/site-facts.ts` (doslovné „doprava zadarmo od X €“ / „až X %“ z webu obchodu → **ruční ponuky ve stavu `review`**,
  publikuje je editor v `/admin/kontrola/` po ověření citované věty; 15 položek 16. 10.). **Texty obchodů (16. 10.):** `store-facts.ts` (podklady z webů → `tmp/store-facts/`), texty v `scripts/data/store-texts-sk/`, `validate-store-texts.ts`, `apply-store-texts.ts` (zamyká intro/popis/FAQ/SEO) — 66 obchodů; 9 bez čitelného webu zůstává na generovaném textu (autodielyonline24, autodoc, colorway, dedoma, ecosupplements, electrolux, intelligentlabs, manboxeo, merkury-market, nature-s-finest, new-balance, notino, portu, remixshop, vivantis).
  **Hreflang:** `build-hreflang-pairs.ts` → `export-hreflang-cz.ts` → nasadit mapu na CZ → `verify-hreflang.ts --apply`.
  Všechny mají dry-run jako výchozí, produkce vyžaduje `KSK_PRODUCTION_APPROVED=yes`.

## Záloha a obnova
```bash
pnpm backup -- --env staging                     # SQL export D1 → backups/ (gitignored)
# JSON export: admin → Nastavenia → „Stiahnuť export dát“ (/api/admin/export/)
pnpm restore -- --target local --file backup.json   # obnova do lokální/testovací DB (scénář 17 testován integračně)
```
D1 Time Travel drží 30 dní historie (bod v čase obnovíte příkazem v [DEPLOYMENT.md](DEPLOYMENT.md#návrat-k-předchozí-verzi)).
Obnovu vždy nejdřív do lokální nebo staging DB, ne přímo do produkce.

## Naměřená spotřeba (staging, 15. 10. 2026, `scripts/measure.ts`)
Staging nemá edge cache (celý host je za Access), takže je to **horní odhad na požadavek**:
- 50 požadavků (homepage, 2 obchody, kategorie, adresář, hub, hledání, našeptávač, sitemap, kategorie) →
  **221 dotazů D1, 10 810 přečtených řádků, 0 zápisů**, tj. ~216 řádků a ~4,4 dotazu na stránku.
- CPU Workeru p50 **5,7 ms**, p99 **42 ms** (první požadavek izolátu).
- Latence (malina → staging, medián): homepage 142 ms, obchod ~258 ms, hledání 118 ms, našeptávač 47 ms.
- Import (eHUB+CJ+AP+Affial, 882 položek): CJ potřebuje 7 requestů na API, celé importy desítky sekund wall time;
  zápisy ~1 řádek na novou/změněnou ponuku + 1 na nezměněnou (`fetched_at`).

## Odhad nákladů (ceník ověřen 15. 10. 2026)
Účet už platí Workers Paid (5 $/měs, sdílené se všemi projekty): 10 M požadavků, 30 M CPU-ms, D1 25 mld. čtení,
50 M zápisů, 5 GB; statické soubory zdarma. R2: 10 GB, 1 M zápisů, 10 M čtení/měs zdarma, egress zdarma.

Při 100 000 zobrazeních/měs bez cache: ~22 M čtení D1 (0,1 % zahrnutého), ~0,6 M CPU-ms (2 %), 0,1 M požadavků.
S edge cache v produkci (TTL ≤ 300 s) bude spotřeba nižší. Prokliky = 1 zápis/proklik (denní agregace).
**Placený provoz navíc** by vyžadovaly: miliony zobrazení denně, ruční odstranění edge cache, nebo velký archiv letáků v R2 (> 10 GB).
Pozor: limity D1 a CPU jsou sdílené s hlidamo/pokector (viz paměť „D1 čtení účtu ~2,4 mld./den“) — kuponmat-sk k nim přidá zanedbatelně.

## Kontrola před spuštěním
- [ ] `ENVIRONMENT=production`, `REQUIRE_ACCESS_EVERYWHERE=0`, `ALLOWED_HOSTS=kuponmat.sk`, `workers_dev=false` v `dist/server/wrangler.json`
- [ ] `curl -sI https://kuponmat.sk/ | grep -i x-robots` → nic; `<meta name="robots" content="index, follow…">`; robots.txt bez `Disallow: /`
- [ ] `/admin/` bez přihlášení → Access login (ne 200), `kuponmat-sk.huy-kenny.workers.dev` → neexistuje
- [ ] Žádné testovací záznamy (`SELECT COUNT(*) FROM offers WHERE title LIKE '%TEST%'` = 0, žádný `testovaci-*` leták)
- [ ] Právní texty zkontrolované, kontaktní e-mail funkční
- [ ] `pnpm verify:secrets`, `pnpm verify:cz-untouched`, e2e suite zelená
- [ ] GSC property `kuponmat.sk` + odeslání sitemapy (`/sitemap.xml`)
