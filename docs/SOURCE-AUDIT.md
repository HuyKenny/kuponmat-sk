# Audit zdroje — kuponmat.cz (stav 15. 10. 2026)

Audit sloužil jako podklad pro přestavbu. Český web se **jen četl** (soubory v workspace, veřejné REST GET,
veřejné stránky v prohlížeči). Nic na něm nebylo změněno — viz `pnpm verify:cz-untouched` a [TEST-REPORT.md](TEST-REPORT.md).

## Kde co je (skutečný stav prostředí)

| Podklad | Umístění | Poznámka |
|---|---|---|
| Child téma „Ústřižek“ (zdroj pravdy designu i logiky) | `~/ai/weby/kuponmat/redesign-v2/couponis-child/` | živé od 11. 10. 2026; `functions.php` 240 kB, `includes/*.php`, `style.css` 88 kB, `js/km-ux.js` 21 kB |
| README redesignu | `~/ai/weby/kuponmat/redesign-v2/README.md` | deploy přes `scripts/kuponmat/km-theme-sync.py` |
| Logo, favicony, font | `couponis-child/assets/`, `favicon.*`, `fonts/bricolage-km.woff2`; varianty `redesign-v2/logo/` | převzato 1:1 |
| Právní texty | `redesign-v2/legal/*.html` | převzato jako podklad, přeloženo a upraveno pro SK |
| Rodičovské téma Couponis + plugin `couponis-demo` | **není lokálně** | modal `#showCode`, tabulka `couponis_coupon_data`, AJAX našeptávač, out-link — chování rekonstruováno z child kódu a živého webu |
| Databáze | WEDOS MySQL (prefix `r9n9_`) | **žádný dump lokálně**; nečetla se (nebylo potřeba) |
| Import kupónů | Google Apps Script (Sheet, mimo git) → WP All Import (6 jobů) | zálohy skriptů `~/ai/backups/kuponmat-appsscript/` |
| Skripty | `~/ai/scripts/kuponmat/` (131 souborů) | sítě, logo, obsah, letáky, kasina |
| Runbook | `~/ai/reports/KUPONMAT_RUNBOOK.md` (6 432 řádků) | historie rozhodnutí |
| Loga obchodů | `~/ai/backups/kuponmat-logos-pred-trim-2026-10-12/` (1 254 souborů) | použita pro SK značky (59 nahráno do R2 stagingu) |
| Přístupy | `~/ai/credentials/.kuponmat-credentials.env`, `.affial-credentials.env` | jen čtení hodnot skripty, nikdy nevypsány |

**Rozdíl lokálně × živě:** lokální child téma odpovídá živému webu (nasazeno 13.–14. 10.). Rodičovské téma a DB
nejsou lokálně, proto šablony, které je volají (modal, výpis kupónů z `couponis_coupon_data`), byly ověřeny na živém webu
(screenshoty `docs/screenshots/*-cz-*`). Mobilní verze CZ webu vrací automatizovanému prohlížeči 403 (Cloudflare) —
mobilní srovnání proto jen z CSS a lokálních screenshotů SK.

## Typy stránek CZ → SK

