# Blokátory a otevřená rozhodnutí (15. 10. 2026)

Seřazeno podle dopadu. U každého: co chybí, kdo to může udělat, co je hotové nezávisle na tom.

## Před produkčním spuštěním
1. ~~Souhlas se spuštěním produkce~~ — **spuštěno 15. 10. 2026** na https://kuponmat.sk.
2. **Affiliate účty pro kuponmat.sk** — Kenny v panelech sítí:
   - eHUB: přidat web kuponmat.sk (a ideálně sub-ID/kanál), jinak provize z SK nejdou odlišit od kuponmat.cz.
   - CJ: ✅ kuponmat.sk má vlastní website **PID 101379513** (CID 4867607) — produkční import ho používá, všech 82 CJ odkazů nese SK PID.
   - Kenny 15. 10.: „máme jeden účet na všech affil sítích“ — u eHUB/AffiliatePort/Affial/Dognet se pokračuje se sdíleným účtem.
   - Dognet: založit ad channel pro kuponmat.sk, přihlásit SK kampaně, dát `DOGNET_CHANNEL_CODE` SK kanálu → zapnout zdroj `dognet-sk`.
     Současný kanál (kuponmat.cz) má jen 7 SK kampaní z 191.
   - AffiliatePort/Affial: potvrdit, které SK kampaně má náš účet schválené (feed to neříká) → v adminu kampaně nastavit „Schválené“.
     Do té doby je 93 jejich SK ponúk ve frontě ke kontrole.
   - Ověřit povolení kupónových webů u každé kampaně (eHUB: Futbaltour.sk zakazuje).
3. **Právní kontrola** podmínek a zásad ochrany údajů (`/obchodne-podmienky/`, `/ochrana-osobnych-udajov/`) — vycházejí
   z CZ textů a údajů provozovatele z kuponmat.cz; netvrdíme úplný právní soulad.
4. ~~Kontaktní e-mail~~ — ✅ `info@kuponmat.sk` → `napis@sbalit.cz` (Cloudflare Email Routing, MX + SPF v zóně), kontakt na webu přepsán.
5. **Obsah** — slovenské texty obchodů a kategorií, alt texty, překlad 37 CJ/eHUB ponúk v češtině/angličtině (fronta kontroly),
   přiřazení kategorií 55 obchodům (navrženo automaticky 46). Bez toho je web funkční, ale tenčí než CZ.
6. **Měření** — GA4 je vypnuté; pokud ho chcete, je potřeba SK GA4 property, `GA4_ID`, `ANALYTICS_ENABLED=1` a doplnit zásady.

## Katalog obchodů — co zbývá
- **eHUB: 89 SK kampaní je „pending“** (žádost o přijetí neschválena/nepodána) — v panelu eHUB požádat o přijetí; po schválení se obchody samy zveřejní při dalším katalogovém běhu (denně).
- **AffiliatePort katalog z Workeru nejde (403)** — spouští se z malinny `pnpm tsx scripts/import-cli.ts --target production affiliateport-catalog-sk` (zdroj je vypnutý v cronu). Řešení: spouštět z GitHub Actions nebo opakovat ručně.
- **Affial** nemá stav schválení ani `a_bid` → 16 obchodů čeká na ruční schválení v adminu kampaní.
- Obchody bez loga: Dedoma.sk, Brendon.sk (nahrát v `/admin/media/`).
- Hazard/erotika/seznamky se nezveřejňují automaticky (4 obchody ve frontě).

## Funkce, které čekají na data nebo zdroj
- **Letáky a akcie podle produktu:** modul hotový (ruční upload do R2), ale **SK reťazce/letáky zatím nejsou** — CZ scrapery se
  nepřenášejí. Kdo a odkud bude letáky nahrávat (oficiální weby Lidl.sk, Kaufland.sk, Tesco.sk…) — rozhodnutí Kenny.
- **Kasína:** podporováno (18+, mimo homepage), ale publikovat lze jen se **SK licencí** — žádný SK zdroj bonusů neexistuje
  (spinydnes je CZ).
- ~~Hreflang CZ↔SK~~ **hotovo 15. 10. 2026:** 85 párů (domů, 51 obchodů, 33 kategorií) ověřeno na obou stranách (`scripts/build-hreflang-pairs.ts` → `export-hreflang-cz.ts` → nasazení `includes/hreflang-sk*.php` na CZ přes `bin/kuponmat-nasad.py` → `verify-hreflang.ts --apply`).
  Po novém obchodu: znovu spustit pairs → export → nasadit mapu (CZ si při změně mapy samo vyčistí WP Rocket cache) → verify.
- **IndexNow / Bing / GSC** — po spuštění produkce (Bing/IndexNow z Workeru škrtí, posílat z maliny nebo GitHub Actions).

## Technická omezení / známé rozdíly
- Data „použito N“ (Couponis `used`) nemáme → TOP kupóny řazené podle priority/featured a konce platnosti.
- Mobilní CZ web nešel automatizovaně nasnímkovat (403 od Cloudflare) — mobilní parita ověřena CSS + e2e na SK.
- Dognet adaptér je napsaný podle ověřeného API, ale nemá integrační test proti fixture z SK kanálu (kanál neexistuje).
- Konverze/provize: nikde neověřené (žádný testovací nákup, žádné postbacky). Prokliky ≠ objednávky.
