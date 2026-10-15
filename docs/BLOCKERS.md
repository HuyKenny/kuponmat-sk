# Blokátory a otevřená rozhodnutí (15. 10. 2026)

Seřazeno podle dopadu. U každého: co chybí, kdo to může udělat, co je hotové nezávisle na tom.

## Před produkčním spuštěním
1. **Souhlas se spuštěním produkce a změnou DNS kuponmat.sk** — Kenny. Zóna kuponmat.sk je v účtu, teď parkovací stránka WEDOS.
   Produkční D1/R2/Access zatím nejsou založené (postup v [DEPLOYMENT.md](DEPLOYMENT.md#produkce--co-je-potřeba-neprovádět-bez-souhlasu-kennyho)).
2. **Affiliate účty pro kuponmat.sk** — Kenny v panelech sítí:
   - eHUB: přidat web kuponmat.sk (a ideálně sub-ID/kanál), jinak provize z SK nejdou odlišit od kuponmat.cz.
   - CJ: zaregistrovat kuponmat.sk jako samostatný web (website-id/PID) a vyměnit `CJ_WEBSITE_ID` pro SK. Do té doby
     odkazy nesou PID kuponmat.cz a SK prokliky jsou rozlišené jen `sid=ksk-{id}`.
   - Dognet: založit ad channel pro kuponmat.sk, přihlásit SK kampaně, dát `DOGNET_CHANNEL_CODE` SK kanálu → zapnout zdroj `dognet-sk`.
     Současný kanál (kuponmat.cz) má jen 7 SK kampaní z 191.
   - AffiliatePort/Affial: potvrdit, které SK kampaně má náš účet schválené (feed to neříká) → v adminu kampaně nastavit „Schválené“.
     Do té doby je 93 jejich SK ponúk ve frontě ke kontrole.
   - Ověřit povolení kupónových webů u každé kampaně (eHUB: Futbaltour.sk zakazuje).
3. **Právní kontrola** podmínek a zásad ochrany údajů (`/obchodne-podmienky/`, `/ochrana-osobnych-udajov/`) — vycházejí
   z CZ textů a údajů provozovatele z kuponmat.cz; netvrdíme úplný právní soulad.
4. **Kontaktní e-mail** — `info@kuponmat.sk` neexistuje; kontakt zatím `info@kuponmat.cz` (existující adresa provozovatele).
   Pro SK nastavit e-mail (např. CF Email Routing) a změnit stránku Kontakt v adminu.
5. **Obsah** — slovenské texty obchodů a kategorií, alt texty, překlad 37 CJ/eHUB ponúk v češtině/angličtině (fronta kontroly),
   přiřazení kategorií 55 obchodům (navrženo automaticky 46). Bez toho je web funkční, ale tenčí než CZ.
6. **Měření** — GA4 je vypnuté; pokud ho chcete, je potřeba SK GA4 property, `GA4_ID`, `ANALYTICS_ENABLED=1` a doplnit zásady.

## Funkce, které čekají na data nebo zdroj
- **Letáky a akcie podle produktu:** modul hotový (ruční upload do R2), ale **SK reťazce/letáky zatím nejsou** — CZ scrapery se
  nepřenášejí. Kdo a odkud bude letáky nahrávat (oficiální weby Lidl.sk, Kaufland.sk, Tesco.sk…) — rozhodnutí Kenny.
- **Kasína:** podporováno (18+, mimo homepage), ale publikovat lze jen se **SK licencí** — žádný SK zdroj bonusů neexistuje
  (spinydnes je CZ).
- **Hreflang CZ↔SK:** tabulka a admin jsou hotové, vypisují se jen páry „overené obe strany“. kuponmat.cz nesmím upravovat,
  takže vazba zpět chybí → **hreflang zatím není aktivní**. Na CZ by bylo potřeba přidat `<link rel="alternate" hreflang="sk-SK">`
  na odpovídající stránky (stejná značka obchodu, stejná kategorie) — to je změna CZ webu, jen se souhlasem.
- **IndexNow / Bing / GSC** — po spuštění produkce (Bing/IndexNow z Workeru škrtí, posílat z maliny nebo GitHub Actions).

## Technická omezení / známé rozdíly
- Data „použito N“ (Couponis `used`) nemáme → TOP kupóny řazené podle priority/featured a konce platnosti.
- Mobilní CZ web nešel automatizovaně nasnímkovat (403 od Cloudflare) — mobilní parita ověřena CSS + e2e na SK.
- Dognet adaptér je napsaný podle ověřeného API, ale nemá integrační test proti fixture z SK kanálu (kanál neexistuje).
- Konverze/provize: nikde neověřené (žádný testovací nákup, žádné postbacky). Prokliky ≠ objednávky.
