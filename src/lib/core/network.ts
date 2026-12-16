/**
 * Contextual links to sister sites (same owner; Kenny 2. 11. 2026): only in page text, never in the footer or
 * navigation, at most one per page, and never to a page that links back here (see ~/ai/seo/linkbuilding/graf.md).
 * Incoming: kuzelnemiesta.sk gift article for men → /kupony/sport-a-vybavenie/.
 */
export const SISTER_CATEGORY: Record<string, string> = {
  'kvety-a-darceky':
    '<p>Hľadáte namiesto vecného darčeka skôr zážitok, napríklad wellness pre dvoch, let balónom alebo degustáciu? Zážitkové darčeky od Zľavomatu a Adropu prehľadne porovnáva náš sesterský web <a href="https://kuzelnemiesta.sk/zazitkove-darceky/" rel="nofollow">Kúzelné miesta</a>.</p>',
};
