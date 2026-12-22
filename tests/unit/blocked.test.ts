import { describe, expect, it } from 'vitest';
import { blockedBrand } from '../../src/lib/core/blocked';

describe('blockedBrand (brand opt-outs)', () => {
  it('matches the brand in names, domains, URLs and offer texts', () => {
    expect(blockedBrand('Mixit')).toBe('mixit');
    expect(blockedBrand('MIXIT.PL', 'https://www.mixit.pl/')).toBe('mixit');
    expect(blockedBrand(null, undefined, 'https://www.mixit.sk/')).toBe('mixit');
    expect(blockedBrand('Pri kúpe vybraných produktov MIXIT získate zľavu 10 %.')).toBe('mixit');
    expect(blockedBrand('MojaLekáreň', 'https://www.mojalekaren.sk/produktova-ponuka/mixit-chrumkave-ovocie/')).toBe('mixit');
  });
  it('leaves other stores alone', () => {
    expect(blockedBrand('MojaLekáreň', 'mojalekaren.sk', 'Zľava 10 % na vitamíny')).toBeNull();
    expect(blockedBrand('Mix Market', 'mixmarket.sk')).toBeNull();
    expect(blockedBrand(null, '', undefined)).toBeNull();
  });
});
