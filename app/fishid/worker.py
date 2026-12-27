"""The fish helper. Reads one JSON line per photo, answers with up to three fish. Runs on this computer only, sends nothing anywhere. It makes mistakes: 56% right first time, 76% in its top three."""
import sys, os, json, base64, io
OUT = os.fdopen(os.dup(1), 'w', encoding='utf-8', buffering=1); os.dup2(2, 1); os.environ['HF_HUB_OFFLINE'] = '1'
import numpy as np, torch, open_clip
from PIL import Image
from open_clip.transform import image_transform
B = os.environ.get('FISH_KIT') or os.environ['LOCALAPPDATA'] + '/FishFinder'; N = np.load(B + '/names.npz'); torch.set_num_threads(4); Image.MAX_IMAGE_PIXELS = 4_000_000
C = json.load(open(B + '/bioclip2/open_clip_config.json')); K = C['model_cfg']; V = K['vision_cfg']
from open_clip.model import _build_vision_tower
with torch.device('meta'): EYE = _build_vision_tower(K['embed_dim'], V)
EYE.load_state_dict({k: v.float() for k, v in torch.load(B + '/eye.pt', weights_only=True, mmap=True).items()}, assign=True); EYE.eval(); P = C['preprocess_cfg']
PRE = image_transform(V['image_size'], is_train=False, mean=P['mean'], std=P['std'], interpolation=P.get('interpolation', 'bicubic'), resize_mode=P.get('resize_mode', 'shortest'))
def look(im):
    with torch.inference_mode(): e = torch.nn.functional.normalize(EYE(PRE(im.convert('RGB'))[None]), dim=1).numpy()[0]
    f, o = N['fish'] @ e, N['other'] @ e; s = 60 * f + .4 * N['often']; p = np.exp(s - np.logaddexp.reduce(s)); top = np.argsort(-p)[:3]; gap = float(f.max() - o.max())
    return gap, [dict(sci=str(N['sci'][i]), name=str(N['name'][i]), p=round(float(p[i]), 3)) for i in top]
def answer(im):
    gap, g = look(im); return dict(sure=False, guesses=[]) if gap < 0 or g[0]['p'] < .1 else dict(sure=g[0]['p'] > .5, guesses=g)
if __name__ == '__main__':
    for line in sys.stdin:
        m = {}
        try: m = json.loads(line); r = answer(Image.open(io.BytesIO(base64.b64decode(m['photo'])), formats=['JPEG']))
        except Exception as x: r = dict(error=type(x).__name__)
        OUT.write(json.dumps(dict(id=m.get('id'), **r)) + '\n')
