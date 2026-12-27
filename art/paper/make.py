"""Makes the worn paper used behind every card: a repeating grain picture and a torn edge.
Run: python art/paper/make.py (needs numpy and pillow). Same numbers in, same paper out."""
import pathlib
import numpy as np
from PIL import Image

OUT = pathlib.Path(__file__).resolve().parents[2] / 'app' / 'public' / 'art'
rng = np.random.default_rng(65)
N = 224


def noise(low, high, stretch=1.0):
    """Noise that repeats without a seam: random waves between two sizes."""
    f = np.fft.fft2(rng.standard_normal((N, N)))
    y, x = np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N, indexing='ij')
    r = np.hypot(x * stretch, y)
    v = np.fft.ifft2(f * ((r >= low) & (r <= high))).real
    return v / v.std()


stains, fibres, grain = noise(1, 5), noise(6, 60, 3.5), noise(60, 160)
shade = 0.030 * stains + 0.020 * fibres + 0.026 * grain
dark = np.clip(shade, 0, 0.16)
light = np.clip(-shade, 0, 0.16)
picture = np.zeros((N, N, 4), np.uint8)
picture[..., :3] = np.where((shade > 0)[..., None], (122, 88, 46), (255, 255, 255))
picture[..., 3] = np.clip((dark * 1.0 + light * 1.9) * 255, 0, 255)
Image.fromarray(picture, 'RGBA').save(OUT / 'grain.webp', quality=30, alpha_quality=20, method=6)

# The torn edge: solid paper above, ragged below. Used as a mask, so it takes any colour.
W, steps = 360, 60
heights = 7 + 2.2 * np.sin(np.arange(steps) / steps * 2 * np.pi * 3) + rng.uniform(-2.6, 2.6, steps)
points = [(i * W / steps, h) for i, h in enumerate(heights)] + [(W, heights[0])]
line = 'L'.join(f'{x:.0f} {y:.1f}' for x, y in points)
(OUT / 'torn.svg').write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="14" viewBox="0 0 {W} 14"><path d="M0 0L{line}V0Z"/></svg>\n',
    newline='\n',
)
