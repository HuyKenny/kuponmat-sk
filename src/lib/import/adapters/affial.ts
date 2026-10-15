/**
 * Affial XML feed (https://www.affial.com/kupony_feed.xml). Verified 2026-10-15: <coupons><coupon> with
 * id, locale (cs/sk/hu/en/ro), type, offerName, name, description, code, value, url, img, validFrom, validTill;
 * 43 coupons, 18 with locale 'sk'. The feed carries no tracking link: the adapter appends our PAP affiliate id
 * (a_aid) to the shop URL. Without the AFFIAL_AID secret the link stays 'missing' and the offer goes to review.
 * Campaign approval is unknown from the feed → review until an editor confirms the campaign.
 */
import { judgeSk } from '../../core/market';
import { parseDiscount, parseMinOrderEur } from '../../core/money';
import { parseFeedDate } from '../../core/dates';
import { plainText } from '../../core/text';
import { isSafeOutboundUrl } from '../../core/affiliate';
import type { Adapter, AdapterContext, CampaignDraft, OfferDraft, PageResult } from '../types';
import { xmlRecords } from './util';

const TZ = 'Europe/Prague';

export function affialOffer(c: Record<string, string>, aid: string | undefined): OfferDraft | { skip: string } {
  if ((c.locale ?? '').toLowerCase() !== 'sk') return { skip: `locale ${c.locale ?? '?'}` };
  const name = plainText(c.name ?? '', 300);
  if (!c.id || !name) return { skip: 'chýba id alebo názov' };
  const description = plainText(c.description ?? '', 1500) || null;
  const text = [name, description, c.value].filter(Boolean).join(' ');
  const market = judgeSk({ locale: c.locale, destinationUrl: c.url, campaignName: c.offerName, text, currency: parseDiscount(text)?.currency ?? null });
  if (market.status === 'rejected') return { skip: `nie je pre SK: ${market.reasons.join('; ')}` };
  let affiliateUrl: string | null = null;
  if (aid && c.url && isSafeOutboundUrl(c.url)) {
    const u = new URL(c.url);
    u.searchParams.set('a_aid', aid);
    affiliateUrl = u.toString();
  }
  const code = c.code?.trim() || null;
  const start = parseFeedDate(c.validFrom, TZ, false);
  const end = parseFeedDate(c.validTill, TZ, true);
  const camp: CampaignDraft = {
    externalId: (c.offerName ?? '').toLowerCase().trim() || c.id,
    name: plainText(c.offerName ?? '', 200),
    webUrl: c.url ?? null,
    country: null,
    approval: 'unknown',
    couponAllowed: 'unknown',
    restrictions: null,
    trackingUrl: affiliateUrl,
    deeplinkTemplate: null,
  };
  return {
    externalId: c.id,
    campaign: camp,
    type: code ? 'code' : 'deal',
    title: name,
    description: description && description !== name ? description : null,
    conditions: null,
    code,
    discount: parseDiscount(`${c.value ?? ''} ${name}`),
    minOrderMinor: parseMinOrderEur(text),
    startsAt: start?.ts ?? null,
    endsAt: end?.ts ?? null,
    endsDateOnly: end?.dateOnly ?? false,
    sourceTz: TZ,
    targetUrl: c.url ?? null,
    affiliateUrl,
    exclusive: false,
    market,
    raw: c,
  };
}

export const affialAdapter: Adapter = {
  id: 'affial',
  network: 'affial',
  hosts: ['www.affial.com'],
  requiredSecrets: [],
  fullListing: true,
  async fetchPage(ctx: AdapterContext): Promise<PageResult> {
    const xml = await ctx.http.text('https://www.affial.com/kupony_feed.xml');
    if (!/<coupons[\s>]/.test(xml)) throw new Error('Affial: unexpected response');
    const offers: OfferDraft[] = [];
    const skipped: PageResult['skipped'] = [];
    for (const c of xmlRecords(xml, 'coupon')) {
      const o = affialOffer(c, ctx.secrets.AFFIAL_AID);
      if ('skip' in o) {
        if (!o.skip.startsWith('locale')) skipped.push({ externalId: c.id ?? '', reason: o.skip });
      } else offers.push(o);
    }
    return { offers, skipped, nextCursor: null };
  },
};
