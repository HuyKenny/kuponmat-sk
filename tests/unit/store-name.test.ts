import { describe, expect, it } from 'vitest';
import { dedupeNames, displayName } from '../../src/lib/core/store-name';

const CASES: Array<[string, string, string]> = [
  ['Adidas.sk', 'adidas.sk', 'Adidas'],
  ['Allegro SK', 'allegro.sk', 'Allegro'],
  ['Baumax CZ', 'baumax.cz', 'Baumax'],
  ['FRESHLABELS CZ-SK', 'freshlabels.cz', 'Freshlabels'],
  ['Gavri CZ-SK / Noaton DE', 'gavri.cz', 'Gavri'],
  ['Hauzi CZ,', 'hauzi.cz', 'Hauzi'],
  ['Activa CZ_Bibelot', 'obchod.activa.cz', 'Activa'],
  ['AUKRO', 'aukro.cz', 'Aukro'],
  ['BRASTY.SK', 'brasty.sk', 'Brasty'],
  ['TIPA.EU', 'tipa.sk', 'TIPA'],
  ['CCC.eu', 'ccc.eu', 'CCC'],
  ['JBL.sk', 'jbl.sk', 'JBL'],
  ['Vsetkonamobil CEE', 'vsetkonamobil.sk', 'Vsetkonamobil'],
  ['SikSilk CEE', 'siksilk.com', 'SikSilk'],
  ['Lunaring HU/SK/CZ/PL/RO', 'lunaring.hu', 'Lunaring'],
  ['Ulikeshop HU/SK/CZ/PL/RO', 'ulikeshop.hu', 'Ulikeshop'],
  ['Kryteo.cz/.sk', 'kryteo.cz', 'Kryteo'],
  ['Rehabilitacnipomucky.cz/sk/pl', 'rehabilitacnipomucky.cz', 'Rehabilitacnipomucky'],
  ['IsexshopSK/LolipopCZ/HU', 'isexshop.sk', 'Isexshop'],
  ['Lepší.tv CZ-SK / goNET PL-HR', 'lepsi.tv', 'Lepší'],
  ['Direct Fondee SK', 'fondee.sk', 'Direct Fondee'],
  ['Sky Showtime SK', 'skyshowtime.com', 'Sky Showtime'],
  ['Merkury Market SK', 'merkurymarket.sk', 'Merkury Market'],
  ['Expondo SK', 'expondo.sk', 'Expondo'],
  ['Humanic SK', 'humanic.net', 'Humanic'],
  ['Jeans-shop', 'jeans-shop.sk', 'Jeans Shop'],
  ['Outdoor-Fashion.sk', 'outdoor-fashion.sk', 'Outdoor Fashion'],
  ['Battery-Import.sk', 'battery-import.sk', 'Battery Import'],
  ['Cool-ceny.sk', 'cool-ceny.sk', 'Cool Ceny'],
  ['E-matrac.sk', 'e-matrac.sk', 'E-matrac'],
  ['CoolTopánky.sk', 'cooltopanky.sk', 'Cool Topánky'],
  ['Albatrosmedia.sk', 'albatrosmedia.sk', 'Albatros Media'],
  ['Fanda-NHL.sk', 'fanda-nhl.sk', 'Fanda NHL'],
  ['Nature\'s Finest', 'naturesfinest.sk', "Nature's Finest"],
  ['AHProfi.sk', 'ahprofi.sk', 'AHProfi'],
  ['KrásneVône.sk', 'krasnevone.sk', 'KrásneVône'],
  ['Colorway-shop.sk', 'ad.admitad.com', 'Colorway'],
  ['Sportano.sk', 'c.trackmytarget.com', 'Sportano'],
  ['Namotorku.sk', 'msplanet.cz', 'Namotorku'],
  ['Footshop.sk', 'footshop.sk', 'Footshop'],
  ['Notino.sk', 'notino.sk', 'Notino'],
  ['Zepter Live100', 'live100.cz', 'Zepter Live100'],
];

describe('displayName', () => {
  it.each(CASES)('%s → %s', (raw, domain, expected) => {
    expect(displayName(raw, domain)).toBe(expected);
  });
  it('never returns an empty name and is idempotent', () => {
    for (const [raw, domain, exp] of CASES) {
      expect(displayName(exp, domain).length).toBeGreaterThan(0);
      expect(displayName(displayName(raw, domain), domain)).toBe(displayName(raw, domain));
    }
    expect(displayName('SK', 'x.sk')).toBe('SK');
  });
  it('contains no market tags or TLDs for any case', () => {
    for (const [raw, domain] of CASES) expect(displayName(raw, domain)).not.toMatch(/\b(CZ|SK|CEE)\b|\.(sk|cz|com|eu)\b/);
  });
});

describe('dedupeNames', () => {
  it('adds the domain only when two shops collide', () => {
    const m = dedupeNames([{ id: 1, name: 'Sinsay', domain: 'sinsay.sk' }, { id: 2, name: 'Sinsay', domain: 'sinsay.com' }, { id: 3, name: 'Notino', domain: 'notino.sk' }]);
    expect(m.get(1)).toBe('Sinsay (sinsay.sk)');
    expect(m.get(2)).toBe('Sinsay (sinsay.com)');
    expect(m.get(3)).toBe('Notino');
  });
});
