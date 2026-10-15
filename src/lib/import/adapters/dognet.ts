/**
 * Dognet API (https://api.app.dognet.com/api/v1). Verified 2026-10-15 with the kuponmat.cz channel:
 *  - POST /auth/login {email,password} → {success, token, user}; then Authorization: Bearer
 *  - GET /ad-channels → our channel by code; POST /coupons/filter {ad_channel_id, from_joined_campaigns:true,
 *    filter:[{validity:{eq:'present'}}], expand:'campaign'} ?page&per-page → {data:[…], meta:{last_page,total}}
 *  - coupon: {id, campaign_id, code, countries[], description, discount_value, url (go.dognet.com/?…&url=), valid_from,
 *    valid_to, campaign:{id,name,url}}
 * The channel is registered for kuponmat.cz and joined only 7 SK campaigns → the 'dognet-sk' source stays
 * disabled until kuponmat.sk has its own channel (docs/BLOCKERS.md). Links on go.dognet.com ARE affiliate links.
 */
import { judgeSk } from '../../core/market';
import { parseDiscount, parseMinOrderEur } from '../../core/money';
import { parseFeedDate } from '../../core/dates';
import { plainText } from '../../core/text';
import type { Adapter, AdapterContext, CampaignDraft, OfferDraft, PageResult } from '../types';

const BASE = 'https://api.app.dognet.com/api/v1';
const TZ = 'Europe/Bratislava';

interface DognetCoupon {
  id: number;
  campaign_id: number;
  code?: string | null;
  countries?: Array<{ code?: string } | string> | null;
  description?: string | null;
  detailed_description?: string | null;
  url?: string | null;
  valid_from?: string | null;
  valid_to?: string | null;
  campaign?: { id: number; name?: string; url?: string } | null;
}

function destOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).searchParams.get('url');
  } catch {
    return null;
  }
}

export function dognetOffer(c: DognetCoupon): OfferDraft | { skip: string } {
  const text = plainText(c.description ?? '', 1500);
  if (!text) return { skip: 'chýba text ponuky' };
  const countries = (c.countries ?? []).map((x) => (typeof x === 'string' ? x : x.code ?? '')).filter(Boolean);
  const dest = destOf(c.url) ?? c.campaign?.url ?? null;
  const market = judgeSk({ targetedCountries: countries.length ? countries : null, destinationUrl: dest, campaignName: c.campaign?.name, text, currency: parseDiscount(text)?.currency ?? null });
  if (market.status === 'rejected') return { skip: `nie je pre SK: ${market.reasons.join('; ')}` };
  const camp: CampaignDraft = {
    externalId: String(c.campaign_id),
    name: plainText(c.campaign?.name ?? String(c.campaign_id), 200).replace(/\s*\(pôvodn[ée][^)]*\)/i, ''),
    webUrl: c.campaign?.url ?? null,
    country: countries.join(', ') || null,
    approval: 'approved', // from_joined_campaigns = true
    couponAllowed: 'unknown',
    restrictions: null,
    trackingUrl: null,
    deeplinkTemplate: null,
  };
  const code = c.code?.trim() || null;
  const start = parseFeedDate(c.valid_from, TZ, false);
  const end = parseFeedDate(c.valid_to, TZ, true);
  return {
    externalId: String(c.id),
    campaign: camp,
    type: code ? 'code' : 'deal',
    title: text.length > 160 ? text.slice(0, 157) + '…' : text,
    description: plainText(c.detailed_description ?? '', 1500) || null,
    conditions: null,
    code,
    discount: parseDiscount(text),
    minOrderMinor: parseMinOrderEur(text),
    startsAt: start?.ts ?? null,
    endsAt: end?.ts ?? null,
    endsDateOnly: end?.dateOnly ?? false,
    sourceTz: TZ,
    targetUrl: dest,
    affiliateUrl: c.url ?? null,
    exclusive: false,
    market,
    raw: c,
  };
}

export const dognetAdapter: Adapter = {
  id: 'dognet',
  network: 'dognet',
  hosts: ['api.app.dognet.com'],
  requiredSecrets: ['DOGNET_EMAIL', 'DOGNET_PASSWORD', 'DOGNET_CHANNEL_CODE'],
  fullListing: true,
  async fetchPage(ctx: AdapterContext, cursor: string | null): Promise<PageResult> {
    const login = await ctx.http.json<{ token?: string }>(`${BASE}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: ctx.secrets.DOGNET_EMAIL, password: ctx.secrets.DOGNET_PASSWORD }),
    });
    if (!login.token) throw new Error('Dognet: login failed');
    const auth = { authorization: `Bearer ${login.token}`, 'content-type': 'application/json' };
    const ch = await ctx.http.json<{ data?: Array<{ id: number; code?: string }> }>(`${BASE}/ad-channels?page=1&per-page=50`, { headers: auth });
    const channel = (ch.data ?? []).find((c) => (c.code ?? '').toLowerCase() === (ctx.secrets.DOGNET_CHANNEL_CODE ?? '').toLowerCase());
    if (!channel) throw new Error('Dognet: channel not found');
    const page = cursor ? Number(cursor) : 1;
    const r = await ctx.http.json<{ data?: DognetCoupon[]; meta?: { last_page?: number } }>(`${BASE}/coupons/filter?page=${page}&per-page=50`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ ad_channel_id: channel.id, from_joined_campaigns: true, filter: [{ validity: { eq: 'present' } }], expand: 'campaign' }),
    });
    const offers: OfferDraft[] = [];
    const skipped: PageResult['skipped'] = [];
    for (const c of r.data ?? []) {
      const o = dognetOffer(c);
      if ('skip' in o) skipped.push({ externalId: String(c.id), reason: o.skip });
      else offers.push(o);
    }
    const last = Number(r.meta?.last_page ?? page);
    return { offers, skipped, nextCursor: page < last ? String(page + 1) : null };
  },
};
