"""Run once to add the fish helper. Downloads BioCLIP 2 (1.7 GB, MIT licence) from its official page, keeps the part we need (0.6 GB), and removes the rest."""
import hashlib, os, runpy, shutil, sys, urllib.request
B = os.environ.get('FISH_KIT') or os.environ['LOCALAPPDATA'] + '/FishFinder'; D = B + '/bioclip2'; os.makedirs(D, exist_ok=True); URL = 'https://huggingface.co/imageomics/bioclip-2/resolve/2957b322090f9cb17ae72c71981c7218a28d81e0/'
if os.path.exists(B + '/eye.pt') and os.path.exists(B + '/names.npz'): sys.exit('The fish helper is already set up.')
for f in ('open_clip_config.json', 'tokenizer.json', 'tokenizer_config.json', 'special_tokens_map.json', 'open_clip_model.safetensors'):
    if os.path.exists(f'{D}/{f}'): continue
    print('Downloading', f, flush=True)
    with urllib.request.urlopen(URL + f) as r, open(f'{D}/{f}.part', 'wb') as o: shutil.copyfileobj(r, o, 1 << 20)
    os.replace(f'{D}/{f}.part', f'{D}/{f}')
h = hashlib.sha256()
with open(D + '/open_clip_model.safetensors', 'rb') as f:
    while b := f.read(1 << 20): h.update(b)
if h.hexdigest() != 'b7b2bf6fbc95799e42630e394cf95803892ab447c1a8ab629dbc82fbeaf7dfef': os.remove(D + '/open_clip_model.safetensors'); sys.exit('The download was damaged. Run this again.')
print('Preparing. This can take a few minutes.', flush=True); runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'prepare.py')); os.remove(D + '/open_clip_model.safetensors'); print('Done. The next photo will use it.')
