/**
 * Brands that asked not to be listed on Kuponmat at all (store page, offers incl. expired ones, mentions in texts).
 * Every importer and every store-creating script drops a feed row, campaign or offer that matches one of these,
 * so a network sync never recreates the store. The existing DB rows are kept hidden (store status 'hidden' with
 * 'status' locked, offers 'hidden', hreflang pair 'rejected') and the store URL answers 410 (redirects row + the
 * gone Worker in wrangler.static.jsonc). Same list on kuponmat.cz (WordPress import blacklists).
 *
 * Add a brand: one entry below + hide its rows in D1 + 410 for its store path (docs/OPERATIONS.md → Brand opt-out).
 */
import { normalize } from './text';

export const BLOCKED_BRANDS: ReadonlyArray<{ key: string; since: string; why: string }> = [
  { key: 'mixit', since: '2026-12-22', why: 'Mixit (mixit.sk/.cz/.pl) asked by e-mail to be left out of all Kuponmat sites' },
];

/** The blocked brand key mentioned in any of the texts (name, domain, URL, offer title/description/code), else null. */
export function blockedBrand(...texts: Array<string | null | undefined>): string | null {
  const hay = normalize(texts.filter(Boolean).join(' '));
  if (!hay) return null;
  for (const b of BLOCKED_BRANDS) if (hay.includes(b.key)) return b.key;
  return null;
}
