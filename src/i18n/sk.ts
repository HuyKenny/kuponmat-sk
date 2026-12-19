/**
 * Slovak UI strings. Kept apart from components (one place to proofread).
 * Brand names, coupon codes, IDs and affiliate parameters are never translated.
 */
import { plural } from '../lib/core/text';

/** Facts behind a store's SERP snippet — every value comes from live offers or the store record. */
export interface SerpFacts { n: number; codes: number; bestPct: number; bestFixed?: number; shipEur: number | null; bf: boolean; xmas?: boolean; year: number; topTitle: string | null; updated: string | null; domain: string | null; checked?: string | null; /** end date of the most recent expired code (stores without a live offer) */ lastCode?: string | null }

export const t = {
  lang: 'sk',
  locale: 'sk-SK',
  brand: 'Kuponmat',
  brandLogoAlt: 'Kuponmat',
  homeAria: 'Kuponmat — úvodná stránka',
  mainMenu: 'Hlavné menu',
  breadcrumbAria: 'Navigácia',
  homeCrumb: 'Domov',

  search: {
    label: 'Hľadať obchod',
    submit: 'Hľadať',
    headerPlaceholder: 'Aký obchod hľadáte?',
    heroPlaceholder: 'Napr. Notino, Footshop, Lentiamo…',
    found: 'Nájdené obchody',
    title: (q: string) => (q ? `Výsledky hľadania „${q}“` : 'Hľadanie'),
    stores: 'Obchody',
    offers: 'Kupóny a akcie',
    empty: (q: string) => `Pre „${q}“ sme nenašli žiadny obchod ani kupón.`,
    emptyHint: 'Skúste kratší výraz alebo názov obchodu bez koncovky (.sk).',
    tooShort: 'Zadajte aspoň 2 znaky.',
    error: 'Hľadanie sa nepodarilo. Skúste to prosím o chvíľu znova.',
  },

  // same order as the kuponmat.cz main menu (Domů, Kupóny, Obchody, Letáky, Blog, Kategorie, Kontakty)
  nav: [
    { href: '/', label: 'Domov' },
    { href: '/zlavove-kupony/', label: 'Kupóny' },
    { href: '/obchody/', label: 'Obchody' },
    { href: '/letaky/', label: 'Letáky' },
    { href: '/blog/', label: 'Blog' },
    { href: '/kategorie/', label: 'Kategórie' },
    { href: '/kontakt/', label: 'Kontakt' },
  ],

  value: {
    discount: 'zľava',
    upTo: 'až',
    deal: 'akcia',
    freeShipping: 'Doprava zadarmo',
    gift: 'Darček',
    free: 'Zadarmo',
    bonus: 'Bonus',
    dealType: 'Akcia',
    code: 'Kód',
  },

  badge: { code: 'Kód', deal: 'Zľava', printable: 'Kupón', bonus: 'Bonus', exclusive: 'Exkluzívne' },

  cta: {
    getCode: 'Získať kód',
    getDeal: 'Získať zľavu',
    getBonus: 'Získať bonus',
    ended: 'Skončilo',
    upcoming: 'Čoskoro',
    visitStore: 'Navštíviť obchod',
  },

  expiry: {
    none: 'Platnosť neuvedená',
    verified: (d: string) => `Overené ${d}`,
    ended: (d: string) => `Skončilo ${d}`,
    hours: (h: number) => `Končí o ${h} h`,
    today: 'Končí dnes',
    tomorrow: 'Končí zajtra',
    inDays: (n: number) => `Končí o ${n} ${n <= 4 ? 'dni' : 'dní'}`,
    until: (d: string) => `Platí do ${d}`,
    startsAt: (d: string) => `Platí od ${d}`,
    soon: 'Končí čoskoro',
  },

  modal: {
    title: (store: string) => `Kód do obchodu ${store}`,
    dealTitle: (store: string) => `Zľava v obchode ${store}`,
    close: 'Zavrieť',
    copy: 'Skopírovať kód',
    copied: 'Skopírované ✓',
    copiedHint: 'Kód je skopírovaný, použite ho v košíku.',
    clickToCopy: 'Kliknite na kód a skopíruje sa.',
    copyFailed: 'Kopírovanie sa nepodarilo — označte kód a skopírujte ho ručne.',
    goToStore: (store: string) => `Prejsť do obchodu ${store}`,
    noCodeNeeded: 'Kód netreba — zľava sa uplatní po kliknutí na odkaz.',
    conditions: 'Podmienky',
    minOrder: (v: string) => `Minimálna objednávka ${v}`,
    validity: 'Platnosť',
    didItWork: 'Fungovalo to?',
    works: 'Fungoval',
    used: 'Použil som',
    notWorks: 'Nefungoval',
    thanks: 'Ďakujeme, hodnotenie sme zaznamenali.',
    feedbackError: 'Hodnotenie sa nepodarilo uložiť.',
    loadError: 'Kód sa nepodarilo načítať. Skúste to znova.',
    loading: 'Načítavam…',
    allOffers: (store: string) => `Všetky kupóny ${store}`,
    sponsoredNote: 'Odkaz do obchodu je affiliate — za nákup nám obchod môže zaplatiť províziu.',
  },

  home: {
    title: 'Zľavové kódy a kupóny',
    kicker: (d: string) => `Aktualizované ${d}`,
    h1a: 'Aktuálne',
    h1mark: 'zľavové kódy',
    h1b: 'a kupóny',
    lead: (coupons: number, stores: number) =>
      coupons && stores ? `${coupons.toLocaleString('sk-SK')} ${plural(coupons, 'kupón', 'kupóny', 'kupónov')} a akcií z ${stores.toLocaleString('sk-SK')} ${plural(stores, 'e-shopu', 'e-shopov', 'e-shopov')}. ` : '',
    leadTail: 'Napíšte, kde nakupujete, a kód máte za pár sekúnd.',
    popular: 'Často hľadané:',
    heroAria: 'Najnovšie kupóny',
    top: 'TOP kupóny',
    allCoupons: 'Všetky kupóny ›',
    soon: 'Končí čoskoro',
    soonSub: 'Tieto kódy majú podľa obchodu jasný dátum konca. Kto váha, príde o zľavu.',
    popularStores: 'Obľúbené obchody',
    more: 'Zobraziť ďalšie ›',
    topDemand: 'Najhľadanejšie obchody',
    allStores: 'Všetky obchody ›',
    newStores: 'Novo pridané obchody',
    latest: 'Najnovšie kupóny',
    flyers: 'Akciové letáky',
    allFlyers: 'Všetky letáky ›',
    quickLinks: 'Doprava zadarmo a akciové ceny',
    categories: 'Populárne kategórie',
    allCategories: 'Všetky kategórie ›',
    prioStores: 'Obchody s aktuálnymi kupónmi',
    letters: 'Obchody podľa abecedy',
    magazine: 'Magazín',
    allArticles: 'Všetky články ›',
    faq: 'Často kladené otázky',
    empty: 'Kupóny pre slovenské obchody práve pripravujeme. Skúste to prosím neskôr.',
  },

  quick: {
    best: 'Najlepšie zľavy a akcie',
    shipping: 'E-shopy s dopravou zadarmo',
    products: 'Akcie v letákoch podľa produktu',
    flyers: 'Akciové letáky',
    bf: (y: number) => `Black Friday ${y}`,
  },

  store: {
    crumbs: 'Obchody',
    h1: (name: string, kind: string) => (kind === 'casino' ? `${name} bonusy a free spiny` : kind === 'service' || kind === 'finance' || kind === 'travel' || kind === 'software' ? `${name} ponuky a kupóny` : `${name} zľavový kód a kupóny`),
    listHeading: (name: string, kind: string) => (kind === 'casino' ? `Aktuálne bonusy a free spiny ${name}` : kind === 'eshop' ? `Aktuálne zľavové kódy a kupóny ${name}` : `Aktuálne ponuky a kupóny ${name}`),
    active: (n: number) => `${n} ${plural(n, 'aktívny kupón', 'aktívne kupóny', 'aktívnych kupónov')}`,
    updated: (d: string) => `Aktualizované ${d}`,
    checked: (d: string) => `Ponuky v affiliate sieti skontrolované ${d}`,
    listHeadingMonth: (name: string, kind: string, month: string) => (kind === 'eshop' ? `Zľavové kódy, kupóny a zľavy ${name} – ${month}` : `Aktuálne ponuky a kupóny ${name} – ${month}`),
    olderCodes: (name: string) => `Staršie zľavové kódy ${name} (už neplatia)`,
    olderCodesSub: (name: string) => `Kódy, ktoré ${name} vydal v posledných mesiacoch. Už neplatia — ukazujú, aké zľavy obchod zvykne dávať. Nový kód pridáme hore, len čo ho obchod zverejní.`,
    empty: 'Pre tento obchod práve nemáme platný kupón.',
    emptyHint: 'Ponuky sledujeme priebežne. Medzitým skúste podobné obchody nižšie alebo celý obchod.',
    howto: 'Ako kód uplatniť:',
    howtoSteps: (name: string) => ['kliknite na „Získať kód“,', `kód sa zobrazí a otvorí sa ${name},`, 'v košíku ho vložte do poľa pre zľavový kód.'],
    recentlyEnded: (name: string) => `Nedávno skončené kupóny ${name}`,
    recentlyEndedSub: 'Tieto ponuky už neplatia. Necháme ich tu pár dní, aby ste vedeli, čo obchod ponúkal.',
    faq: (name: string, casino: boolean) => `Časté otázky o ${casino ? 'bonusoch' : 'zľavách'} ${name}`,
    catLinks1: (link: string, casino: boolean) => `${casino ? 'Ďalšie bonusy v kategórii ' : 'Ďalšie zľavové kódy v kategórii '}${link}.`,
    catLinksN: (links: string) => `Ďalšie zľavové kódy v kategóriách ${links}.`,
    map: 'Sídlo prevádzkovateľa e-shopu',
    mapTitle: (name: string) => `Mapa sídla ${name}`,
    flyer: (name: string) => `Aktuálny leták ${name}`,
    flyerText: 'Hľadáte aj akciové ceny?',
    flyerLink: (name: string) => `Prezrite si aktuálny leták ${name} online ›`,
    related: 'Podobné obchody',
    relatedCasino: 'Ďalšie kasína',
    groups: (name: string): Record<string, string> => ({
      kody: `Zľavové kódy ${name}`,
      doprava: `Doprava a osobný odber ${name}`,
      newsletter: `Zľava za registráciu a newsletter ${name}`,
      klub: `Vernostný program a bonusy ${name}`,
      vypredaj: `Akcie, výpredaj a outlet ${name}`,
      splatky: `Splátky, poukážky a platba ${name}`,
      vratenie: `Vrátenie tovaru a záruka ${name}`,
      ostatne: `Ďalšie ponuky ${name}`,
    }),
    upcoming: (name: string) => `Pripravované ponuky ${name}`,
    moneyHeading: 'Zľavy v podobných obchodoch',
    moneySubEmpty: (name: string) => `Pre ${name} práve nemáme platný kód. Tieto obchody z rovnakej kategórie majú aktuálnu zľavu alebo akciu:`,
    moneySub: 'Ďalšie obchody z rovnakej kategórie s aktuálnou zľavou alebo akciou:',
    moneyFlyers: 'Zľavové kódy do e-shopov',
    moneyFlyersSub: 'Drogériu, lekáreň, domácnosť či krmivo nakúpite aj online. Tieto e-shopy majú práve aktuálnu zľavu alebo akciu:',
    casinoWarn: 'Hazardné hry sú určené len osobám starším ako 18 rokov. Hrajte zodpovedne — hranie môže vytvárať závislosť. Uvádzame len prevádzkovateľov s licenciou na Slovensku.',
    /**
     * SERP title. "{obchod} zľavový kód" always opens the title (the phrase every SERP winner starts with). The hook that follows is the
     * strongest DOCUMENTED VALUE (what the winners put in their titles: "15 € / 30 % zľava"): € + % > % > € > Black Friday in season >
     * number of codes > free shipping threshold > number of offers > month. Values come from live offers only. ≤ 62 characters.
     */
    serpTitle: (name: string, month: string, f: SerpFacts) => {
      const fit = (x: string) => (x.length <= 62 ? x : null);
      const base = `${name} zľavový kód`;
      const pct = f.bestPct >= 5 ? f.bestPct : 0;
      const eur = f.bestFixed && f.bestFixed >= 5 ? f.bestFixed : 0;
      return (
        (f.xmas && !f.bf && pct ? fit(`${base}: vianočné zľavy až ${pct} % | ${f.year}`) : null) ??
        (f.xmas && !f.bf ? fit(`${base}: vianočné zľavy ${f.year}`) : null) ??
        (f.bf && pct ? fit(`${base}: Black Friday až ${pct} % | ${f.year}`) : null) ??
        (f.bf ? fit(`${base} a Black Friday ${f.year}`) : null) ??
        (f.codes && pct ? fit(`${base} až -${pct} % a kupóny | ${month}`) : null) ??
        (eur && pct ? fit(`${base}: ${eur} € / ${pct} % zľava | ${month}`) : null) ??
        // "X kupón" is a third of the store queries (GSC 11–12/2026): keep "kupóny" in the title whenever it fits
        (pct ? fit(`${base} a kupóny: až ${pct} % | ${month}`) : null) ??
        (pct ? fit(`${base}: až ${pct} % zľava | ${month}`) : null) ??
        (eur ? fit(`${base} a kupóny: ${eur} € zľava | ${month}`) : null) ??
        (eur ? fit(`${base}: ${eur} € zľava | ${month}`) : null) ??
        (f.codes >= 2 ? fit(`${base}: ${f.codes} ${plural(f.codes, 'kód', 'kódy', 'kódov')} | ${month}`) : null) ??
        (f.shipEur ? fit(`${base} a kupóny | doprava zadarmo od ${f.shipEur} €`) : null) ??
        (f.shipEur ? fit(`${base} | doprava zadarmo od ${f.shipEur} €`) : null) ??
        (f.n >= 3 ? fit(`${base} a kupóny: ${f.n} ${plural(f.n, 'ponuka', 'ponuky', 'ponúk')} | ${month}`) : null) ??
        (f.n >= 3 ? fit(`${base} ${month} – ${f.n} ${plural(f.n, 'ponuka', 'ponuky', 'ponúk')}`) : null) ??
        fit(`${base} a kupóny | ${month}`) ??
        fit(`${base} ${month}`) ??
        base
      );
    },
    /** SERP description: opens with the best live offer (concrete beats boilerplate), then count + domain; date only when fresh. */
    serpDesc: (name: string, f: SerpFacts) => {
      const who = f.domain && !name.toLowerCase().includes(f.domain.toLowerCase()) ? `${name} (${f.domain})` : name; // domain spelling = real query ("jysk.sk")
      // freshness: a new offer date, else the daily network check of a joined store (both true; neither claims the code was tested)
      const date = f.updated ? ` Aktualizované ${f.updated}.` : f.checked ? ` Skontrolované ${f.checked}.` : '';
      // no live offer: say so, then the true facts we still have (free-shipping threshold, when the last code ended) — no filler promise
      if (f.n === 0) {
        const head = `Zľavové kódy a kupóny ${who}: práve bez platného kódu.`;
        const facts = `${f.shipEur ? ` Doprava zadarmo od ${f.shipEur} €.` : ''}${f.lastCode ? ` Posledný kód platil do ${f.lastCode}.` : ''}`;
        const tails = [' Nové ponuky pridávame po dennej kontrole; zatiaľ pozrite podobné obchody so zľavou.', ' Pozrite podobné obchody so zľavou.', ''];
        return tails.map((tl) => head + facts + tl).find((y) => y.length <= 158) ?? head;
      }
      const top = f.topTitle ? `${f.topTitle.replace(/[.\s]+$/, '')}. ` : '';
      // the query words ("zľavové kódy", "kupóny") open the second sentence — Google bolds them in the snippet
      // a lone offer: "1 aktuálna ponuka" reads as an empty page next to competitors' "až 70 %" — name the free-shipping threshold instead
      const ship = f.shipEur && !/doprav|poštovn/i.test(f.topTitle ?? '') ? `, doprava zadarmo od ${f.shipEur} €` : '';
      const count = f.n === 1
        ? `Zľavové kódy a kupóny ${who}${ship}.`
        : `Zľavové kódy a kupóny ${who}: ${f.n} ${plural(f.n, 'aktuálna ponuka', 'aktuálne ponuky', 'aktuálnych ponúk')}${f.codes ? `, z toho ${f.codes} ${plural(f.codes, 'kód', 'kódy', 'kódov')}` : ''}.`;
      // a snippet under ~100 chars wastes the SERP line: pad with a neutral tail (no claims) when there is room
      const tails = [' Kupóny, akcie a doprava zadarmo na jednom mieste; platnosť a podmienky určuje obchod.', ' Platnosť a podmienky určuje obchod.'];
      const pad = (x: string) => (x.length >= 100 ? x : tails.map((tl) => x + tl).find((y) => y.length <= 158 && y.length >= 100) ?? x);
      for (const x of [`${top}${count}${date}`, `${top}${count}`, `${count}${date} Podmienky podľa obchodu.`, count]) if (x.length <= 158) return pad(x);
      return count.slice(0, 158);
    },
    seoTitle: (name: string, month: string) => `${name} zľavový kód a kupóny | ${month}`,
    seoDesc: (name: string, n: number) =>
      n > 0 ? `${n} ${plural(n, 'aktuálny kupón', 'aktuálne kupóny', 'aktuálnych kupónov')} a akcie pre ${name}. Platnosť a podmienky uvádzame podľa obchodu a affiliate siete.` : `Zľavové kódy a akcie pre ${name}. Ponuky sledujeme priebežne; keď obchod vydá nový kupón, nájdete ho tu.`,
  },

  storeFaq: (name: string, n: number, hasCode: boolean) => [
    { q: `Ako použiť zľavový kód ${name}?`, a: `Vyberte kupón, kliknite na „Získať kód“ a kód skopírujte. V obchode ${name} ho vložte do poľa pre zľavový kód v košíku alebo pri dokončení objednávky.` },
    { q: `Koľko kupónov ${name} je teraz k dispozícii?`, a: n > 0 ? `Momentálne evidujeme ${n} ${plural(n, 'platný kupón alebo akciu', 'platné kupóny alebo akcie', 'platných kupónov alebo akcií')} pre ${name}.` : `Práve teraz pre ${name} neevidujeme platný kupón. Ponuky sledujeme priebežne.` },
    { q: `Prečo mi kód ${name} nefunguje?`, a: `Skontrolujte platnosť, minimálnu hodnotu objednávky a či kód platí pre tovar v košíku. ${hasCode ? 'Niektoré kódy platia len pre nových zákazníkov alebo vybrané kategórie.' : 'Pri akciách bez kódu sa zľava uplatní automaticky po prechode cez odkaz.'}` },
  ],

  stores: {
    title: 'Obchody od A po Ž',
    h1: 'Všetky obchody',
    intro: (n: number) => `${n.toLocaleString('sk-SK')} ${plural(n, 'obchod', 'obchody', 'obchodov')} so zľavovými kódmi a akciami.`,
    letterTitle: (l: string) => `Obchody na písmeno ${l}`,
    filterAll: 'Všetky',
    count: (n: number) => `${n} ${plural(n, 'ponuka', 'ponuky', 'ponúk')}`,
    empty: 'V tejto skupine zatiaľ nemáme žiadny obchod.',
    digits: '0–9',
  },

  coupons: {
    title: 'Zľavové kupóny',
    h1: 'Všetky zľavové kupóny',
    intro: 'Aktuálne kódy a akcie zo slovenských e-shopov. Skončené ponuky schovávame.',
    filters: { all: 'Všetko', kod: 'Kódy', kupon: 'Kupóny', zlava: 'Zľavy' },
    empty: 'Pre tento filter práve nemáme žiadny platný kupón.',
  },

  categories: {
    title: 'Kategórie',
    h1: 'Kategórie obchodov',
    intro: 'Kupóny a akcie podľa toho, čo nakupujete.',
    seoDescHub: 'Zľavové kódy a kupóny podľa kategórií: móda, elektronika, kozmetika, šport, domácnosť, zvieratá a ďalšie. Vyberte, čo nakupujete, a nájdite kupóny e-shopov.',
    count: (n: number) => `${n} ${plural(n, 'kupón', 'kupóny', 'kupónov')}`,
    h1cat: (name: string) => `${name}: zľavové kódy a kupóny`,
    stores: (name: string) => `Obchody v kategórii ${name}`,
    empty: 'V tejto kategórii práve nemáme platný kupón.',
    seoTitle: (name: string, month: string) => `${name} – zľavové kódy a kupóny | ${month}`,
    seoDesc: (name: string, n: number) => `${n} ${plural(n, 'aktuálny kupón', 'aktuálne kupóny', 'aktuálnych kupónov')} v kategórii ${name}. Kódy a akcie zo slovenských e-shopov na jednom mieste.`,
    recentlyEnded: (name: string) => `Nedávno skončené kupóny v kategórii ${name}`,
  },

  pagination: { aria: 'Stránkovanie', prev: '‹ Predchádzajúca', next: 'Ďalšia ›', page: (n: number) => `Strana ${n}` },

  blog: {
    title: 'Magazín',
    h1: 'Magazín Kuponmat',
    intro: 'Tipy na nákupy, sezónne akcie a návody, ako ušetriť.',
    seoDesc: 'Magazín Kuponmat: tipy na nákupy, sezónne akcie (Vianoce, výpredaje, Black Friday) a návody, ako ušetriť v slovenských e-shopoch a s letákmi.',
    readMore: 'Čítať ďalej',
    latest: 'Najnovšie články',
    categories: 'Rubriky',
    empty: 'Zatiaľ tu nie je žiadny článok.',
    published: (d: string) => `Publikované ${d}`,
    updated: (d: string) => `Aktualizované ${d}`,
    related: 'Ďalšie články',
  },

  flyers: {
    title: 'Akciové letáky',
    h1: 'Akciové letáky',
    intro: 'Aktuálne letáky obchodných reťazcov na Slovensku. Letáky preberáme z webov reťazcov a pravidelne dopĺňame, platnosť uvádzame podľa reťazca.',
    current: 'Aktuálne letáky',
    upcoming: 'Pripravované letáky',
    archive: 'Staršie letáky',
    chains: 'Reťazce',
    validity: (from: string, to: string) => `Platí ${from} – ${to}`,
    pages: (n: number) => `${n} ${plural(n, 'strana', 'strany', 'strán')}`,
    chainH1: (name: string) => `Leták ${name}`,
    chainEmpty: (name: string) => `Aktuálny leták ${name} zatiaľ nemáme.`,
    empty: 'Letáky pre Slovensko práve pripravujeme.',
    expired: 'Platnosť tohto letáku skončila.',
    viewer: 'Prezeranie letáku',
    prev: 'Predchádzajúca strana',
    next: 'Ďalšia strana',
    open: (n: number) => `Otvoriť stranu ${n}`,
    pageAlt: (title: string, n: number) => `${title} – strana ${n}`,
    state: { current: 'Aktuálny', upcoming: 'Pripravovaný', expired: 'Skončený' },
  },

  products: {
    title: 'Akcie podľa produktu',
    h1: 'Akcie v letákoch podľa produktu',
    intro: 'Ceny z aktuálnych letákov slovenských reťazcov (Lidl, Kaufland, Billa, COOP Jednota, Terno) porovnané na jednom mieste. Ceny čítame priamo z textu letákov; platia v uvedenom termíne a do vypredania zásob.',
    product: (name: string) => `${name} v akcii`,
    table: { chain: 'Reťazec', price: 'Cena', old: 'Pôvodne', unit: 'Balenie', validity: 'Platnosť' },
    empty: 'Momentálne nemáme žiadnu akciu z letákov.',
  },

  best: {
    title: 'Najlepšie zľavy a akcie',
    h1: 'Najlepšie zľavy a akcie',
    intro: 'Rebríček najvyšších aktuálnych percentuálnych zliav, najviac dve ponuky na obchod. Údaje z ponúk obchodov, pred nákupom ich overte.',
    empty: 'Momentálne nemáme žiadnu ponuku s uvedeným percentom zľavy.',
  },

  shipping: {
    title: 'E-shopy s dopravou zadarmo',
    h1: 'E-shopy s dopravou zadarmo',
    intro: 'Prehľad slovenských e-shopov s dopravou zadarmo zoradený od najnižšej hranice. Každý údaj pochádza z aktuálnej ponuky obchodu.',
    from: (v: string) => `od ${v}`,
    always: 'bez minimálnej objednávky',
    conditional: 'za podmienok obchodu',
    table: { store: 'Obchod', threshold: 'Doprava zadarmo', offer: 'Ponuka' },
    empty: 'Momentálne nemáme žiadnu ponuku s dopravou zadarmo.',
  },

  bf: {
    title: (y: number) => `Black Friday ${y}`,
    h1: (y: number) => `Black Friday ${y} na Slovensku`,
    intro: 'Black Friday pripadá na posledný piatok v novembri. Obchody často začínajú akcie už skôr. Zoznam obchodov s aktuálnymi kupónmi priebežne dopĺňame.',
    date: (d: string) => `Tohtoročný Black Friday: ${d}`,
    stores: 'Obchody s aktuálnymi kupónmi',
    cyber: (d: string) => `Cyber Monday: ${d}`,
  },

  contact: { title: 'Kontakt', h1: 'Kontakt' },

  notFound: {
    title: 'Stránka sa nenašla',
    h1: 'Tento kupón už niekto vystrihol',
    text: 'Stránka, ktorú hľadáte, neexistuje alebo bola presunutá. Skúste vyhľadávanie alebo niektorý z obľúbených obchodov.',
    stores: 'Obľúbené obchody',
  },

  error: {
    title: 'Dočasný výpadok',
    h1: 'Niečo sa pokazilo',
    text: 'Stránku sa teraz nepodarilo zobraziť. Skúste to prosím o chvíľu znova.',
  },

  footer: {
    about: 'Zľavové kódy a akcie zo slovenských e-shopov na jednom mieste. Kupóny berieme priamo od obchodov a affiliate sietí a skončené schovávame.',
    stores: 'Obľúbené obchody',
    categories: 'Kategórie',
    site: 'Kuponmat',
    links: [
      { href: '/zlavove-kupony/', label: 'Všetky kupóny' },
      { href: '/obchody/', label: 'Obchody od A po Ž' },
      { href: '/letaky/', label: 'Akciové letáky' },
      { href: '/black-friday/', label: 'Black Friday' },
      { href: '/blog/', label: 'Magazín' },
      { href: '/kontakt/', label: 'Kontakt' },
    ],
    legal: [
      { href: '/obchodne-podmienky/', label: 'Obchodné podmienky' },
      { href: '/ochrana-osobnych-udajov/', label: 'Ochrana osobných údajov' },
    ],
    disclosure: 'Časť odkazov na e-shopy je affiliate: keď cez ne nakúpite, obchod nám môže zaplatiť províziu. Vás to nič nestojí a na cene ani na zľave sa tým nič nemení.',
    copyright: (y: number) => `© ${y} Kuponmat.sk — zľavové kódy a kupóny`,
    cookies: 'Nastavenia cookies',
  },

  consent: {
    text: 'Používame len nevyhnutné cookies. Analytické meranie zapneme len s vaším súhlasom.',
    accept: 'Povoliť meranie',
    reject: 'Len nevyhnutné',
    aria: 'Nastavenie cookies',
  },

  homeFaq: [
    { q: 'Čo je zľavový kód?', a: 'Zľavový kód (aj promo kód, kupón alebo akciový kód) je kombinácia písmen a číslic, ktorú zadáte pri nákupe v e-shope a získate zľavu na objednávku. Zľava môže byť percentuálna (napr. 20 % z ceny), pevná suma (napr. 10 €) alebo doprava zadarmo.' },
    { q: 'Ako použiť zľavový kód?', a: 'Vyberte si kupón na Kuponmat.sk a kliknite na „Získať kód“. Kód sa vám zobrazí a zároveň sa otvorí stránka e-shopu. Pri dokončení objednávky nájdite pole „Zľavový kód“ alebo „Promo kód“ a vložte doň skopírovaný kód.' },
    { q: 'Sú zľavové kódy na Kuponmat.sk zadarmo?', a: 'Áno, všetky kupóny na Kuponmat.sk sú zadarmo. Nemusíte sa registrovať ani nič platiť.' },
    { q: 'Kde nájdem aktuálne zľavové kupóny?', a: 'Na hlavnej stránke nájdete najnovšie kupóny. Môžete aj vyhľadávať podľa názvu e-shopu, otvoriť stránku konkrétneho obchodu alebo prechádzať kupóny podľa kategórií.' },
    { q: 'Čo robiť, keď zľavový kód nefunguje?', a: 'Skontrolujte, či ste kód zadali bez preklepu a či platí pre tovar v košíku. Niektoré kódy majú obmedzenú platnosť alebo minimálnu hodnotu objednávky. Ak kód stále nefunguje, skúste iný kupón pre rovnaký e-shop a dajte nám vedieť tlačidlom „Nefunguje“.' },
    { q: 'Odkiaľ kupóny beriete?', a: 'Kupóny preberáme z affiliate sietí, s ktorými spolupracujeme, a priamo od obchodov. Zobrazujeme len ponuky, ktoré podľa údajov siete alebo obchodu platia pre Slovensko.' },
  ],

  seo: {
    homeTitle: 'Zľavové kódy a kupóny | Kuponmat.sk',
    homeDesc: 'Aktuálne zľavové kódy, kupóny a akcie zo slovenských e-shopov. Platnosť a podmienky podľa obchodov, skončené ponuky schovávame.',
    suffix: ' | Kuponmat.sk',
  },

  admin: {
    title: 'Administrácia',
  },
} as const;

export type Dict = typeof t;
