# Test report — 15. 10. 2026

Vše spuštěno na malině (RPi 5, aarch64, Node 22.23.1). Výstup posledního úplného běhu: `tmp/test-run.txt` (lokálně).
Rozlišení: **fixture** (bez sítě) · **živé API** · **atribuce** (neověřena nikde).

## Souhrn
| Kontrola | Příkaz | Výsledek |
|---|---|---|
| TypeScript (web + admin + skripty) | `pnpm check` (`astro check`) | 0 chyb, 0 varování |
| TypeScript import Workeru | `tsc -p workers/import/tsconfig.json` | OK |
| Lint | `pnpm lint` | 0 problémů |
| Unit + integrační (node:sqlite se stejnými migracemi jako D1) | `pnpm test` | **54/54** (4 soubory) |
| Produkční build | `pnpm build` (+ `CLOUDFLARE_ENV=staging` v deployi) | OK |
| E2E (Playwright 1.61, Chromium 1228; desktop 1440 + mobil 390) | `pnpm test:e2e:setup && pnpm test:e2e` | **18/18** |
| Přístupnost (axe, WCAG 2 A/AA) | e2e + ruční běh | 0 kritických; 2 „serious“ color-contrast (viz níže) |
| Tajemství v buildu | `pnpm verify:secrets` | 175 souborů × 42 skutečných hodnot + 3 vzory: nic |
| Český projekt nezměněn | `pnpm verify:cz-untouched` | 228/228 souborů beze změny, 0 zápisů na kuponmat.cz v kódu |
| Staging smoke test | `pnpm deploy:staging` | anonymně 302 (Access), servisní token 200 |
| Vizuální srovnání | `scripts/visual-compare.ts` | 8 typů stránek, desktop CZ+SK, mobil SK — `docs/screenshots/` |
| Spotřeba | `scripts/measure.ts` | viz [OPERATIONS.md](OPERATIONS.md#naměřená-spotřeba-staging-15-10-2026-scriptsmeasurets) |

## Povinné scénáře
| # | Scénář | Kde | Výsledek |
|---|---|---|---|
| 1 | Opakovaný import nevytvoří duplicity | `integration/import.test.ts` | ✅ fixture; na stagingu druhý běh živého API: 0 nových |
| 2 | Neúplný import nesmaže platné nabídky (chyba 500, prázdná odpověď, neplatný JSON) | import.test | ✅ fixture |
| 3 | Ruční změna zamčeného pole přežije import | import.test, admin.test | ✅ |
| 4 | Česká nabídka se bez ověření nezveřejní jako slovenská | import.test, unit core, admin.test | ✅ (+ na stagingu 0 publikovaných s jiným než „confirmed“) |
| 5 | Budoucí a skončená nabídka mají správný stav | unit, import.test, e2e | ✅ |
| 6 | Časová pásma a datum bez času | unit core (Prague/UTC/offset/DST) | ✅ |
| 7 | Kód jde zobrazit a zkopírovat (+ fallback bez Clipboard API) | e2e | ✅ |
| 8 | Affiliate URL zachová parametry (kódování, `desturl`, CJ `sid`) | unit, e2e, staging `/go/` | ✅ (proklik se nenásledoval — žádná reálná konverze) |
| 9 | Podstrčená redirect URL je odmítnutá | unit, e2e, staging | ✅ |
| 10 | Admin API odmítne nepřihlášený požadavek | unit access, e2e production-guard, staging (302 Access) | ✅ |
| 11 | Ochranu adminu nelze obejít jiným hostname | e2e production-guard (workers.dev, cizí host → 404) | ✅ |
| 12 | Vyhledávání bez diakritiky | e2e (`zlava`, `zľava`, `ZLAVA`) | ✅ |
| 13 | Sitemap bez konceptů a neexistujících stránek | admin.test, e2e | ✅ |
| 14 | Tajné hodnoty nejsou v klientském buildu | verify-no-secrets | ✅ |
| 15 | Mobilní navigace a modální okna | e2e mobile (menu, bottom sheet, prohlížeč letáku, žádný horizontální scroll) | ✅ |
| 16 | Úprava v adminu se projeví na webu | e2e (formulář → veřejná stránka), admin.test | ✅ (stejný izolát okamžitě, jinak ≤ 30 s) |
| 17 | Obnova zálohy funguje | admin.test (export → prázdná DB → shoda); ruční obnova reálného exportu z adminu (184 řádků) | ✅ — při ručním testu nalezena a opravena chyba (sloupce s číslicí, `r2_key`) |
| 18 | Český projekt nebyl změněn | verify-cz-untouched | ✅ |

## Integrace — co je ověřeno čím
| Síť | Fixture | Živé API (staging, 15. 10.) | Atribuce |
|---|---|---|---|
| eHUB | ✅ | ✅ 180 platných voucherů, 8 SK uloženo | ❌ neověřena |
| CJ | ✅ | ✅ 609 odkazů, 45 publikováno, 37 ke kontrole, 221 staženo jako ne-SK | ❌ (odkaz nese `sid=ksk-…`) |
| AffiliatePort | ✅ | ✅ 75 SK položek (ke kontrole — schválení neznámé) | ❌ |
| Affial | ✅ | ✅ 18 SK položek (ke kontrole) | ❌ |
| Dognet | — | sonda API (login, kanály, kupóny) OK; zdroj vypnutý | ❌ |

## Nalezené a opravené chyby během testování
- Importer: Workers `fetch` nepodporuje `redirect: 'error'` → všechny živé importy padaly („network error“); opraveno + test.
- Seed e2e: `set -o pipefail` + `yes |` ukončil skript před seedem.
- Admin: výběr značky filtroval tabulku bez sloupce `market` (500 na editaci obchodu).
- Admin: `datetime-local` ořezával sekundy → nechtěné zamčení `starts_at/ends_at`.
- Edge cache vracela starou verzi stránky po editaci (paměť `data_version`) → invalidace po zápisu.
- Obnova zálohy přeskakovala sloupce s číslicí v názvu.
- Parser slev bral „Doprava zadarmo od 70 €“ jako slevu 70 €.
- Přístupnost: `role="listbox"` bez `option` u našeptávače.

## Co otestováno NENÍ
- Produkce (není nasazená) — nic není „ověřeno v produkci“.
- Lighthouse/Core Web Vitals neměřeny (žádná čísla neuvádíme).
- Skutečné konverze/provize, postbacky sítí.
- Mobilní screenshot CZ (403 od Cloudflare pro automat).
- Import Dognet z SK kanálu (neexistuje).
- Axe „serious“: (1) dlaždice Black Friday — axe počítá krémové pozadí, ve skutečnosti je tmavá (sekce mimo obrazovku s `content-visibility`), pravděpodobně falešný nález; (2) zešedlý skončený kupón 3,7:1 — záměrné ztlumení převzaté z CZ designu.
