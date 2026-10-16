# Matice funkční shody kuponmat.cz → kuponmat.sk

Stavy: **I** = implementováno · **L** = otestováno lokálně (unit/integrační/e2e) · **S** = otestováno na stagingu ·
**P** = ověřeno v produkci (zatím nic — produkce není spuštěná). „Blokátor“ odkazuje na [BLOCKERS.md](BLOCKERS.md).
Cesty CZ jsou relativní k `weby/kuponmat/redesign-v2/couponis-child/` (CT).

## Veřejné stránky a navigace

| Funkce | Kde na CZ | Jak funguje CZ | Jak na SK | Stav | Ověření | Blokátor |
|---|---|---|---|---|---|---|
| Hlavička, logo, menu (horizontálně posuvné na mobilu, schovává se při scrollu) | CT/header.php, km-ux.js `initHeader` | WP menu, JS | `Header.astro`, `km-ux.ts` (stejné pořadí položek) | I L S | e2e `mobile.spec` (nav, bez horizontálního scrollu), screenshoty | — |
| Patička (oblíbené obchody, kategorie, odkazy, affiliate upozornění) | CT/footer.php | | `Footer.astro`, data z D1 | I L S | screenshoty | — |
| Hero: kicker s datem, H1, počty, hledání, „Často hľadané“, 3 ústřižky | front-page.php | počty z transientu | počty `Repo.counts()` z publikovaných dat | I L S | e2e „homepage renders real counts“ | — |
| TOP kupóny (1/obchod) | front-page.php | řazení podle `used` | řazení featured → priorita → koniec (data o použití nemáme) | I L S | screenshot | rozdíl: bez `used` |
| Končí čoskoro (≤ 7 dní, 1/obchod, min. 3) | redesign.php `ending_soon_ids` | | stejné pravidlo | I L S | screenshot | — |
| Obľúbené / najhľadanejšie / novo pridané obchody | front-page.php | ručné zoznamy v kóde | featured/priorita v adminu, `top_demand_store_ids` v nastaveniach | I L S | screenshot | — |
| Najnovšie kupóny (max 2/obchod) | front-page.php | | stejné | I L S | | — |
| Akčné letáky na homepage | front-page.php | | `FlyerTile` | I L | lokálne (staging bez letákov) | SK letáky treba nahrať |
| Rýchle odkazy (najlepšie zľavy, doprava zadarmo, akcie, letáky, BF) | front-page.php | | stejné | I L S | | — |
| Kategórie s počtami, BF dlaždica | front-page.php | | počty platných ponúk | I L S | | — |
| Obchody s aktuálnymi kupónmi (stĺpcový zoznam) | front-page.php | ručné | všetky obchody s platnou ponukou | I L S | | — |
| Abeceda obchodov | front-page.php | | `/obchody/pismeno/{x}/` | I L S | | — |
| Magazín (3 články) | front-page.php | | z tabuľky `articles` | I L | lokálne | obsah blogu |
| SEO blok + FAQ s JSON-LD z jedného poľa | front-page.php | | `Faq.astro` (viditeľný text = JSON-LD) | I L S | | — |
| Stránka obchodu: hlavička, intro, počty, „Aktualizované“, „Navštíviť obchod“ | taxonomy-coupon-store.php | dátum = dnes | dátum = posledná skutočná zmena dát | I L S | screenshot, e2e | — |
| Skupiny kupónov s H2 (≥ 6 ponúk v ≥ 2 skupinách) | redesign.php `coupon_group` | | `groupOffers()` (SK slová) | I L | unit test | — |
| Prázdny obchod (200, nie 404) | | | `km-store-empty` | I L | e2e 404 vs prázdny | — |
| Pripravované ponuky (budúci začiatok) | — (CZ nemá) | | sekcia + tlačidlo „Čoskoro“ | I L | e2e scenár 5 | — |
| Ako kód uplatniť | taxonomy-coupon-store.php | | stejné | I L S | | — |
| Nedávno skončené (14 dní, deduplikácia titulkov) | redesign.php | | `Repo.recentlyEnded()` | I L S | screenshot | — |
| Text obchodu (bespoke) + dátové sekcie | store-content.php | generátor ~1000 slov | ručný HTML z adminu + tabuľka „Prehľad ponúk“ z dát | I L S | | SK texty treba napísať |
| FAQ obchodu | functions.php `store_faq` | generované | generované z dát alebo ručné `faq_json` | I L S | | — |
| Odkazy do kategórií, súvisiace obchody | functions.php | | z `store_categories` | I L S | | časť kategórií priradí editor |
| Mapa sídla (`lat,lng`) | taxonomy-coupon-store.php | Google Maps iframe | rovnako (CSP povoľuje maps.google.com) | I | | dáta v adminu |
| Odkaz na leták reťazca | taxonomy-coupon-store.php | | `flyer_chains.store_id` | I L | | — |
| Kasína: štítky „Získať bonus“, 18+, vlastné FAQ, mimo homepage | includes/kasina.php | spinydnes sync | `kind=casino`, varovanie, vyradené z homepage/sitemapy; **publikácia len so SK licenciou** | I L | unit (pravidlo licencie) | SK kasíno zdroj neexistuje |
| Kategória: obchody, kupóny 20/strana, skončené, FAQ, JSON-LD | taxonomy-coupon-category.php | | `/kupony/{slug}/` | I L S | screenshot | texty kategórií |
| Zoznam obchodov A–Ž, filter skupín, písmená, 96/strana | page-tpl_stores_alt.php | | `StoreDirectory.astro` | I L S | screenshot, e2e | — |
| Hub kupónov `?typ=` + sidebar | page-tpl_coupons.php | | `/zlavove-kupony/` | I L S | | — |
| Zoznam kategórií | page-tpl_categories.php | | | I L S | | — |
| Hľadanie (obchody + kupóny), presmerovanie pri presnej zhode | page-tpl_search.php | | bez diakritiky, noindex, rate limit | I L S | e2e scenár 12 | — |
| Našepkávač (debounce, klávesnica, kompaktné názvy „drmax“) | functions.php `km_store_search`, km-ux.js | AJAX | `/api/search/` z indexu v pamäti izolátu | I L | e2e | — |
| Blog: zoznam, rubriky, detail, súvisiace, čas čítania | home.php, archive.php, single.php | | `/blog/`, `/blog/rubrika/`, `/{slug}/` | I L | lokálne | obsah |
| Letáky: hub, reťazec (aktuálne/pripravované/archív), detail, prehliadač (šípky, swipe, Esc, `#strana-N`) | includes/letaky.php, km-ux.js | scrapery CZ reťazcov | `km-letaky-sk-sync.py` (7 reťazcov) + ručný upload | I L P | e2e `mobile.spec` (prehliadač); živý import 16. 10. | Lidl, OBI, dm, Makro bez použiteľného zdroja |
| Vypnutie reťazca (404) | `km_lo_vypnuto` | | `flyer_chains.disabled` | I | | — |
| Akcie podľa produktu | includes/akce.php | OCR z letákov | ručné zadanie v adminu | I L | lokálne | — |
| Black Friday hub (termín sa počíta) | page-tpl_blackfriday.php, bf-status.php | | výpočet piatku po 4. štvrtku novembra, poznámky z nastavení | I L S | | — |
| Doprava zadarmo (najnižšia hranica) | redesign.php | z titulkov kupónov (Kč) | z ponúk (€) + overená hranica obchodu | I L S | | — |
| Najlepšie zľavy (10–90 %, max 2/obchod) | redesign.php | | `discount_kind = percent` | I L S | | — |
| Kontakt, podmienky, ochrana údajov | page-kontakty.php, legal/*.html | | tabuľka `pages`, editovateľné | I L S | | právna kontrola |
| 404 „Tento kupón už niekto vystrihol“ | 404.php | | `NotFound.astro`, skutočný stav 404 | I L S | e2e | — |
| Cookie lišta + GA4 až po súhlase | includes/consent.php | GA4 zapnuté | rovnaký mechanizmus, **vypnutý** (`ANALYTICS_ENABLED=0`), tlačidlo v pätičke len keď je zapnutý | I L | | rozhodnutie o meraní |
| Favicony, manifest, theme-color, preload fontu | redesign.php `v2_head` | | `Base.astro` | I L S | | — |

## Kupóny, kód a affiliate

| Funkcia | CZ | SK | Stav | Overenie | Blokátor |
|---|---|---|---|---|---|
| Ústrižok: hodnota zľavy len z reálnych dát | `coupon_value` z titulku | najprv štruktúrovaná zľava, potom titulok; nikdy vymyslené číslo | I L | unit | — |
| Tlačidlo „Získať kód“ s posledným 3 znakmi | `kuponmat_cta_button` | `CtaButton.astro` | I L S | e2e | — |
| Klik: kód v novej karte, aktuálna karta cez affiliate | Couponis custom.js | `km-ux.ts` (blokovaný popup → modal v tej istej karte) | I L | e2e „CTA click…“ | — |
| Modal s kódom (bottom sheet na mobile), Esc, focus trap | Couponis `#showCode` + km-ux.js | `CodeModal.astro`; kód len z `/api/offer/{id}/` (nie v HTML) | I L S | e2e scenár 7, 15 | — |
| Kopírovanie (Clipboard API + execCommand fallback) | km-ux.js | rovnako | I L | e2e 7 + 7b | — |
| „Fungovalo to?“ hlasovanie | Couponis „Did it work?“ | `/api/feedback/`, 1 hlas/deň/návštevník, signál pre editora (nezobrazuje sa ako hodnotenie) | I L | | — |
| Expirácia: texty, odpočet < 24 h, zošednutie, presun na koniec | functions.php `expire_text`, km-ux.js | `expiryLabel()` + `km-ux.ts` | I L S | unit, e2e 5 | — |
| „Overené {deň}“ | pri ponuke vo feede | **len po ručnom overení** (`verify_status`) | I L | unit | — |
| Affiliate odchod `?cout=`/`?sout=` | functions.php `affiliate_out` | `/go/{id}/`, `/go/s/{slug}/`, cieľ len z D1, 302 no-store | I L S | e2e 8, 9; staging | — |
| Prepis bežných URL na deeplinky siete (registry) | includes/affiliate-registry.php | `buildDeeplink()` zo šablóny kampane | I L | unit | — |
| Detekcia siete vrátane go.dognet.com | functions.php `affiliate_network` | `detectNetwork()` (primárne z dát integrácie) | I L | unit (regresia) | — |
| rel="sponsored" na affiliate odkazoch | the_content filter | CTA, „Navštíviť obchod“, sanitizer obsahu | I L | unit | — |
| Prekliky do DB + GA4 Measurement Protocol | `km_clicks` | denné súčty (out/reveal/copy) bez IP; GA4 vypnuté | I L S | e2e, admin | — |
| SubID | len kasína (`data1`) | CJ `sid=ksk-{id}` (rozlíšenie SK v CJ reportoch) | I S | staging /go | ostatné siete nemajú zdokumentovaný subID → BLOCKERS |

## Import a administratíva

| Funkcia | CZ | SK | Stav | Overenie | Blokátor |
|---|---|---|---|---|---|
| Import eHUB | Apps Script → Sheet → WP All Import | adaptér v import Workeri, priamo API | I L S | fixtures + živé API na stagingu | SK kanál/sub-ID |
| Import CJ | Apps Script (Kód.gs) | adaptér, `targeted-countries` | I L S | fixtures + živé API | samostatný website-id pre .sk |
| Import AffiliatePort (verejný feed) | Apps Script | adaptér, `locale=sk` | I L S | fixtures + živé API | schválenie kampaní neznáme |
| Import Affial (XML) | Apps Script | adaptér, `locale=sk`, `a_aid` | I L S | fixtures + živé API | schválenie neznáme |
| Import Dognet | Apps Script / API | adaptér hotový, zdroj **vypnutý** | I | fixtures (žiadne — API overené len sondou) | kanál len pre .cz |
| Plán importov | cron-job.org 4× denne | cron Worker každých 30 min, interval zdroja 6–12 h | I S | staging nasadený | — |
| Ochrana pred zmazaním pri neúplnom feede | `km_feed_missing` | stiahnutie len po úplnom, bezchybnom behu s ≥ 50 % predchádzajúceho počtu | I L S | integračné testy, staging (221 stiahnutých po úplnom behu) | — |
| Zámky ručných úprav | — (WP All Import prepisoval) | `locked_fields` | I L | integračný test | — |
| Hygiena duplicitných obchodov | `kuponmat_store_hygiene` | párovanie podľa domény, žiadne slučovanie naslepo; duplicity ponúk medzi sieťami skryté pri zobrazení (`dedupeOffers`) | I L | | — |
| Ručné pridanie kupónu | WP admin | `/admin/e/ponuky/nova/` | I L | integračný test | — |
| Schvaľovanie importovaných záznamov | — | `/admin/kontrola/` | I L S | integračný test, staging | — |
| Správa obchodov, kategórií, článkov, rubrík, stránok, reťazcov, letákov, akcií, presmerovaní, hreflang | WP admin | generický admin s validáciou | I L S | e2e 16, integračné | — |
| Médiá (upload, kontrola typu podľa magic bytes, 8 MB) | WP knižnica | R2 + `media` | I | unit (sniff) | — |
| Náhľad pred publikáciou | WP preview | `/admin/nahlad/…` | I L | | — |
| Prehľad integrácií, kampaní, behov importu a chýb, ručné spustenie, dry run | — | `/admin/importy/`, `/admin/e/kampane/` | I S | staging (spustené importy) | — |
| Štatistiky preklikov | dashboard-template.html | `/admin/statistiky/` | I L | | — |
| Nastavenia (top obchody, BF poznámky) | kód / options | `/admin/nastavenia/` | I L | | — |
| Audit zmien | — | `audit_log` + `/admin/audit/` | I L | integračný test | — |
| Export a obnova dát | — | `/api/admin/export/` + `pnpm restore` | I L | integračný test 17 | — |
| Presmerovanie pri zmene slugu | `km_store_slug_redirects` | automaticky v admin uložení | I L | integračný test | — |
| Bespoke texty, money pages, priority obchody | skripty km-bespoke-*, km-money-pages | polia v adminu (text, priorita, featured, top_demand) | I | | obsah |
| IndexNow / Bing pingy | cron na maline | **nie** | — | — | pred produkciou rozhodnúť (z Workeru Bing škrtí, viď pamäť) |
| GSC/GA4 reporty | skripty | **nie** | — | — | po spustení produkcie |

## SEO

| Funkcia | Stav | Overenie |
|---|---|---|
| `lang="sk"`, title/description pre každý typ stránky, og:* | I L S | e2e, screenshoty |
| Canonical na kuponmat.sk (nikdy na .cz) | I L | e2e production-guard |
| noindex: hľadanie, filtre `?typ/?kategoria`, strany > 1, skončené letáky, tenké huby (< 3 položky), staging/local celý | I L S | e2e |
| Sitemap index + 3 sitemapy z publikovaných dát, lastmod zo zmien | I L S | integračný + e2e 13 |
| robots.txt (produkcia: zákaz admin/api/go/hľadanie/filtre; inak `Disallow: /`) | I L S | e2e |
| JSON-LD: BreadcrumbList, FAQPage, ItemList, WebSite+SearchAction, Article, SaleEvent; žiadne AggregateRating/Product | I L | |
| Skutočné 404, 301 pri zmene slugu, kanonické lomítko (301) | I L | e2e |
| Hreflang len pre páry so stavom „overené obe strany“ | I (tabuľka + admin) | **nevypisuje sa** — CZ strana chýba (BLOCKERS) |
