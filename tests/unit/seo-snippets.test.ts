import { describe, expect, it } from 'vitest';
import { isBannerTitle } from '../../src/lib/import/engine';
import { t, type SerpFacts } from '../../src/i18n/sk';
import { cleanTitle } from '../../src/lib/core/offer-view';

const base: SerpFacts = { n: 0, codes: 0, bestPct: 0, shipEur: null, bf: false, year: 2026, topTitle: null, updated: null, domain: null };

describe('banner creatives are not offers', () => {
  it.each(['1080x1920', '960x1200', 'TOUS PL - FALL - 300X250', 'SK expondo general sale 2025 banner 300x250 SK', 'TOUS PL - Infinity - 160x600'])('%s', (x) => expect(isBannerTitle(x)).toBe(true));
  it.each(['Zľava 10 % na všetko', 'Black Weeks zľavy až 35 %', 'Doprava zadarmo pri nákupe nad 60 €', 'iPhone 17 Pro 256 GB so zľavou'])('%s', (x) => expect(isBannerTitle(x)).toBe(false));
});

describe('store SERP title', () => {
  const m = 'november 2026';
  it('always starts with "{obchod} zľavový kód" and stays ≤ 62 chars', () => {
    for (const f of [base, { ...base, n: 3, codes: 3 }, { ...base, n: 1, bestPct: 30 }, { ...base, n: 1, shipEur: 49 }, { ...base, n: 2, bf: true }]) {
      const x = t.store.serpTitle('Douglas', m, f);
      expect(x.startsWith('Douglas zľavový kód')).toBe(true);
      expect(x.length).toBeLessThanOrEqual(62);
    }
  });
  it('picks the strongest documented hook: value first (the SERP winners lead with it)', () => {
    expect(t.store.serpTitle('Hebe', m, { ...base, n: 2, bf: true })).toBe('Hebe zľavový kód a Black Friday 2026');
    expect(t.store.serpTitle('Hebe', m, { ...base, n: 2, bf: true, bestPct: 40 })).toBe('Hebe zľavový kód: Black Friday až 40 % | 2026');
    expect(t.store.serpTitle('Hebe', m, { ...base, n: 3, codes: 3, bestPct: 20 })).toBe('Hebe zľavový kód až -20 % a kupóny | november 2026');
    expect(t.store.serpTitle('Hebe', m, { ...base, n: 3, bestPct: 20 })).toBe('Hebe zľavový kód a kupóny: až 20 % | november 2026');
    expect(t.store.serpTitle('Hebe', m, { ...base, n: 3, bestPct: 20, bestFixed: 15 })).toBe('Hebe zľavový kód: 15 € / 20 % zľava | november 2026');
    expect(t.store.serpTitle('Hebe', m, { ...base, n: 1, bestFixed: 10 })).toBe('Hebe zľavový kód a kupóny: 10 € zľava | november 2026');
    expect(t.store.serpTitle('Hebe', m, { ...base, n: 3, codes: 3 })).toBe('Hebe zľavový kód: 3 kódy | november 2026');
    expect(t.store.serpTitle('Hebe', m, { ...base, n: 1, shipEur: 39 })).toBe('Hebe zľavový kód a kupóny | doprava zadarmo od 39 €');
    expect(t.store.serpTitle('Hebe', m, base)).toBe('Hebe zľavový kód a kupóny | november 2026');
    expect(t.store.serpTitle('Hebe', m, { ...base, n: 3 })).toBe('Hebe zľavový kód a kupóny: 3 ponuky | november 2026');
    expect(t.store.serpTitle('Bubulákovo', m, { ...base, n: 3 })).toBe('Bubulákovo zľavový kód a kupóny: 3 ponuky | november 2026');
  });
  it('Christmas hook after Black Friday', () => {
    expect(t.store.serpTitle('Hebe', m, { ...base, n: 2, xmas: true, bestPct: 20 })).toBe('Hebe zľavový kód: vianočné zľavy až 20 % | 2026');
    expect(t.store.serpTitle('Hebe', m, { ...base, n: 2, xmas: true })).toBe('Hebe zľavový kód: vianočné zľavy 2026');
  });
  it('ignores values too small to be a hook', () => {
    expect(t.store.serpTitle('Hebe', m, { ...base, n: 1, bestPct: 3, bestFixed: 1 })).toBe('Hebe zľavový kód a kupóny | ' + m);
  });
  it('long names keep the brand + phrase and drop the extras', () => {
    expect(t.store.serpTitle('Veľmi dlhý názov obchodu s doplnkami pre domácnosť', m, { ...base, n: 5, codes: 5 })).toBe('Veľmi dlhý názov obchodu s doplnkami pre domácnosť zľavový kód');
  });
});

