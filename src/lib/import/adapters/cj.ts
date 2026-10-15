/**
 * CJ link-search v2 (https://link-search.api.cj.com/v2/link-search), XML. Verified 2026-10-15:
 *  - auth: Authorization: Bearer <personal access token>; website-id = the PID links are generated for
 *  - advertiser-ids=joined → only programs we are joined to (relationship-status 'joined')
 *  - promotion-type 'coupon' and 'free shipping'; records-per-page 100; total-matched in <links>
 *  - promotion-start/end-date like '2026-12-30 23:00:00.0' are UTC (= midnight CET in the sample)
 *  - no country filter in the API: targeted-countries per link ('CZ, SK') decides the market
 *  - clickUrl = tracking link; deep links: clickUrl?url=<encoded> when allow-deep-linking=true
 */
import { judgeSk } from '../../core/market';
import { parseDiscount, parseMinOrderEur } from '../../core/money';
import { parseFeedDate } from '../../core/dates';
import { plainText } from '../../core/text';
import type { Adapter, AdapterContext, CampaignDraft, OfferDraft, PageResult } from '../types';
import { xmlRecords } from './util';

const TYPES = ['coupon', 'free shipping'] as const;

export function cjOffer(l: Record<string, string>): OfferDraft | { skip: string } {
  const id = l['link-id'];
  if (!id) return { skip: 'chýba link-id' };
  const targeted = (l['targeted-countries'] ?? '').split(',').map((s) => s.trim()).filter((s) => s && s !== 'null');
  const text = plainText(l['description'] || l['link-name'] || '', 1500);
  if (!text) return { skip: 'chýba text ponuky' };
  const camp: CampaignDraft = {
    externalId: l['advertiser-id'] ?? '',
    name: plainText(l['advertiser-name'] ?? '', 200),
    webUrl: null,
    country: null,
    approval: l['relationship-status'] === 'joined' ? 'approved' : 'not_joined',
    couponAllowed: 'unknown',
    restrictions: null,
    trackingUrl: null,
    deeplinkTemplate: null,
  };
  const market = judgeSk({ targetedCountries: targeted, destinationUrl: l['destination'], campaignName: camp.name, text, currency: parseDiscount(text)?.currency ?? null });
  if (market.status === 'rejected') return { skip: `nie je pre SK: ${market.reasons.join('; ')}` };
  const code = l['coupon-code']?.trim() || null;
  const start = parseFeedDate(l['promotion-start-date'], 'UTC', false);
  const end = parseFeedDate(l['promotion-end-date'], 'UTC', true);
  const click = l['clickUrl'] || null;
  if (click && l['allow-deep-linking'] === 'true') camp.deeplinkTemplate = `${click}?url={url}`;
  camp.trackingUrl = click;
  const title = plainText((l['link-name'] && l['link-name'] !== l['description'] ? l['description'] : text).replace(/^[^_]{2,30}_/, ''), 160);
  return {
    externalId: id,
    campaign: camp,
    type: code ? 'code' : 'deal',
    title,
    description: text !== title ? text : null,
    conditions: null,
    code,
    discount: parseDiscount(text) ?? (l['promotion-type']?.toLowerCase() === 'free shipping' ? { kind: 'free_shipping', value: null, currency: null, upTo: false } : null),
    minOrderMinor: parseMinOrderEur(text),
    startsAt: start?.ts ?? null,
    endsAt: end?.ts ?? null,
    endsDateOnly: false,
    sourceTz: 'UTC',
    targetUrl: l['destination'] || null,
    affiliateUrl: click,
    exclusive: false,
    market,
    raw: { ...l, 'link-code-html': undefined, 'link-code-javascript': undefined },
  };
}

export const cjAdapter: Adapter = {
  id: 'cj',
  network: 'cj',
  hosts: ['link-search.api.cj.com'],
  requiredSecrets: ['CJ_API_KEY', 'CJ_WEBSITE_ID'],
  fullListing: true,
  async fetchPage(ctx: AdapterContext, cursor: string | null): Promise<PageResult> {
    const [ti, p] = (cursor ?? '0:1').split(':').map(Number) as [number, number];
    const type = TYPES[ti]!;
    const q = new URLSearchParams({ 'website-id': ctx.secrets.CJ_WEBSITE_ID ?? '', 'promotion-type': type, 'advertiser-ids': 'joined', 'records-per-page': '100', 'page-number': String(p) });
    const xml = await ctx.http.text(`https://link-search.api.cj.com/v2/link-search?${q}`, { headers: { authorization: `Bearer ${ctx.secrets.CJ_API_KEY ?? ''}` } });
    const total = Number(/total-matched="(\d+)"/.exec(xml)?.[1] ?? '0');
    if (!/<cj-api>/.test(xml)) throw new Error('CJ: unexpected response');
    const offers: OfferDraft[] = [];
    const skipped: PageResult['skipped'] = [];
    for (const l of xmlRecords(xml, 'link')) {
      const o = cjOffer(l);
      if ('skip' in o) skipped.push({ externalId: l['link-id'] ?? '', reason: o.skip });
      else offers.push(o);
    }
    const morePages = p * 100 < total && p < 20;
    const next = morePages ? `${ti}:${p + 1}` : ti + 1 < TYPES.length ? `${ti + 1}:1` : null;
    return { offers, skipped, nextCursor: next };
  },
};
