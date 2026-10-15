/**
 * CZ coupon-category (kuponmat.cz WP term) → SK category. Slovak names written by hand, slugs derived from them.
 * Source: GET https://kuponmat.cz/wp-json/wp/v2/coupon-category (2026-10-15, 34 terms). Only the structure is reused —
 * no Czech texts or coupons.
 */
export const CATEGORY_MAP: Array<{ czSlug: string; czId: number; skSlug: string; skName: string; sort: number; hidden?: boolean }> = [
  { czId: 305, czSlug: 'kosmetika-zdravi-vyziva', skSlug: 'kozmetika-zdravie-vyziva', skName: 'Kozmetika, zdravie, výživa', sort: 10 },
  { czId: 316, czSlug: 'dum-a-zahrada', skSlug: 'dom-a-zahrada', skName: 'Dom a záhrada', sort: 20 },
  { czId: 333, czSlug: 'panska-a-damska-moda', skSlug: 'panska-a-damska-moda', skName: 'Pánska a dámska móda', sort: 30 },
  { czId: 303, czSlug: 'elektronika-a-spotrebice', skSlug: 'elektronika-a-spotrebice', skName: 'Elektronika a spotrebiče', sort: 40 },
  { czId: 575, czSlug: 'lekarna-a-zdravi', skSlug: 'lekaren-a-zdravie', skName: 'Lekáreň a zdravie', sort: 50 },
  { czId: 320, czSlug: 'potraviny-a-napoje', skSlug: 'potraviny-a-napoje', skName: 'Potraviny a nápoje', sort: 60 },
  { czId: 307, czSlug: 'sport-a-vybaveni', skSlug: 'sport-a-vybavenie', skName: 'Šport a vybavenie', sort: 70 },
  { czId: 371, czSlug: 'detske-zbozi-a-hracky', skSlug: 'detsky-tovar-a-hracky', skName: 'Detský tovar a hračky', sort: 80 },
  { czId: 327, czSlug: 'sluzby', skSlug: 'sluzby', skName: 'Služby', sort: 90 },
  { czId: 314, czSlug: 'doplnky-hodinky-a-sperky', skSlug: 'doplnky-hodinky-a-sperky', skName: 'Doplnky, hodinky a šperky', sort: 100 },
  { czId: 1654, czSlug: 'moda-a-doplnky', skSlug: 'moda-a-doplnky', skName: 'Móda a doplnky', sort: 110 },
  { czId: 309, czSlug: 'nabytek-a-bydleni', skSlug: 'nabytok-a-byvanie', skName: 'Nábytok a bývanie', sort: 120 },
  { czId: 331, czSlug: 'knihy-filmy-a-hry', skSlug: 'knihy-filmy-a-hry', skName: 'Knihy, filmy a hry', sort: 130 },
  { czId: 379, czSlug: 'cestovani-a-ubytovani', skSlug: 'cestovanie-a-ubytovanie', skName: 'Cestovanie a ubytovanie', sort: 140 },
  { czId: 374, czSlug: 'chovatelske-potreby', skSlug: 'chovatelske-potreby', skName: 'Chovateľské potreby', sort: 150 },
  { czId: 353, czSlug: 'nakupni-galerie', skSlug: 'nakupne-galerie', skName: 'Nákupné galérie', sort: 160 },
  { czId: 351, czSlug: 'telefony-tablety-a-foto', skSlug: 'telefony-tablety-a-foto', skName: 'Telefóny, tablety a foto', sort: 170 },
  { czId: 311, czSlug: 'auto-moto', skSlug: 'auto-moto', skName: 'Auto-moto', sort: 180 },
  { czId: 358, czSlug: 'obuv', skSlug: 'obuv', skName: 'Obuv', sort: 190 },
  { czId: 577, czSlug: 'kvetiny-a-darky', skSlug: 'kvety-a-darceky', skName: 'Kvety a darčeky', sort: 200 },
  { czId: 338, czSlug: 'spodni-pradlo', skSlug: 'spodna-bielizen', skName: 'Spodná bielizeň', sort: 210 },
  { czId: 576, czSlug: 'eroticke-zbozi', skSlug: 'eroticky-tovar', skName: 'Erotický tovar', sort: 220 },
  { czId: 588, czSlug: 'outdoor-a-camping', skSlug: 'outdoor-a-kemping', skName: 'Outdoor a kemping', sort: 230 },
  { czId: 318, czSlug: 'detska-moda', skSlug: 'detska-moda', skName: 'Detská móda', sort: 240 },
  { czId: 584, czSlug: 'zdrava-vyziva-a-superpotraviny', skSlug: 'zdrava-vyziva-a-superpotraviny', skName: 'Zdravá výživa a superpotraviny', sort: 250 },
  { czId: 581, czSlug: 'dilna-naradi-a-stavebniny', skSlug: 'dielna-naradie-a-stavebniny', skName: 'Dielňa, náradie a stavebniny', sort: 260 },
  { czId: 582, czSlug: 'matrace-a-spanek', skSlug: 'matrace-a-spanok', skName: 'Matrace a spánok', sort: 270 },
  { czId: 587, czSlug: 'zvireci-krmivo', skSlug: 'krmivo-pre-zvierata', skName: 'Krmivo pre zvieratá', sort: 280 },
  { czId: 583, czSlug: 'vina-kava-a-delikatesy', skSlug: 'vina-kava-a-delikatesy', skName: 'Vína, káva a delikatesy', sort: 290 },
  { czId: 580, czSlug: 'kancelar-a-papirnictvi', skSlug: 'kancelaria-a-papiernictvo', skName: 'Kancelária a papiernictvo', sort: 300 },
  { czId: 586, czSlug: 'cbd-a-prirodni-relaxace', skSlug: 'cbd-a-prirodna-relaxacia', skName: 'CBD a prírodná relaxácia', sort: 310 },
  { czId: 589, czSlug: 'pracovni-odevy-a-vybaveni', skSlug: 'pracovne-odevy-a-vybavenie', skName: 'Pracovné odevy a vybavenie', sort: 320 },
  { czId: 1751, czSlug: 'kasina', skSlug: 'kasina', skName: 'Kasína', sort: 330, hidden: true },
  { czId: 342, czSlug: 'ostatni', skSlug: 'ostatne', skName: 'Ostatné', sort: 999 },
];

export { BUCKETS } from '../../src/lib/core/buckets';
