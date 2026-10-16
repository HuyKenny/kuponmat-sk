#!/usr/bin/env python3
"""One-off (16. 10. 2026): remove ".cz"/CZ suffixes from logos of shops that also operate in Slovakia (kuponmat.sk is a Slovak site).
Each entry crops the logo to the left part (keep fraction of width) or paints a white patch over the suffix. lekarenave: the "logo" is a Czech legal
badge → removed (initial letter is shown). Idempotent only per run — run once after reviewing with the contact sheet.
  python3 -I scripts/fix-cz-logos.py --target production [--apply]"""
import hashlib, io, json, os, sys, time, urllib.request
from PIL import Image
target = sys.argv[sys.argv.index('--target') + 1]; apply = '--apply' in sys.argv
if apply and target == 'production' and os.environ.get('KSK_PRODUCTION_APPROVED') != 'yes': sys.exit('production needs KSK_PRODUCTION_APPROVED=yes')
env = {}
for l in open('/home/kenny/ai/credentials/.kuponmat-sk-credentials.env'):
    if '=' in l and not l.startswith('#'): k, v = l.strip().split('=', 1); env[k] = v.strip('"\'')
ACC = env['CF_ACCOUNT_ID']; DB = env['D1_PRODUCTION_ID'] if target == 'production' else env['D1_STAGING_ID']
B = 'kuponmat-sk-media' if target == 'production' else 'kuponmat-sk-media-staging'
H = {'X-Auth-Email': os.environ['CLOUDFLARE_EMAIL'], 'X-Auth-Key': os.environ['CLOUDFLARE_API_KEY']}
API = f'https://api.cloudflare.com/client/v4/accounts/{ACC}'
def d1(sql, p=None):
    r = json.load(urllib.request.urlopen(urllib.request.Request(f'{API}/d1/database/{DB}/query', data=json.dumps({'sql': sql, 'params': p or []}).encode(), headers={**H, 'Content-Type': 'application/json'}), timeout=60)); return r['result'][0]['results']
# domain: ('crop', keep_fraction_of_width) | ('patch', x_from_fraction, y_from_fraction) | ('drop',)
PLAN = {'eobuv': ('crop', 0.77), 'rehabilitacnipomucky': ('crop', 0.795), 'bioflame': ('crop', 0.83), 'kryteo': ('crop', 0.705),
        'kabelecky': ('crop', 0.815), 'krbylevne': ('patch', 0.72, 0.60), 'boardstar': ('crop', 0.80), 'nejlevnejsipneu': ('crop', 0.93), 'lekarenave': ('drop',)}
now = int(time.time())
for dom, how in PLAN.items():
    row = d1('SELECT logo_key FROM brands WHERE root_domain = ?', [dom])[0]
    if how[0] == 'drop':
        print('drop', dom)
        if apply: d1('UPDATE brands SET logo_key = NULL, logo_w = NULL, logo_h = NULL, updated_at = ? WHERE root_domain = ?', [now, dom])
        continue
    im = Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(f"{API}/r2/buckets/{B}/objects/{row['logo_key']}", headers=H)).read())).convert('RGBA')
    w, h = im.size
    if how[0] == 'crop': im = im.crop((0, 0, round(w * how[1]), h))
    else:
        bg = im.getpixel((0, h - 1)); patch = Image.new('RGBA', (w - round(w * how[1]), h - round(h * how[2])), bg if bg[3] else (255, 255, 255, 0))
        im.paste(patch, (round(w * how[1]), round(h * how[2])))
    buf = io.BytesIO(); im.save(buf, 'PNG', optimize=True); png = buf.getvalue()
    key = f"logos/c{hashlib.sha256(png).hexdigest()[:12]}-{dom}.png"
    print('fix', dom, (w, h), '→', im.size)
    if apply:
        urllib.request.urlopen(urllib.request.Request(f'{API}/r2/buckets/{B}/objects/{key}', data=png, method='PUT', headers={**H, 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000, immutable'}), timeout=60).read()
        d1('UPDATE brands SET logo_key = ?, logo_w = ?, logo_h = ?, updated_at = ? WHERE root_domain = ?', [key, im.size[0], im.size[1], now, dom])
if apply: d1("UPDATE settings SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = ? WHERE market = 'sk' AND key = 'data_version'", [now])
print('APPLIED' if apply else 'DRY RUN')
