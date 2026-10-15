/**
 * Is an offer usable in Slovakia? Positive evidence only (the inverse of CZ kmIsSkStore filtering).
 * A Czech coupon is not a Slovak coupon: unclear rows go to editorial review, never straight to the web.
 */
import { hostOf, normalize, tldOf } from './text';

export interface MarketHints {
  campaignCountry?: string | null | undefined;      // network campaign country ('SK', 'CZ', 'other')
  targetedCountries?: string[] | null | undefined;  // CJ targeted-countries
  locale?: string | null | undefined;               // feed locale/lang ('sk', 'cs')
  destinationUrl?: string | null | undefined;       // plain shop URL the offer leads to
  campaignName?: string | null | undefined;
  text?: string | null | undefined;                 // title + description
  currency?: string | null | undefined;             // currency detected in the discount
}

export interface MarketVerdict { status: 'confirmed' | 'unclear' | 'rejected'; reasons: string[] }

const FOREIGN_TLDS = new Set(['cz', 'hu', 'pl', 'ro', 'de', 'at', 'si', 'hr', 'ch', 'it', 'fr', 'bg', 'uk', 'es']);
const FOREIGN_LOCALES = new Set(['cs', 'cz', 'hu', 'pl', 'ro', 'de', 'at', 'en', 'si', 'hr']);

export function judgeSk(h: MarketHints): MarketVerdict {
  const pos: string[] = [];
  const neg: string[] = [];
  const country = (h.campaignCountry ?? '').trim().toUpperCase();
  const targeted = (h.targetedCountries ?? []).map((c) => c.trim().toUpperCase()).filter(Boolean);
  const locale = (h.locale ?? '').trim().toLowerCase();
  const host = hostOf(h.destinationUrl);
  const tld = host ? tldOf(host) : '';
  const name = normalize(h.campaignName ?? '');
  const text = h.text ?? '';

  if (tld === 'sk') pos.push(`cieľová doména ${host}`);
  else if (FOREIGN_TLDS.has(tld)) neg.push(`cieľová doména ${host}`);
  if (country === 'SK') pos.push('kampaň v sieti je pre SK');
  else if (country && country !== 'OTHER' && country !== 'SK') neg.push(`kampaň v sieti je pre ${country}`);
  if (targeted.length) {
    if (targeted.includes('SK')) pos.push(`cielené krajiny: ${targeted.join(', ')}`);
    else neg.push(`cielené krajiny: ${targeted.join(', ')}`);
  }
  if (locale === 'sk') pos.push('jazyk ponuky: sk');
  else if (FOREIGN_LOCALES.has(locale)) neg.push(`jazyk ponuky: ${locale}`);
  if (/\bsk\b|\.sk\b|slovensk/.test(name)) pos.push('názov kampane uvádza SK');
  if (/^\s*SK\s*:/.test(text) || /\bna slovensku\b|\bpre slovensko\b/i.test(text)) pos.push('text ponuky uvádza SK');
  if (h.currency === 'CZK') neg.push('suma v Kč');
  if (/(^|[^\p{L}])(Kč|CZK)(?!\p{L})/u.test(text)) neg.push('text obsahuje Kč');
  // Czech wording: the offer may still be valid in SK, but the text must be checked/rewritten by an editor.
  const czechText = /[ěřůĚŘŮ]|(^|[^\p{L}])(slev[auy]|zdarma)(?!\p{L})/iu.test(text);

  // English wording (international programs): same treatment — an editor writes the Slovak text first.
  const englishText = !/[áäčďéíĺľňóôŕšťúýž]/i.test(text) && /\b(discount|off|everything|shipping|order|store|sale|your|save)\b/i.test(text);

  const verdict = decide();
  if (czechText && verdict.status === 'confirmed') return { status: 'unclear', reasons: [...verdict.reasons, 'text ponuky je po česky — treba preložiť'] };
  if (englishText && verdict.status === 'confirmed') return { status: 'unclear', reasons: [...verdict.reasons, 'text ponuky je po anglicky — treba preložiť'] };
  return verdict;

  function decide(): MarketVerdict {
  // Hard stops: Czech money or a foreign shop domain without any SK destination.
  if (neg.some((r) => r.includes('Kč'))) return { status: 'rejected', reasons: [...neg, ...pos] };
  if (FOREIGN_TLDS.has(tld) && tld !== 'sk' && !pos.some((r) => r.startsWith('cieľová'))) {
    return pos.length ? { status: 'unclear', reasons: [...neg, ...pos] } : { status: 'rejected', reasons: neg };
  }
  // Confirmed = an SK destination, or an SK campaign/locale with a neutral (.com/.eu) destination and no counter-signal.
  if (tld === 'sk' && !neg.some((r) => r.startsWith('jazyk') || r.startsWith('kampaň'))) return { status: 'confirmed', reasons: pos };
  if ((country === 'SK' || locale === 'sk') && !neg.length && pos.length >= 2) return { status: 'confirmed', reasons: pos };
  if (pos.length && !neg.length) return { status: 'unclear', reasons: pos };
  // No positive SK signal at all = not an SK offer (keeps foreign programs out of the review queue).
  if (!pos.length) return { status: 'rejected', reasons: neg.length ? neg : ['žiadny doklad, že ponuka platí pre SK'] };
  return { status: 'unclear', reasons: [...pos, ...neg] };
  }
}
