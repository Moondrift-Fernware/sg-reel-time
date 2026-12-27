"""The jetty scene, built like a toy set. blender -b --gpu-backend vulkan -P scene.py -- phone|wide|float|fishy [quick]"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from bpy_extras.object_utils import world_to_camera_view
from kit import ball, camera, copy, lathe, link, material, mesh, part, render, reset, srgb, sun, tube
from mascots import fishy, merge, otter, vinyl
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else ["phone", "quick"]
WHAT, QUICK = ARGS[0], "quick" in ARGS
SEA = -1.0
FLOAT = (2.62, -0.9, SEA)
rnd = random.Random(7)
reset()


def sky():
    w = bpy.data.worlds.new("sky")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    co, sep, ramp = (nt.nodes.new("ShaderNode" + n) for n in ("TexCoord", "SeparateXYZ", "ValToRGB"))
    a, b = ramp.color_ramp.elements
    a.position, a.color, b.position, b.color = 0.02, srgb("#d3f3ff"), 0.36, srgb("#6fd0ff")
    nt.links.new(co.outputs["Generated"], sep.inputs[0])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], nt.nodes["Background"].inputs["Color"])


def shore_y(x):
    return 4.6 + 0.5 * math.sin(x * 0.55 + 0.6) + 0.2 * math.sin(x * 1.3)


def sea():
    m = material("sea", "#2fb4f3", 0.12, coat=0.3)
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    co, mp, n, b = (nt.nodes.new("ShaderNode" + k) for k in ("TexCoord", "Mapping", "TexNoise", "Bump"))
    mp.inputs["Scale"].default_value = (0.5, 1.5, 1)
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = 0.9, 1
    b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = 0.5, 0.22
    nt.links.new(co.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], n.inputs["Vector"])
    nt.links.new(n.outputs["Fac"], b.inputs["Height"])
    nt.links.new(b.outputs["Normal"], p.inputs["Normal"])
    # turquoise by the beach, deeper blue towards us
    sep, mr, mix = (nt.nodes.new("ShaderNode" + k) for k in ("SeparateXYZ", "MapRange", "Mix"))
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value, mix.inputs["B"].default_value = srgb("#169be6"), srgb("#5fdcf2")
    mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value = -2, 5
    nt.links.new(co.outputs["Object"], sep.inputs[0])
    nt.links.new(sep.outputs["Y"], mr.inputs["Value"])
    nt.links.new(mr.outputs[0], mix.inputs["Factor"])
    nt.links.new(mix.outputs["Result"], p.inputs["Base Color"])
    mesh("sea", [(-60, -14, SEA), (60, -14, SEA), (60, 60, SEA), (-60, 60, SEA)], [(0, 1, 2, 3)], m)
    foam = vinyl("foam", "#ffffff", 0.5, 0)
    tube("foam", [(i * 0.7 - 16, shore_y(i * 0.7 - 16) - 0.12, SEA) for i in range(48)], 0.13, foam, res=6)
    # the little curls he drew on the water
    curl = vinyl("curl", "#c4f0ff", 0.4, 0.2)
    for x, y in ((-2.3, 0.6), (-1.35, -2.4), (3.3, 1.9), (0.9, -3.1), (-5.2, 1.5), (-4.2, -1.9), (5.4, -0.6), (4.4, 2.6), (-7.2, 0), (-6.6, 3), (7.2, 1.6)):
        tube("curl", [(x - 0.42, y, SEA), (x - 0.21, y, SEA + 0.09), (x, y, SEA), (x + 0.21, y, SEA + 0.09), (x + 0.42, y, SEA)], 0.032, curl)


def land():
    """A rounded sand bank with soft hills behind it."""
    nx, vs, fs = 200, [], []
    rows = [(0, -0.3), (0.02, 0.06), (0.12, 0.17), (0.35, 0.25), (1.2, 0.33), (6, 0.5), (30, 0.6)]
    for d, z in rows:
        vs += [(-22 + i * 0.22, shore_y(-22 + i * 0.22) + d, SEA + z) for i in range(nx)]
    fs = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(len(rows) - 1) for i in range(nx - 1)]
    mesh("sand", vs, fs, material("sand", "#ffd98a", 0.85, noise="#ffcf78", scale=1.5), True)
    front, back = vinyl("hill", "#63c94f", 0.75, 0), vinyl("hillback", "#9be27d", 0.8, 0)
    for x, y, w, h, m in HILLS:
        ball("hill", (x, y, SEA), (w, 2.6 if m else 3.5, h), back if m else front, seg=96)


# x, depth, half width, height, 1 for the pale ones at the back
HILLS = [(-6.2, 9.6, 5.2, 1.75, 0), (6.6, 9.8, 5.4, 1.65, 0), (-14.5, 9.6, 5.5, 1.8, 0), (14.5, 9.8, 5, 1.7, 0), (0.4, 11.5, 4.6, 1.35, 0), (-1.5, 16, 8, 2.9, 1), (9.5, 17, 9, 3.5, 1), (-12, 17, 9, 3.7, 1), (20, 17, 8, 3, 1)]


def ground(x, y):
    """Height of the hill or sand at a spot, so things stand on it."""
    z = SEA + 0.4
    for hx, hy, w, h, back in HILLS:
        k = 1 - ((x - hx) / w) ** 2 - ((y - hy) / (2.6 if back else 3.5)) ** 2
        if k > 0:
            z = max(z, SEA + h * math.sqrt(k))
    return z - 0.05


def fruit_tree(x, y, s, seed):
    r = random.Random(seed)
    z = ground(x, y)
    greens = [vinyl("leaf%d" % i, c, 0.6, 0.15) for i, c in enumerate(("#36a94a", "#56c85a", "#8fe57e"))]
    at = lambda a, b, c: (x + a * s, y + b * s, z + c * s)
    tube("trunk", [at(0, 0, -0.1), at(0.02, 0, 0.8)], 0.13 * s, vinyl("trunk", "#a8693a", 0.7, 0), [1.25, 0.9])
    blobs = [(-0.38, 0, 1.0, 0.44, 0), (0.38, 0, 1.0, 0.44, 0), (0, 0.1, 1.15, 0.5, 0), (0, -0.05, 1.42, 0.52, 1), (-0.17, -0.38, 1.62, 0.15, 2)]
    for a, b, c, d, k in blobs:
        ball("crown", at(a, b, c), d * s, greens[k], seg=32)
    for a, b, c in ((-0.45, -0.4, 1.02), (0.36, -0.42, 0.94), (0.18, -0.47, 1.34), (-0.12, -0.46, 1.1)):
        ball("fruit", at(a + r.uniform(-0.04, 0.04), b, c), 0.095 * s, vinyl("fruit", "#ff6f50", 0.3, 0.7), seg=20)


def palm(x, y, s, lean, seed):
    r = random.Random(seed)
    z = ground(x, y)
    bark, dark = vinyl("bark", "#c08a52", 0.7, 0), vinyl("barkring", "#a06c3c", 0.7, 0)
    pts = [(x, y, z - 0.1), (x + lean * 0.12 * s, y, z + 0.8 * s), (x + lean * 0.5 * s, y, z + 1.75 * s)]
    tube("palm", pts, 0.12 * s, bark, [1.35, 1, 0.8])
    for t in (0.18, 0.36, 0.54, 0.72, 0.88):
        a = [(1 - t) ** 2 * pts[0][i] + 2 * t * (1 - t) * pts[1][i] + t * t * pts[2][i] for i in range(3)]
        bpy.ops.mesh.primitive_torus_add(location=a, rotation=(0, lean * 0.3, 0), major_radius=(0.15 - 0.045 * t) * s, minor_radius=0.018 * s)
        bpy.context.object.data.materials.append(dark)
        bpy.context.object.data.shade_smooth()
    top = pts[2]
    for k in range(9):
        a, L = k * 0.698 + r.uniform(-0.1, 0.1), r.uniform(1.0, 1.2) * s
        up = 0.42 if k % 2 else 0.2
        vs, fs, n = [], [], 14
        for i in range(n + 1):
            t = i / n
            w = 0.21 * s * math.sin(math.pi * (0.08 + 0.92 * t)) ** 0.7
            c = (top[0] + L * t * math.cos(a), top[1] + L * t * math.sin(a), top[2] + s * (up * 2.4 * t - (up * 2.4 + 0.55) * t * t))
            for side, drop in ((-1, 0.1), (0, 0), (1, 0.1)):
                vs.append((c[0] - math.sin(a) * w * side, c[1] + math.cos(a) * w * side, c[2] - drop * s * w * 5 * abs(side)))
        for i in range(n):
            for j in range(2):
                q = i * 3 + j
                fs.append((q, q + 1, q + 4, q + 3))
        f = mesh("frond", vs, fs, vinyl("frond%d" % (k % 2), ("#2fae4c", "#5fce58")[k % 2], 0.5, 0.2), True)
        f.modifiers.new("t", "SOLIDIFY").thickness = 0.045 * s
        f.modifiers.new("s", "SUBSURF").render_levels = 2
    for a in (0.2, 2.2, 4.3):
        ball("coconut", (top[0] + 0.13 * s * math.cos(a), top[1] - 0.12 * s + 0.08 * s * math.sin(a), top[2] - 0.1 * s), 0.11 * s, vinyl("coconut", "#8f5a30", 0.5, 0.2), seg=20)


def flats():
    cream, blue, coral = vinyl("wall", "#fff6df", 0.6, 0.1), vinyl("band", "#7fcdf5", 0.4, 0.3), vinyl("roof", "#ff8f6e", 0.5, 0.2)
    for x, y, s, turn in ((-3.05, 12.6, 0.98, 0.16), (-1.35, 13.2, 1.18, -0.08), (-9.6, 13.2, 1.1, 0.2), (8.1, 13.4, 1.15, -0.14), (9.9, 12.9, 0.95, 0.1)):
        for n, m in (("block", cream), ("bands", blue), ("roof", coral)):
            part("toy_" + n, m, (x, y, SEA + 1.0), (0, 0, turn), s, 0.03)


def clouds():
    m = vinyl("cloud", "#ffffff", 0.9, 0)
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Emission Color"].default_value, p.inputs["Emission Strength"].default_value = srgb("#e4f6ff"), 0.35
    for x, z, s in ((-6.8, 6.7, 1.0), (7.4, 6.9, 1.1), (-15.5, 6.6, 1.25), (16.5, 7.4, 1.2)):
        merge([ball("puff", (x + a * s, 26, z + b * s), (c * s, c * s * 0.7, c * s), m, seg=32) for a, b, c in ((-1.45, 0, 0.72), (-0.5, 0.5, 1.02), (0.75, 0.28, 0.9), (1.65, -0.08, 0.62), (0.1, -0.1, 0.8))], "cloud", 0.09, 6)


def dock():
    part("toy_deck", material("deck", "#e2a562", 0.55, noise="#d4934f", scale=2.5, stretch=(6, 0.5, 1), coat=0.2), (0.35, 0, 0), bevel=0.035)
    part("toy_legs", vinyl("leg", "#a56a3a", 0.6, 0.1), (0.35, 0, 0))
    foam = vinyl("foam", "#ffffff")
    for k in range(4):
        for y in (-0.45, 0.45):
            lathe("ripple", [(0.13, -0.02), (0.17, 0.025), (0.23, 0.0)], foam, 40, (0.35 - 1.22 + k * 2.44 / 3, y, SEA))
    # tackle box and bucket, small enough not to crowd him
    part("box", vinyl("boxred", "#ff6f50", 0.35, 0.6), (-0.72, -0.2, 0), (0, 0, 0.25), 1.0, 0.01)
    part("box_lid", vinyl("boxlid", "#ffd84d", 0.35, 0.6), (-0.72, -0.2, 0), (0, 0, 0.25), 1.0, 0.01)


def rod(ox, oy, k):
    wood, dark = vinyl("rod", "#8d5930", 0.45, 0.3), vinyl("grip", "#5f3a1e", 0.6, 0)
    a, tip = (ox - 0.12 * k, oy - 0.56 * k, 0.38 * k), (2.42, -0.88, 1.92)
    at = lambda t: tuple(a[i] + (tip[i] - a[i]) * t + (0.14 * math.sin(math.pi * t) if i == 2 else 0) for i in range(3))
    tube("rod", [at(t) for t in (0, 0.3, 0.6, 0.85, 1)], 0.036, wood, [1.1, 1, 0.8, 0.55, 0.4])
    tube("grip", [at(0), at(0.1), at(0.2)], 0.052, dark)
    ball("tip", at(1), 0.03, vinyl("brass", "#ffd84d", 0.3, 0.5), seg=16)
    tube("line", [at(1), (2.6, -0.89, 0.8), (FLOAT[0], FLOAT[1], SEA + 0.24)], 0.0085, vinyl("line", "#ffffff"))


def bobber():
    red, white = vinyl("bobred", "#ff5a4d", 0.25, 0.9), vinyl("bobwhite", "#ffffff", 0.25, 0.9)
    arc = lambda a, b: [(0.16 * math.cos(a + (b - a) * i / 16), 0.16 * math.sin(a + (b - a) * i / 16)) for i in range(17)]
    lathe("bob", arc(0, math.pi / 2), red, 64)
    lathe("bob", arc(-math.pi / 2, 0), white, 64)
    lathe("bob", [(0.022, 0.15), (0.022, 0.26), (0.0, 0.27)], vinyl("bobtip", "#ffd84d"), 20)


def report(cam):
    """Where the float sits in the picture, so the page can lay a moving one on top."""
    s = bpy.context.scene
    bpy.context.view_layer.update()
    a, b = (world_to_camera_view(s, cam, Vector((FLOAT[0] + d, FLOAT[1], FLOAT[2]))) for d in (0, 1))
    print(f"FLOAT {WHAT} left {a.x:.4f} top {1 - a.y:.4f} unit {b.x - a.x:.4f}")


sky()
sun(3.9, "#fff3dc", (0.45, 0.8, -0.75), 6)
n = 24 if QUICK else 96
if WHAT == "float":
    bobber()
    camera((0.3, -4.2, 1.2), (0, 0, 0.05), 180)
    render("float.png", 320, 320, 64, True, 0.1)
elif WHAT == "fishy":
    fishy()
    camera((-0.6, -9, 0.7), (-0.2, 0, 0), 105)
    render("fishy.png", 960, 640, 96, True, 0.02)
else:
    sea()
    land()
    flats()
    clouds()
    dock()
    for i, t in enumerate(((-3.6, 8.2, 1.0), (-2.35, 7.6, 1.08), (5.6, 8.6, 1.1), (-8.6, 8.4, 1.15), (-13, 8.4, 1.1), (11.8, 8.3, 1.1), (7.1, 7.9, 0.95))):
        fruit_tree(*t, i)
    for i, t in enumerate(((-0.55, 6.2, 1.15, 0.8), (4.0, 6.4, 1.1, -0.8), (-6.2, 6.4, 1.15, -0.7), (9.0, 6.6, 1.15, 0.8), (-11, 6.5, 1.1, 0.7))):
        palm(*t, i)
    before = set(bpy.data.objects)
    otter()
    seat = link(bpy.data.objects.new("seat", None))
    for ob in set(bpy.data.objects) - before - {seat}:
        ob.parent = seat
    K = 1.24
    seat.location, seat.rotation_euler, seat.scale = (0.62, -0.08, 0), (0, 0, 0.2), (K,) * 3
    rod(0.62 + 0.13, -0.08, K)
    if WHAT == "phone":
        cam, size = camera((0.6, -10.4, 1.5), (0.55, 0, 1.12), 57), (1170, 1080)
    else:
        cam, size = camera((0.6, -11, 1.5), (0.6, 0, 0.95), 32), (2400, 1080)
    r = bpy.context.scene.render
    r.resolution_x, r.resolution_y = size
    report(cam)
    render(WHAT + ".png", *(v // 2 if QUICK else v for v in size), n, exposure=0.02)
