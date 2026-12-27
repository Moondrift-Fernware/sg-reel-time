"""Cuts the moving parts out of the day and night pictures. The art itself is never repainted: only sky is added on top
and the holes behind the moving parts are filled."""
import cv2, numpy as np, os, sys
from scipy import ndimage as N
from PIL import Image, ImageDraw, ImageFilter
E = 240; os.makedirs('out', exist_ok=True)
day = np.asarray(Image.open('day.jpg').convert('RGB')); H, W = day.shape[:2]
yy, xx = np.mgrid[:H, :W]
def draw(f):
    k = Image.new('L', (W, H)); f(ImageDraw.Draw(k)); return np.asarray(k) > 0
P = lambda p: draw(lambda d: d.polygon(p, fill=255))
grow = lambda m, n: N.binary_dilation(m, iterations=n)
def inside(zone, dark, big=True):
    """everything in the zone that the outside can't reach without crossing the dark outline"""
    zone = grow(zone, 9) if big else zone
    wall = (day.max(2) < dark) & zone; wall = N.binary_closing(np.pad(wall, 4), iterations=2)[4:-4, 4:-4]
    lab, _ = N.label(~wall); out = lab == lab[2, 2]
    m = N.binary_opening(~out & zone, iterations=1); lab, _ = N.label(m)
    return N.binary_fill_holes(lab == 1+np.argmax(np.bincount(lab.ravel())[1:]))
fam = inside(P([(296,350),(304,325),(330,290),(395,275),(436,275),(432,235),(452,212),(475,180),(540,158),(590,158),(618,158),(642,176),(638,205),(668,235),(690,260),(700,290),(690,345),(668,360),(676,430),(704,442),(702,478),(660,490),(612,492),(604,524),(556,522),(545,470),(486,470),(486,492),(440,506),(410,498),(340,488),(340,455),(385,450),(376,418),(322,400)]), 150)
rodc = [(636,416),(648,352),(660,310),(690,243),(735,170),(790,115),(846,86)]
rod = draw(lambda d: d.line(rodc, fill=255, width=17, joint='curve')) & (day[..., 0].astype(int) > day[..., 2]+12)
rod = N.binary_closing(rod, iterations=3); fam |= rod
loops = P([(690,250),(735,180),(792,118),(840,88),(852,92),(835,115),(800,140),(748,190),(738,222),(712,258),(700,300),(670,330),(662,318)]) & ~fam
pup = inside(P([(738,300),(745,270),(775,262),(820,245),(870,245),(925,262),(925,300),(948,350),(948,392),(915,405),(888,420),(912,440),(900,474),(868,480),(866,526),(765,532),(756,500),(700,470),(704,425),(755,425),(752,400),(765,390)]), 150)
net = P([(890,452),(918,442),(916,428),(950,414),(1010,412),(1046,420),(1044,450),(1034,500),(1022,540),(1000,553),(968,548),(948,520),(928,474),(896,470)]); pup |= net
fish = inside(P([(978,270),(1000,252),(1050,250),(1120,262),(1136,300),(1136,370),(1128,390),(1162,418),(1100,458),(1082,450),(1080,405),(1040,402),(1010,390),(990,360),(1000,325)]), 185)
hat = inside(P([(372,210),(370,180),(384,150),(384,115),(410,92),(445,92),(520,96),(522,125),(490,170),(440,205),(385,220)]), 165, False)
def pale_in(zone):
    m = N.binary_fill_holes(N.binary_closing((day[..., 0] > 42) & zone, iterations=2)); lab, _ = N.label(m)
    return lab == 1+np.argmax(np.bincount(lab.ravel())[1:])
small = [pale_in(P([(1168,316),(1174,285),(1200,270),(1218,276),(1206,305),(1182,322)])), pale_in(P([(1218,378),(1240,366),(1275,385),(1290,430),(1262,440),(1230,415)]))]
line = draw(lambda d: d.line([(845, 88), (990, 268)], fill=255, width=15)) & ~fish
drop = P([(1030,535),(1125,430),(1150,420),(1205,430),(1222,520),(1232,570),(1222,640),(1120,662),(1022,640)])
soft = lambda m, r=.7: np.asarray(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)))
ip = lambda im, m, r=4: cv2.inpaint(im, m.astype('uint8')*255, r, cv2.INPAINT_TELEA)
# same boxes for day and night, and the same numbers as PARTS in app/public/ui/banner.js
B = {'fish': [976, 252, 1158, 456], 'small1': [1171, 276, 1214, 318], 'small2': [1222, 373, 1287, 439], 'splash': [1018, 416, 1230, 666],
     'pup': [706, 247, 1050, 557], 'family': [301, 76, 854, 518], 'hat': [375, 89, 519, 217]}
def save(n, rgb, al, t):
    b = B[n]; o = al.copy(); o[b[1]:b[3], b[0]:b[2]] = 0; assert o.max() < 40, (n, t, 'sticks out of its box')
    Image.fromarray(np.dstack([rgb, al]).astype('uint8'), 'RGBA').crop(b).save(f'out/{n}-{t}.webp', quality=90, method=6)
