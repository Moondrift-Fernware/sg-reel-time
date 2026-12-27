"""Run once: turns the list of Singapore fish into numbers the helper compares photos with. python fishid/prepare.py"""
import json, os, numpy as np, torch, open_clip
B = os.environ.get('FISH_KIT') or os.environ['LOCALAPPDATA'] + '/FishFinder'; S = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'species.json'), encoding='utf-8'))
OTHER = ['a photo of a person', 'a selfie', 'a photo of the sea', 'a photo of a jetty', 'a photo of food on a plate', 'a photo of a dog', 'a photo of a cat', 'a photo of a room', 'a screenshot of a phone', 'a photo of a fishing rod', 'a photo of a plant', 'a photo of a building', 'a photo of a crab', 'a photo of a prawn', 'a photo of a squid', 'a photo of a bird', 'a photo of text on paper', 'a drawing', 'a photo of the sky', 'a photo of a car', 'a photo of the ground', 'a photo of a fishing lure', 'a photo of a turtle', 'a photo of a snake']
M = open_clip.create_model('local-dir:' + B + '/bioclip2').eval(); tok = open_clip.get_tokenizer('local-dir:' + B + '/bioclip2')
T = [f"a photo of Animalia Chordata {s['cls'] or ''} {s['order'] or ''} {s['family'] or ''} {s['sci']}" + (f" with common name {s['name']}" if s['name'] else '') + '.' for s in S] + OTHER
with torch.inference_mode(): W = torch.cat([torch.nn.functional.normalize(M.encode_text(tok(T[i:i + 64])), dim=1) for i in range(0, len(T), 64)]).numpy()
np.savez(B + '/names.npz', fish=W[:len(S)], other=W[len(S):], sci=np.array([s['sci'] for s in S]), name=np.array([s['name'] or s['sci'] for s in S]), often=np.log([s['n'] + 1 for s in S]))
torch.save({k: v.half() for k, v in M.visual.state_dict().items()}, B + '/eye.pt'); print(len(S), 'fish ready')
