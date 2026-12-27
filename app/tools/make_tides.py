"""Builds tide heights and current estimates. Run each part, then 'join'.
   python make_tides.py part <name>   |   python make_tides.py join
Needs: pip install utide pandas numpy scipy"""
import sys, json, pathlib, warnings
import numpy as np, pandas as pd, utide
warnings.filterwarnings('ignore')
HERE = pathlib.Path(__file__).resolve().parent
EV, OUT = HERE.parent.parent / 'evidence', HERE.parent / 'data'
START, END, STEP = '2026-12-01', '2028-01-08', 30      # Singapore time, minutes
# name: (file, train until, test from, kind)
PARTS = {
 'tide_south':   ('tp.csv', ('2021', '2022'), ('2023', '2023'), 'gauge'),
 'tide_north':   ('jb.csv', ('2011', '2012'), ('2013', '2013'), 'gauge'),
 'tide_east':    ('om_changi.json', ('2025', '2026-09'), ('2026-10', '2026-12'), 'level'),
 'cur_bedok':    ('om_bedok.json', ('2025', '2026-09'), ('2026-10', '2026-12'), 'current'),
 'cur_labrador': ('om_labrador.json', ('2025', '2026-09'), ('2026-10', '2026-12'), 'current'),
 'cur_changi':   ('om_changi.json', ('2025', '2026-09'), ('2026-10', '2026-12'), 'current'),
}
def load(f, kind):
    if kind == 'gauge':
        d = pd.read_csv(EV / f, skiprows=[1]); d.time = pd.to_datetime(d.time).dt.tz_localize(None)
        s = d.set_index('time').sea_level / 1000
        return s[(s > -5) & (s < 10)].astype(float), None
    d = pd.DataFrame(json.load(open(EV / f))['hourly']); d.index = pd.to_datetime(d.pop('time')); d = d.dropna()
    if kind == 'level': return d.sea_level_height_msl, None
    a = np.radians(d.ocean_current_direction); u, v = d.ocean_current_velocity*np.sin(a), d.ocean_current_velocity*np.cos(a)
    _, E = np.linalg.eigh(np.cov(u, v)); ax = E[:, 1] * (1 if E[0, 1] > 0 else -1)      # positive = flowing towards the east
    return u*ax[0] + v*ax[1], float(np.degrees(np.arctan2(ax[0], ax[1])) % 360)
def part(n):
    f, tr, te, kind = PARTS[n]; s, axis = load(f, kind)
    fit = lambda x: utide.solve(x.index, x.values, lat=1.3, verbose=False, trend=False)
    t = s[te[0]:te[1]]; p = utide.reconstruct(t.index, fit(s[tr[0]:tr[1]]), verbose=False).h
    q = {'rmse': round(float(np.sqrt(np.mean((t.values-p)**2))), 3), 'corr': round(float(np.corrcoef(t, p)[0, 1]), 3), 'hours': len(t)}
    full = s[tr[0]:te[1]]; ix = pd.date_range(START, END, freq=f'{STEP}min', inclusive='left')
    h = utide.reconstruct(ix - pd.Timedelta(hours=8), fit(full), verbose=False).h
    if kind != 'current': h = h - full.mean()
    OUT.mkdir(exist_ok=True)
    json.dump({'kind': kind, 'axis': axis, 'check': q, 'v': [round(float(x)*100) for x in h]}, open(OUT / f'_{n}.json', 'w'))
    print(n, q, 'axis', axis)
def join():
    o = {'start': START + 'T00:00:00+08:00', 'stepMin': STEP, 'series': {n: json.load(open(OUT / f'_{n}.json')) for n in PARTS}}
    json.dump(o, open(OUT / 'tides.json', 'w'), separators=(',', ':')); print('joined', (OUT / 'tides.json').stat().st_size)
part(sys.argv[2]) if sys.argv[1] == 'part' else join()
