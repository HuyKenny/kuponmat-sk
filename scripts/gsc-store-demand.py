#!/usr/bin/env python3
"""kuponmat.sk — store pages Google already shows for "X zľavový kód / kupón / zľavy" but below the top 4 (read-only GSC).

    python3 scripts/gsc-store-demand.py [--days 28] [--out tmp/gsc-store-demand.json]

Output: [{"slug", "impressions", "position"}] sorted by impressions; feeds scripts/set-top-demand.ts --gsc, so the homepage
block links first to the stores that are closest to page 1 for coupon queries (weekly, bin/kuponmat-sk-top-demand.sh).
"""
import argparse, datetime, importlib.util, json, re, urllib.parse
import requests

spec = importlib.util.spec_from_file_location('g', '/home/kenny/ai/scripts/uverko/gsc.py')
g = importlib.util.module_from_spec(spec); spec.loader.exec_module(g)
SITE = 'sc-domain:kuponmat.sk'
COUPON = re.compile(r'k[oó]d|kup[oó]n|zľav|zlav|promo|akci')

ap = argparse.ArgumentParser(); ap.add_argument('--days', type=int, default=28); ap.add_argument('--out', default='tmp/gsc-store-demand.json'); a = ap.parse_args()
end = datetime.date.today() - datetime.timedelta(days=2)
start = end - datetime.timedelta(days=a.days - 1)
U = 'https://www.googleapis.com/webmasters/v3/sites/' + urllib.parse.quote(SITE, safe='') + '/searchAnalytics/query'
r = requests.post(U, headers={'Authorization': 'Bearer ' + g.token()}, timeout=90, json={
    'startDate': str(start), 'endDate': str(end), 'dimensions': ['page', 'query'], 'rowLimit': 25000,
    'dimensionFilterGroups': [{'filters': [{'dimension': 'page', 'operator': 'contains', 'expression': '/obchod/'}]}]})
r.raise_for_status()
agg = {}
for row in r.json().get('rows', []):
    page, query = row['keys']
    m = re.match(r'https://kuponmat\.sk/obchod/([a-z0-9-]+)/$', page)
    if not m or not COUPON.search(query):
        continue
    i, w = agg.get(m.group(1), (0, 0.0))
    agg[m.group(1)] = (i + row['impressions'], w + row['position'] * row['impressions'])
out = [{'slug': s, 'impressions': i, 'position': round(w / i, 1)} for s, (i, w) in agg.items() if i >= 10 and 4.5 <= w / i <= 20]
out.sort(key=lambda x: -x['impressions'])
json.dump(out, open(a.out, 'w'), ensure_ascii=False, indent=1)
print(f'{len(out)} store pages at pos 4.5–20 for coupon queries ({start}..{end}) → {a.out}')
for x in out[:15]:
    print(f"  {x['slug']:28} {x['impressions']:5} impr  pos {x['position']}")
