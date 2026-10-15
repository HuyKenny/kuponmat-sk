/**
 * AffiliatePort / AffiliateClub public coupon feed (https://board.affiliateclub.cz/api/public/coupons).
 * Verified 2026-10-15: JSON array of {id, locale, type: offer|coupon, offerId, offerName, name, code, value,
 * conditions, network, url, validFrom, validTill} — 455 rows, 75 with locale 'sk'. No auth; needs a browser-like
 * request with Referer (bot protection answers 404 to HEAD/curl defaults). Dates 'YYYY-MM-DD HH:MM:SS' without
 * zone (Czech network → Europe/Prague). Tracking link https://tracking.affiliateport.eu/click?o={offerId}&a={partner}
 * — the network ignores url= deep links, so every offer lands on the shop's default page.
 * The feed lists every coupon of the network (not only approved ones) → campaign approval stays 'unknown'
 * until an editor confirms it in the admin.
 */
import { judgeSk } from '../../core/market';
import { parseDiscount, parseMinOrderEur } from '../../core/money';
import { parseFeedDate } from '../../core/dates';
import { plainText } from '../../core/text';
import type { Adapter, AdapterContext, CampaignDraft, OfferDraft, PageResult } from '../types';

const TZ = 'Europe/Prague';

export interface ApCoupon {
  id: string | number;
  locale?: string;
  type?: string;
  offerId?: string | number;
  offerName?: string;
  name?: string;
  code?: string | null;
  value?: string | null;
  conditions?: string | null;
  network?: string;
  url?: string | null;
  validFrom?: string | null;
  validTill?: string | null;
}

export function apOffer(c: ApCoupon, partnerId: string | undefined): OfferDraft | { skip: string } {
  if ((c.locale ?? '').toLowerCase() !== 'sk') return { skip: `locale ${c.locale ?? '?'}` };
  const name = plainText(c.name ?? '', 300);
  if (!name || !c.offerId) return { skip: 'chýba názov alebo offerId' };
  const conditions = plainText(c.conditions ?? '', 1000) || null;
  const text = [name, c.value, conditions].filter(Boolean).join(' ');
  const market = judgeSk({ locale: c.locale, destinationUrl: c.url, campaignName: c.offerName, text, currency: parseDiscount(text)?.currency ?? null });
  if (market.status === 'rejected') return { skip: `nie je pre SK: ${market.reasons.join('; ')}` };
  const code = c.code?.trim() || null;
  const start = parseFeedDate(c.validFrom, TZ, false);
  const end = parseFeedDate(c.validTill, TZ, true);
  const camp: CampaignDraft = {
    externalId: String(c.offerId),
    name: plainText(c.offerName ?? String(c.offerId), 200),
    webUrl: c.url ?? null,
    country: null,
    approval: 'unknown',
    couponAllowed: 'unknown',
    restrictions: c.network && c.network !== 'affilclub' ? `sub-network: ${c.network}` : null,
    trackingUrl: partnerId ? `https://tracking.affiliateport.eu/click?o=${encodeURIComponent(String(c.offerId))}&a=${encodeURIComponent(partnerId)}` : null,
    deeplinkTemplate: null,
  };
  return {
    externalId: String(c.id),
    campaign: camp,
    type: code ? 'code' : 'deal',
    title: name,
    description: null,
    conditions: conditions && conditions !== name ? conditions : null,
    code,
    discount: parseDiscount(`${c.value ?? ''} ${name}`),
    minOrderMinor: parseMinOrderEur(text),
    startsAt: start?.ts ?? null,
    endsAt: end?.ts ?? null,
    endsDateOnly: end?.dateOnly ?? false,
    sourceTz: TZ,
    targetUrl: c.url ?? null,
    affiliateUrl: camp.trackingUrl,
    exclusive: false,
    market,
    raw: c,
  };
}

export const affiliateportAdapter: Adapter = {
  id: 'affiliateport',
  network: 'affiliateport',
  hosts: ['board.affiliateclub.cz'],
  requiredSecrets: [],
  fullListing: true,
  async fetchPage(ctx: AdapterContext): Promise<PageResult> {
    const data = await ctx.http.json<ApCoupon[] | { data?: ApCoupon[] }>('https://board.affiliateclub.cz/api/public/coupons', {
      headers: { referer: 'https://kuponmat.sk/', 'user-agent': 'Mozilla/5.0 (compatible; KuponmatSK-import/1.0)' },
    });
    const list = Array.isArray(data) ? data : data.data ?? [];
    if (!Array.isArray(list)) throw new Error('AffiliatePort: unexpected response');
    const offers: OfferDraft[] = [];
    const skipped: PageResult['skipped'] = [];
    for (const c of list) {
      const o = apOffer(c, ctx.secrets.AFFILIATEPORT_PARTNER_ID);
      if ('skip' in o) {
        if (!o.skip.startsWith('locale')) skipped.push({ externalId: String(c.id), reason: o.skip });
      } else offers.push(o);
    }
    return { offers, skipped, nextCursor: null };
  },
};