| kuponmat.cz | Šablona | kuponmat.sk |
|---|---|---|
| `/` | `front-page.php` | `/` (`src/pages/index.astro`) |
| `/shop/{slug}/` (+`/page/N/` noindex) | `taxonomy-coupon-store.php` | `/obchod/{slug}/` (bez stránkování — SK obchody mají desítky ponúk) |
| `/kupony/{kat}/` | `taxonomy-coupon-category.php` | `/kupony/{kat}/?strana=N` |
| `/kupon/{slug}/` → 301 na obchod | `single-coupon.php` | neexistuje (ponuka je kotva `#kupon-{id}` na stránce obchodu) |
| `/obchody/`, `/obchody/pismeno/{x}/`, `?kategorie=`, `?strana=` | `page-tpl_stores_alt.php` | `/obchody/`, `/obchody/pismeno/{x}/`, `?kategoria=`, `?strana=` |
| `/slevove-kupony/?typ=` | `page-tpl_coupons.php` | `/zlavove-kupony/?typ=kod|zlava` |
| `/kategorie/` | `page-tpl_categories.php` | `/kategorie/` |
| `/hledani/?keyword=` | `page-tpl_search.php` | `/hladat/?q=` (noindex) |
| `/blog/`, `/{post}/`, archivy | `home.php`, `single.php`, `archive.php` | `/blog/`, `/{slug}/`, `/blog/rubrika/{slug}/` |
| `/letaky/`, `/letaky/{řetězec}/`, `/letak/{slug}/` | `page-tpl_letaky.php`, `taxonomy-km_letak_obchod.php`, `single-km_letak.php` | stejné cesty |
| `/akce/`, `/akce/{produkt}/` | `page-tpl_akce.php` | `/akcie/`, `/akcie/{produkt}/` |
| `/black-friday/` | `page-tpl_blackfriday.php` | `/black-friday/` |
| `/doprava-zdarma/` | `page-tpl_doprava.php` | `/doprava-zadarmo/` |
| `/nejlepsi-slevy/` | `page-tpl_best.php` | `/najlepsie-zlavy/` |
| `/kontakty/`, `/vseobecne-podminky/`, `/zasady-ochrany-osobnich-udaju/` | `page-kontakty.php`, `page-tpl_legal.php` | `/kontakt/`, `/obchodne-podmienky/`, `/ochrana-osobnych-udajov/` |
| 404, 503 (db-error.php) | `404.php` | `src/pages/404.astro` (DB výpadek → chybová stránka Workeru) |
| `/rozcestnik-obchodu.xml`, `/rozcestnik-letaku.xml` + Rank Math sitemapy | `functions.php`, `letaky.php` | `/sitemap.xml` (index), `/sitemap-pages.xml`, `/sitemap-stores.xml`, `/sitemap-content.xml` |

## Datový model CZ (z kódu)

- CPT `coupon`, taxonomie `coupon-store`, `coupon-category`, `coupon-tag`; meta `coupon_code`, `coupon_affiliate`, `coupon_url`, `coupon_spec_link`, `_km_sd_id` (kasino).
- Typ a konec platnosti v `{prefix}couponis_coupon_data` (`expire` unix, 99999999999 = bez konce; `ctype` 1 kód / 2 tisk / 3 sleva; `exclusive`, `used`).
- Term meta obchodu: `store_image`, `store_url`, `store_rich_description`, `store_location`, `km_store_bucket`, `km_store_kind`, `_km_unique_desc`, `_km_seo_title`, `km_faq_extra`.
- Letáky: CPT `km_letak` + taxonomie `km_letak_obchod`, soubory mimo knihovnu médií.
- Prokliky: tabulka `km_clicks` (čas, kupón, obchod, síť, typ, referrer, GA cookie).

SK model odděluje to, co CZ míchá: značka × obchod, kampaň × obchod, data z feedu × ruční úpravy (`locked_fields`),
publikace × schválení × SK trh × ověření kódu. Viz [ARCHITECTURE.md](ARCHITECTURE.md).

## Zjištěné problémy CZ, kterým se SK vyhýbá

- „Ověřeno {datum}“ na CZ znamená poslední sync feedu, ne test kódu → SK „Overené“ jen po ručním overení (pole `verify_status`).
- Intro obchodu na CZ slibuje „ověřené slevové kódy“ → SK text bez tohoto tvrzení.
- CZ ukládá do `km_clicks` referrer a GA cookie → SK jen denní součty bez identifikátorů.
- CZ sitemap/robots řeší Rank Math; SK generuje sitemapu z publikovaných dat s pravdivým `lastmod`.
- Detekce sítí: `go.dognet.com` chyběl do 9. 9. 2026 (213 obchodů bez atribuce) → SK regresní test.

## Nalezené funkce
Úplný seznam s mapováním na SK je v [FEATURE-PARITY.md](FEATURE-PARITY.md).