for t in sys.argv[1:]:
    a = np.asarray(Image.open(t+'.jpg').convert('RGB')).copy(); g = np.random.default_rng(2)
    f0 = ip(a, (grow(fish, 3) | line))
    # splash = whatever is paler than a smooth sea
    pale = f0.min(2) if t == 'day' else f0[..., 1]
    r = f0[..., 0].astype(float); bg = N.median_filter(r[400:680, 1000:1250], 75); d = np.zeros((H, W)); d[400:680, 1000:1250] = r[400:680, 1000:1250]-bg
    sp = np.clip((d-14)/45, 0, 1)*drop; core = N.binary_fill_holes(N.binary_closing(sp > .5, iterations=4)) & P([(1060,600),(1100,520),(1205,520),(1205,632),(1075,634)]); sp = np.maximum(sp, soft(core, 1.2)/255)
    save('splash', f0, sp*255, t)
    base = a.copy(); big = grow(fish, 6) | (grow(N.binary_fill_holes(sp > .06), 5) & grow(drop, 6)) | P([(1055,640),(1070,575),(1130,500),(1205,505),(1196,630)])
    for m in small: big |= grow(m, 3)
    # fill the sea from the sea around it, never from the fish, otters or jetty
    ok = (~grow(big | line, 5) & ~grow(fam | pup | rod, 6) & (yy > 262) & (xx > 935)).astype(float); ok[(a[..., 0] > a[..., 2])] = 0
    G = lambda q: N.gaussian_filter(q, 14)+1e-3*N.gaussian_filter(q, 60)
    k = G(ok); seafill = np.dstack([G(a[..., i]*ok)/np.maximum(k, 1e-9) for i in range(3)])
    filled = ip(base, line, 5).astype(float); filled[big] = seafill[big]
    sm = np.dstack([N.gaussian_filter(filled[..., i], 4) for i in range(3)]); bl = N.gaussian_filter(big.astype(float), 2.5)[..., None]
    filled = np.where((big | line)[..., None], filled, a); filled = np.clip(filled*(1-bl)+(sm+g.normal(size=(H, W, 1))*2.2)*bl, 0, 255).astype('uint8')
    thin = np.abs(a.astype(int)-cv2.medianBlur(a, 15)).max(2); rz = (grow(rod, 6) | grow(loops & (thin > 16), 3)) & (yy < 330)
    base = ip(filled, rz & ~grow(fam & ~grow(rod, 6), 1), 4); clean = base.copy(); base = ip(base, grow(hat, 2), 4)
    lo = np.clip((thin-16)/40, 0, 1)*loops
    save('family', a, np.maximum(soft(fam), lo*255), t); save('pup', a, soft(pup), t); save('fish', a, soft(fish), t); save('hat', a, soft(hat), t)
    for i, m in enumerate(small): save(f'small{i+1}', a, soft(m), t)
    # more sky above
    top = a[:4].mean(0); lum = top.min(1); cl = N.binary_opening(lum > (110 if t == 'day' else 74), iterations=6); cl[:600] = False
    xs = np.where(cl)[0]; blue = np.median(top[~cl & (np.arange(W) > 150)], 0); print(t, 'cloud', xs.min(), xs.max(), blue)
    sky = np.ones((E, W, 3))*(top*1.); sky[:, cl] = blue; row = np.dstack([N.gaussian_filter1d(sky[0, :, i], 60) for i in range(3)])[0]
    v = np.linspace(1, 0, E)[:, None, None]; end = blue*(.93 if t == 'day' else .86); sky = row[None]*(1-v*.75)+end*v*.75
    n = N.gaussian_filter(g.normal(size=(E, W)), 1.1)*4; sky += n[..., None]
    # finish the cloud that was cut off, using its own colour
    c, hw = (xs.min()+xs.max())/2, (xs.max()-xs.min())/2+3; col = np.median(a[14:46, int(c-hw*.5):int(c+hw*.5)].reshape(-1, 3), 0)
    Y, X = np.mgrid[:E, :W]; wob = N.gaussian_filter(g.normal(size=(E, W)), 5)*22; rr = np.sqrt(((X-c)/hw)**2+((E-Y)/(hw*.62))**2)
    al = np.clip((1-rr)*hw*.62/3+wob*.35, 0, 1)*(np.abs(X-c) < hw+8)
    ccol = np.ones((E, W, 3))*col
    if t == 'night': ccol += (np.exp(-((1-rr)*hw*.62/9)**2)*38)[..., None]
    al = N.gaussian_filter(al, .8)[..., None]; sky = sky*(1-al)+(ccol+n[..., None])*al
    if t == 'night':
        for x, y, s in ((120,60,2.2),(300,150,1.5),(455,40,1.4),(610,190,1.6),(985,120,1.5),(1090,40,2.4),(1235,170,1.7),(40,190,1.4),(1310,70,1.4),(720,95,1.2)):
            sky += (np.exp(-((X-x)**2+(Y-y)**2)/(2*s*s))*170)[..., None]*[1, .96, .8]
    full = np.vstack([np.clip(sky, 0, 255).astype('uint8'), base])
    # soften the join
    j = full[E-4:E+4].astype(float); full[E-3:E+3] = N.gaussian_filter(full[E-12:E+12].astype(float), (3, 0, 0))[9:15]
    Image.fromarray(full).save(f'out/base-{t}.webp', quality=90, method=6)
for t in sys.argv[1:]:   # one flat picture for the small pages, and dad's face for the passport
    f = Image.open(f'out/base-{t}.webp').convert('RGB')
    for n in ('fish', 'splash', 'small1', 'small2', 'pup', 'family', 'hat'): q = Image.open(f'out/{n}-{t}.webp').convert('RGBA'); f.paste(q, (B[n][0], B[n][1]+E), q)
    d = ImageDraw.Draw(f); d.line([(845, 88+E), (987, 268+E)], fill=(143, 146, 152) if t == 'day' else (168, 174, 196), width=3)
    f.save(f'out/still-{t}.webp', quality=88, method=6)
    if t == 'day': f.crop((425, 150+E, 685, 410+E)).resize((200, 200), Image.LANCZOS).save('out/face.webp', quality=88)
