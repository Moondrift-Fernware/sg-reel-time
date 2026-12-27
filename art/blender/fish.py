"""The fish for the book, one per body shape. blender -b --gpu-backend vulkan -P fish.py -- [names] [quick]"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from kit import ball, camera, material, mesh, render, reset, srgb, sun

ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
QUICK = "quick" in ARGS

# Outline points run nose to tail: (x, top, bottom, half width). Colours: back, side, belly, fins.
FISH = {
    "fish": dict(body=[(-1, 0.02, -0.02, 0.01), (-0.86, 0.2, -0.12, 0.1), (-0.6, 0.42, -0.26, 0.18), (-0.25, 0.54, -0.36, 0.21), (0.15, 0.46, -0.33, 0.17), (0.5, 0.25, -0.2, 0.1), (0.74, 0.11, -0.1, 0.045), (0.84, 0.11, -0.1, 0.03)],
        colors=("#a83226", "#e4664a", "#fbd3b8", "#d9452f"), tail=(0.4, 0.42, 0.13), dorsal=(-0.45, 0.62, 0.24, 9), anal=(0.12, 0.55, 0.2), bars=None),
    "tuna": dict(body=[(-1, 0.0, -0.02, 0.01), (-0.82, 0.14, -0.12, 0.1), (-0.5, 0.29, -0.25, 0.18), (-0.1, 0.33, -0.29, 0.2), (0.35, 0.2, -0.18, 0.13), (0.68, 0.06, -0.06, 0.045), (0.84, 0.035, -0.035, 0.02)],
        colors=("#1f4f78", "#8fb7c9", "#f3f6f2", "#e5b63c"), tail=(0.36, 0.52, 0.27), dorsal=(-0.2, 0.3, 0.2, 5), anal=(0.12, 0.42, 0.18), bars=None),
    "long": dict(body=[(-1.05, 0.01, -0.02, 0.01), (-0.85, 0.07, -0.06, 0.05), (-0.5, 0.15, -0.14, 0.11), (0, 0.17, -0.17, 0.12), (0.5, 0.12, -0.12, 0.08), (0.82, 0.06, -0.06, 0.03)],
        colors=("#3f6f63", "#9fc4b4", "#f0f4e6", "#6d8f6a"), tail=(0.28, 0.27, 0.12), dorsal=(0.05, 0.6, 0.14, 6), anal=(0.15, 0.6, 0.12), bars=("#35594f", 7)),
    "deep": dict(body=[(-0.95, 0.02, -0.03, 0.01), (-0.82, 0.24, -0.17, 0.1), (-0.5, 0.52, -0.4, 0.17), (-0.1, 0.58, -0.46, 0.18), (0.3, 0.38, -0.34, 0.13), (0.62, 0.14, -0.13, 0.05), (0.8, 0.1, -0.1, 0.025)],
        colors=("#6d7d86", "#c9d2d2", "#fbfaf0", "#c9a54a"), tail=(0.38, 0.42, 0.17), dorsal=(-0.42, 0.56, 0.24, 9), anal=(0.05, 0.55, 0.18), bars=None),
    "eel": dict(body=[(-1.12, 0.02, -0.02, 0.02), (-0.95, 0.12, -0.09, 0.08), (-0.6, 0.15, -0.14, 0.11), (0, 0.13, -0.13, 0.1), (0.5, 0.1, -0.1, 0.07), (0.95, 0.04, -0.04, 0.02)],
        colors=("#5a4a2c", "#a38a4b", "#e8d9a6", "#7b683a"), tail=(0.12, 0.07, 0.0), dorsal=(-0.45, 0.93, 0.09, 0), anal=(-0.1, 0.93, 0.07), bars=None, spots="#3c3019", wavy=0.13),
    "flat": dict(body=[(-0.98, 0.0, -0.03, 0.01), (-0.82, 0.26, -0.2, 0.07), (-0.45, 0.56, -0.5, 0.12), (0, 0.64, -0.6, 0.13), (0.4, 0.44, -0.42, 0.09), (0.7, 0.13, -0.13, 0.04), (0.82, 0.1, -0.1, 0.02)],
        colors=("#4b6a8a", "#d9dfd6", "#fbf6e4", "#e3a72f"), tail=(0.32, 0.34, 0.08), dorsal=(-0.3, 0.6, 0.2, 9), anal=(-0.15, 0.6, 0.2), bars=("#2f4358", 3.2)),
    "puff": dict(body=[(-0.9, 0.05, -0.06, 0.04), (-0.78, 0.22, -0.24, 0.2), (-0.45, 0.48, -0.56, 0.46), (-0.05, 0.52, -0.62, 0.5), (0.3, 0.36, -0.42, 0.34), (0.58, 0.15, -0.16, 0.12), (0.78, 0.09, -0.09, 0.04)],
        colors=("#7a6a35", "#d8b04a", "#fff7e2", "#cf8f35"), tail=(0.28, 0.24, 0.02), dorsal=(0.3, 0.56, 0.2, 0), anal=(0.32, 0.56, 0.16), bars=None, spots="#4c3d1e", spines=True),
    "cat": dict(body=[(-1, 0.02, -0.06, 0.08), (-0.84, 0.15, -0.14, 0.24), (-0.5, 0.25, -0.24, 0.24), (0, 0.23, -0.24, 0.17), (0.5, 0.13, -0.14, 0.09), (0.8, 0.09, -0.08, 0.03)],
        colors=("#4d4a48", "#8c8580", "#efe6da", "#6a625d"), tail=(0.34, 0.36, 0.17), dorsal=(-0.35, -0.02, 0.32, 3), anal=(0.2, 0.55, 0.15), bars=None, whiskers=True),
    "goby": dict(body=[(-0.95, 0.03, -0.06, 0.08), (-0.85, 0.19, -0.13, 0.19), (-0.55, 0.24, -0.18, 0.2), (0, 0.19, -0.17, 0.14), (0.5, 0.13, -0.12, 0.09), (0.78, 0.1, -0.1, 0.03)],
        colors=("#6b5136", "#b88f5c", "#f0dfb8", "#d6a054"), tail=(0.3, 0.2, -0.05), dorsal=(-0.35, 0.62, 0.25, 7), anal=(0.05, 0.6, 0.14), bars=("#4d3823", 6), eyes_up=True),
    "shark": dict(body=[(-1.08, 0.05, -0.0, 0.03), (-0.88, 0.14, -0.1, 0.13), (-0.5, 0.24, -0.2, 0.19), (0, 0.23, -0.2, 0.17), (0.5, 0.11, -0.1, 0.08), (0.85, 0.07, -0.02, 0.03)],
        colors=("#4f6675", "#8399a5", "#f4f3ec", "#566d7b"), tail=(0.45, 0.6, 0.28), dorsal=(-0.22, 0.16, 0.36, 0), anal=(0.4, 0.55, 0.1), bars=None, shark=True),
}


def ease(points, n=70):
    """Smooth curve through the outline points (Catmull-Rom)."""
    out = []
    p = [points[0], *points, points[-1]]
    for i in range(1, len(p) - 2):
        for k in range(n // (len(points) - 1)):
            t = k / (n // (len(points) - 1))
            out.append(tuple(0.5 * (2 * p[i][c] + (p[i + 1][c] - p[i - 1][c]) * t + (2 * p[i - 1][c] - 5 * p[i][c] + 4 * p[i + 1][c] - p[i + 2][c]) * t * t + (3 * p[i][c] - p[i - 1][c] - 3 * p[i + 1][c] + p[i + 2][c]) * t**3) for c in range(4)))
    return [*out, points[-1]]


def skin(spec):
    """Dark back to pale belly, with scales, and bars or spots where the fish has them."""
    back, side, belly, _ = spec["colors"]
    m = material("skin", side, 0.3, coat=0.7)
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    new, wire = nt.nodes.new, nt.links.new
    co, sep, mr, ramp = new("ShaderNodeTexCoord"), new("ShaderNodeSeparateXYZ"), new("ShaderNodeMapRange"), new("ShaderNodeValToRGB")
    top, low = max(b[1] for b in spec["body"]), min(b[2] for b in spec["body"])
    mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value = low, top
    wire(co.outputs["Object"], sep.inputs[0])
    wire(sep.outputs["Z"], mr.inputs["Value"])
    wire(mr.outputs[0], ramp.inputs["Fac"])
    e = ramp.color_ramp.elements
    e[0].position, e[0].color, e[1].position, e[1].color = 0.16, srgb(belly), 0.88, srgb(back)
    mid = e.new(0.5)
    mid.color = srgb(side)
    color = ramp.outputs["Color"]

    def over(mask, tone, amount):
        nonlocal color
        mul, mix = new("ShaderNodeMath"), new("ShaderNodeMix")
        mul.operation, mul.inputs[1].default_value, mix.data_type = "MULTIPLY", amount, "RGBA"
        wire(mask, mul.inputs[0])
        wire(mul.outputs[0], mix.inputs["Factor"])
        wire(color, mix.inputs["A"])
        mix.inputs["B"].default_value = srgb(tone)
        color = mix.outputs["Result"]

    def cut(value, a, b):
        r = new("ShaderNodeMapRange")
        r.inputs["From Min"].default_value, r.inputs["From Max"].default_value = a, b
        wire(value, r.inputs["Value"])
        return r.outputs[0]

    if spec.get("bars"):
        w = new("ShaderNodeTexWave")
        w.inputs["Scale"].default_value, w.inputs["Distortion"].default_value, w.inputs["Detail Scale"].default_value = spec["bars"][1] / 3.2, 1.2, 1.5
        wire(co.outputs["Object"], w.inputs["Vector"])
        over(cut(w.outputs["Fac"], 0.62, 0.8), spec["bars"][0], 0.75)
    if spec.get("spots"):
        v = new("ShaderNodeTexVoronoi")
        v.inputs["Scale"].default_value = 6.5
        wire(co.outputs["Object"], v.inputs["Vector"])
        both = new("ShaderNodeMath")
        both.operation = "MULTIPLY"
        wire(cut(v.outputs["Distance"], 0.34, 0.26), both.inputs[0])
        wire(cut(mr.outputs[0], 0.4, 0.6), both.inputs[1])
        over(both.outputs[0], spec["spots"], 0.85)
    if not (spec.get("shark") or spec.get("whiskers") or spec.get("spines") or spec.get("wavy")):
        mp, v, b = new("ShaderNodeMapping"), new("ShaderNodeTexVoronoi"), new("ShaderNodeBump")
        mp.inputs["Scale"].default_value = (1, 0.6, 1.25)
        v.inputs["Scale"].default_value = 19
        v.inputs["Randomness"].default_value = 0.35
        b.inputs["Strength"].default_value, b.inputs["Distance"].default_value, b.invert = 0.55, 0.014, True
        wire(co.outputs["Object"], mp.inputs[0])
        wire(mp.outputs[0], v.inputs["Vector"])
        wire(v.outputs["Distance"], b.inputs["Height"])
        wire(b.outputs[0], p.inputs["Normal"])
        over(cut(v.outputs["Distance"], 0.45, 0.75), back, 0.35)
    wire(color, p.inputs["Base Color"])
    return m


def fin(name, base, tips, mat, y=0.0, thick=0.018):
    """A rayed fin between a base line and its outer edge."""
    n, vs, fs = len(base), [], []
    for i, (a, b) in enumerate(zip(base, tips)):
        for k in range(7):
            t = k / 6
            vs.append((a[0] + (b[0] - a[0]) * t, y + (b[2] if len(b) > 2 else 0) * t + (0.011 if i % 2 else -0.011) * (1 - t * 0.6), a[1] + (b[1] - a[1]) * t))
    for i in range(n - 1):
        for k in range(6):
            a = i * 7 + k
            fs.append((a, a + 1, a + 8, a + 7))
    ob = mesh(name, vs, fs, mat, True)
    ob.modifiers.new("t", "SOLIDIFY").thickness = thick
    return ob


def wave(spec, x):
    return spec.get("wavy", 0) * math.sin(x * 4.2 + 0.6)


def build(spec):
    pts = ease(spec["body"])
    seg, vs, fs = 40, [], []
    for x, top, low, w in pts:
        c, h = (top + low) / 2, max(0.004, (top - low) / 2)
        for k in range(seg):
            a = 2 * math.pi * k / seg
            vs.append((x, math.copysign(abs(math.cos(a)) ** 0.9, math.cos(a)) * max(w, 0.004), c + h * math.sin(a)))
    n = len(pts)
    if spec.get("wavy"):
        vs = [(x, y, z + wave(spec, x)) for x, y, z in vs]
    fs += [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for i in range(n - 1) for k in range(seg)]
    fs += [tuple(range(seg)), tuple(range((n - 1) * seg, n * seg))]
    mesh("body", vs, fs, skin(spec), True)
    edge = lambda x, c: min(pts, key=lambda q: abs(q[0] - x))[c] + (wave(spec, x) if c in (1, 2) else 0)
    fins = material("fin", spec["colors"][3], 0.45, coat=0.3)
    fins.node_tree.nodes["Principled BSDF"].inputs["Subsurface Weight"].default_value = 0.25

    length, spread, fork = spec["tail"]
    x0 = pts[-1][0] - 0.05
    base, tips = [], []
    for i in range(25):
        u = i / 12 - 1
        size = spread * (1.0 if u > 0 or not spec.get("shark") else 0.55)
        base.append((x0, u * 0.085 * (0.4 if spec.get("wavy") else 1) + wave(spec, x0)))
        tips.append((x0 + length - fork * (1 - abs(u) ** 1.3) - 0.05 * abs(u) ** 6, u * size + wave(spec, x0)))
    fin("tail", base, tips, fins)
    a, b, high, spikes = spec["dorsal"]
    base, tips = [], []
    for i in range(29):
        t = i / 28
        x = a + (b - a) * t
        hump = math.sin(math.pi * min(1, 0.12 + t * 0.86)) ** 0.7 if not spec.get("shark") else (1 - t) ** 0.8 * min(1, t * 9 + 0.15)
        jag = 0.8 + 0.2 * abs(math.cos(math.pi * t * spikes)) if spikes and t < 0.62 else 1
        base.append((x, edge(x, 1) - 0.02))
        tips.append((x + (0.13 if not spec.get("shark") else 0.3 * (1 - t)), edge(x, 1) + high * hump * jag))
    fin("dorsal", base, tips, fins)
    a, b, high = spec["anal"]
    base, tips = [], []
    for i in range(17):
        t = i / 16
        x = a + (b - a) * t
        base.append((x, edge(x, 2) + 0.02))
        tips.append((x + 0.14, edge(x, 2) - high * math.sin(math.pi * min(1, 0.2 + t * 0.78)) ** 0.8))
    fin("anal", base, tips, fins)
    px = -0.42
    side, mid = edge(px, 3), (edge(px, 1) + edge(px, 2)) / 2 - 0.08
    big = 1.5 if spec.get("shark") else 1
    fin("pectoral", [(px, mid + 0.05 - 0.1 * i / 12) for i in range(13)], [(px + 0.36 * big * (0.75 + 0.25 * math.sin(math.pi * i / 12)), mid + 0.1 - 0.34 * big * i / 12, -0.14) for i in range(13)], fins, -side * 0.93)
    fin("pelvic", [(px + 0.08 + 0.1 * i / 8, edge(px + 0.1, 2) + 0.05) for i in range(9)], [(px + 0.3 + 0.08 * i / 8, edge(px + 0.1, 2) - 0.2 + 0.1 * i / 8, -0.06) for i in range(9)], fins, -side * 0.35)

    ex = -0.76 if not spec.get("shark") else -0.84
    up, w = edge(ex, 1), edge(ex, 3)
    low = edge(ex, 2)
    ez = up * 0.92 if spec.get("eyes_up") else low + (up - low) * 0.66
    r = 0.062 if not spec.get("shark") else 0.04
    y = -w * (0.55 if spec.get("eyes_up") else 0.86)
    ball("iris", (ex, y, ez), (r, r * 0.55, r), material("iris", "#f0c65a", 0.15, coat=1), seg=32)
    ball("pupil", (ex - 0.004, y - r * 0.32, ez), (r * 0.62, r * 0.33, r * 0.62), material("pupil", "#0d0b0c", 0.05, coat=1), seg=32)
    ball("glint", (ex - 0.018, y - r * 0.62, ez + 0.02), r * 0.17, material("glint", "#ffffff", 0.2), seg=12)
    from kit import tube

    line = material("line", spec["colors"][0], 0.6)
    gx = -0.56
    gy, gz = edge(gx, 3), (edge(gx, 1) + edge(gx, 2)) / 2
    gh = (edge(gx, 1) - edge(gx, 2)) / 2
    arc = lambda dx: [(gx + dx + 0.07 * math.cos(q), -gy * math.sqrt(max(0, 1 - (0.62 * math.sin(q)) ** 2)) - 0.004, gz + gh * 0.62 * math.sin(q)) for q in (-1.4, -0.7, 0, 0.7, 1.4)]
    for dx in (0, 0.05, 0.1) if spec.get("shark") else (0,):
        tube("gill", arc(dx), 0.008, line)
    if spec.get("whiskers"):
        for s, l in ((-1, 0.45), (1, 0.4), (-0.5, 0.3)):
            tube("barbel", [(-0.95, s * 0.09, -0.03), (-1.1, s * 0.24, -0.12 * abs(s)), (-1.0, s * 0.32, -l)], 0.012, line, [1, 0.7, 0.15])
    if spec.get("spines"):
        ivory = material("spine", "#f3e4b8", 0.4)
        rnd = random.Random(5)
        for _ in range(230):
            u, q = rnd.random(), rnd.uniform(0, 2 * math.pi)
            x = -0.62 + u * 0.95
            t, l, w = edge(x, 1), edge(x, 2), edge(x, 3)
            c, h = (t + l) / 2, (t - l) / 2
            d = (0.25, math.cos(q), math.sin(q))
            p = (x, w * d[1], c + h * d[2])
            tube("spine", [p, tuple(v + 0.1 * k for v, k in zip(p, d))], 0.011, ivory, [1, 0.05], res=2)


def ray():
    """A blue-spotted stingray seen from above and to the side."""
    from kit import tube

    n, m, vs, fs = 72, 14, [(0, 0, 0.16)], []
    rim = lambda a: 0.74 + 0.16 * abs(math.sin(a)) ** 2 + 0.12 * max(0, -math.cos(a)) ** 5
    for j in range(1, m + 1):
        t = j / m
        for i in range(n):
            a = 2 * math.pi * i / n
            k = rim(a) * t
            vs.append((k * math.cos(a), k * math.sin(a), 0.16 * (1 - t**1.7) + 0.05 * t**3 * math.sin(a * 2 + 0.6)))
    fs += [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    fs += [(1 + (j - 1) * n + i, 1 + j * n + i, 1 + j * n + (i + 1) % n, 1 + (j - 1) * n + (i + 1) % n) for j in range(1, m) for i in range(n)]
    s = material("rayskin", "#c39a55", 0.4, coat=0.5)
    nt, p = s.node_tree, s.node_tree.nodes["Principled BSDF"]
    v, co, ramp = nt.nodes.new("ShaderNodeTexVoronoi"), nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeValToRGB")
    v.inputs["Scale"].default_value, v.inputs["Randomness"].default_value = 6, 0.7
    e = ramp.color_ramp.elements
    e[0].position, e[0].color, e[1].position, e[1].color = 0.3, srgb("#2f8fd0"), 0.36, srgb("#c39a55")
    nt.links.new(co.outputs["Object"], v.inputs["Vector"])
    nt.links.new(v.outputs["Distance"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], p.inputs["Base Color"])
    obs = [mesh("ray", vs, fs, s, True)]
    obs[0].modifiers.new("t", "SOLIDIFY").thickness = 0.035
    obs.append(tube("raytail", [(0.7, 0, 0.05), (1.1, 0.03, 0.09), (1.5, -0.08, 0.03), (1.85, 0.06, 0.1)], 0.05, material("rt", "#8a6a3a", 0.5), [1.2, 0.8, 0.5, 0.12]))
    for q in (-1, 1):
        obs.append(ball("bump", (-0.42, q * 0.15, 0.15), (0.09, 0.065, 0.065), s))
        obs.append(ball("eye", (-0.45, q * 0.185, 0.175), 0.042, material("eye", "#0d0b0c", 0.05, coat=1)))
    e = bpy.data.objects.new("turn", None)
    bpy.context.scene.collection.objects.link(e)
    for o in obs:
        o.parent = e
    e.rotation_euler, e.scale, e.location = (0.75, 0.0, -0.45), (0.74,) * 3, (-0.22, 0, 0.0)


def horse():
    """A seahorse, built from rings along a curled spine."""
    from kit import tube

    gold, dark = material("gold", "#e0a13a", 0.4, noise="#c67f2a", scale=5, coat=0.4), material("ridge", "#b36d22", 0.5)
    spine = [(0.02, 0, 0.62), (0.13, 0, 0.42), (0.03, 0, 0.12), (-0.02, 0, -0.18), (0.12, 0, -0.5), (0.1, 0, -0.8), (-0.12, 0, -0.88), (-0.2, 0, -0.7), (-0.08, 0, -0.62)]
    tube("horse", spine, 0.2, gold, [0.55, 0.62, 1.15, 1.05, 0.58, 0.36, 0.27, 0.2, 0.1], res=24)
    size, pts = [0.55, 0.62, 1.15, 1.05, 0.58, 0.36, 0.27, 0.2, 0.1], []
    for i in range(len(spine) - 1):
        for k in range(5):
            t = k / 5
            q = [spine[max(0, min(8, i + d))] for d in (-1, 0, 1, 2)]
            f = lambda c: 0.5 * (2 * q[1][c] + (q[2][c] - q[0][c]) * t + (2 * q[0][c] - 5 * q[1][c] + 4 * q[2][c] - q[3][c]) * t * t + (3 * q[1][c] - q[0][c] - 3 * q[2][c] + q[3][c]) * t**3)
            pts.append((f(0), f(2), 0.2 * (size[i] + (size[i + 1] - size[i]) * (3 * t * t - 2 * t**3))))
    for i in range(1, len(pts) - 1):
        d = math.atan2(pts[i + 1][0] - pts[i - 1][0], pts[i + 1][1] - pts[i - 1][1])
        bpy.ops.mesh.primitive_torus_add(location=(pts[i][0], 0, pts[i][1]), rotation=(0, d, 0), major_radius=pts[i][2] * 0.99, minor_radius=0.013)
        bpy.context.object.data.materials.append(dark)
    ball("head", (-0.06, 0, 0.72), (0.19, 0.13, 0.15), gold, (0, -0.3, 0))
    tube("snout", [(-0.14, 0, 0.68), (-0.3, 0, 0.6), (-0.43, 0, 0.55)], 0.055, gold, [1.2, 0.8, 1.05])
    for k in range(5):
        a = 0.9 + k * 0.35
        tube("crown", [(-0.03, 0, 0.8), (-0.03 + 0.2 * math.cos(a), 0, 0.8 + 0.2 * math.sin(a))], 0.022, dark, [1.2, 0.3])
    ball("iris", (-0.09, -0.115, 0.74), (0.048, 0.03, 0.048), material("iris", "#fbe9b0", 0.2, coat=1))
    ball("pupil", (-0.093, -0.137, 0.74), (0.029, 0.018, 0.029), material("pupil", "#0d0b0c", 0.05, coat=1))
    fins = material("fin", "#f3cf7a", 0.5)
    fin("back", [(0.2, 0.22 - 0.36 * i / 16) for i in range(17)], [(0.2 + 0.24 * math.sin(math.pi * (0.1 + 0.8 * i / 16)), 0.28 - 0.42 * i / 16) for i in range(17)], fins)


for name in [a for a in ARGS if a != "quick"] or [*FISH, "ray", "horse"]:
    reset()
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = srgb("#cfe6f2")
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.75
    sun(3.4, "#fff0da", (0.35, 0.8, -0.75), 8)
    {"ray": ray, "horse": horse}.get(name, lambda: build(FISH[name]))()
    cam = camera((-0.9, -7, 0.75), (0.1, 0, 0), 50)
    cam.data.type, cam.data.ortho_scale = "ORTHO", 2.55
    render(f"fish-{name}.png", *((200, 160) if QUICK else (640, 512)), 24 if QUICK else 64, True)