describe('store SERP description', () => {
  it('opens with the best offer and uses correct Slovak plurals', () => {
    const d = t.store.serpDesc('Lentiamo', { ...base, n: 2, topTitle: 'Doprava zadarmo pri nákupe od 60 €', domain: 'lentiamo.sk', updated: '7. 11. 2026' });
    expect(d).toBe('Doprava zadarmo pri nákupe od 60 €. Zľavové kódy a kupóny Lentiamo (lentiamo.sk): 2 aktuálne ponuky. Aktualizované 7. 11. 2026.');
    expect(t.store.serpDesc('X', { ...base, n: 1 })).not.toContain('1 aktuálna ponuka');
    expect(t.store.serpDesc('X', { ...base, n: 2 })).toContain('2 aktuálne ponuky');
    expect(t.store.serpDesc('X', { ...base, n: 5, codes: 2 })).toContain('Zľavové kódy a kupóny X: 5 aktuálnych ponúk, z toho 2 kódy');
  });
  it('pads very short descriptions to at least 100 characters without claims', () => {
    const d = t.store.serpDesc('Pilulka', { ...base, n: 3 });
    expect(d.length).toBeGreaterThanOrEqual(100);
    expect(d.length).toBeLessThanOrEqual(158);
    expect(d.startsWith('Zľavové kódy a kupóny Pilulka: 3 aktuálne ponuky.')).toBe(true);
  });
  it('falls back to the daily network check date when no offer is new', () => {
    expect(t.store.serpDesc('Sizeer', { ...base, n: 1, topTitle: 'Doprava zadarmo pri nákupe od 80 €', domain: 'sizeer.sk', checked: '17. 12. 2026' })).toContain('Skontrolované 17. 12. 2026.');
    expect(t.store.serpDesc('Sizeer', { ...base, n: 1, updated: '16. 12. 2026', checked: '17. 12. 2026' })).toContain('Aktualizované 16. 12. 2026.');
  });
  it('a name too long for "a kupóny" keeps the shorter value hook', () => {
    expect(t.store.serpTitle('Najlacnejšie knihy', 'november 2026', { ...base, n: 1, bestPct: 20 })).toBe('Najlacnejšie knihy zľavový kód: až 20 % zľava | november 2026');
  });
  it('never exceeds 158 characters', () => {
    const d = t.store.serpDesc('Obchod', { ...base, n: 12, codes: 4, topTitle: 'A'.repeat(140), domain: 'obchod.sk', updated: '7. 11. 2026' });
    expect(d.length).toBeLessThanOrEqual(158);
  });
  it('a single offer: no "1 aktuálna ponuka", the free-shipping threshold instead (unless the offer already says it)', () => {
    expect(t.store.serpDesc('EMP', { ...base, n: 1, topTitle: 'Výpredaj až 50 %', domain: 'emp-shop.sk', shipEur: 49 })).toMatch(/^Výpredaj až 50 %\. Zľavové kódy a kupóny EMP \(emp-shop\.sk\), doprava zadarmo od 49 €\./);
    expect(t.store.serpDesc('Puella', { ...base, n: 1, topTitle: 'Doprava zadarmo pri nákupe od 40 €', shipEur: 40 })).not.toContain(', doprava zadarmo od 40 €');
  });
  it('no live offer: says so honestly and adds only true facts', () => {
    const d = t.store.serpDesc('CEWE', { ...base, domain: 'cewe.sk', shipEur: 39, lastCode: '30. 11. 2026' });
    expect(d).toBe('Zľavové kódy a kupóny CEWE (cewe.sk): práve bez platného kódu. Doprava zadarmo od 39 €. Posledný kód platil do 30. 11. 2026.');
    expect(t.store.serpDesc('H&M', { ...base, domain: 'hm.com' })).toBe('Zľavové kódy a kupóny H&M (hm.com): práve bez platného kódu. Nové ponuky pridávame po dennej kontrole; zatiaľ pozrite podobné obchody so zľavou.');
    for (const x of [t.store.serpDesc('Obchod s veľmi dlhým názvom pre test', { ...base, domain: 'obchod-s-velmi-dlhym-nazvom.sk', shipEur: 150, lastCode: '30. 11. 2026' })]) expect(x.length).toBeLessThanOrEqual(158);
  });
});

describe('offer title cleanup', () => {
  it.each([
    ['Pri objednávke nad 70€ poštovné neplatíte.', 'Pri objednávke nad 70 € poštovné neplatíte'],
    ['Zľavy do 40%', 'Zľavy do 40 %'],
    ['Všetky špeciálne akcie a súťaže nájdete na tejto stránke!', 'Všetky špeciálne akcie a súťaže nájdete na tejto stránke'],
    ['Zľava 10 % na všetko – coupons', 'Zľava 10 % na všetko'],
    ['20%-ná zľava', '20%-ná zľava'],
  ])('%s', (a, b) => expect(cleanTitle(a)).toBe(b));
});
