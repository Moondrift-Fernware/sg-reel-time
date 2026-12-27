"""Bedok Jetty in the morning. blender -b --gpu-backend vulkan -P scene.py -- [phone|wide|float] [quick]"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import otter
from mathutils import Vector
from kit import ball, camera, copy, lathe, link, material, mesh, part, render, reset, srgb, sun, tube

ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else ["phone", "quick"]
WHAT, QUICK = ARGS[0], "quick" in ARGS
SEA = -1.15
FLOAT = (1.85, -1.55, SEA)
rnd = random.Random(7)
reset()


def sky():
    w = bpy.data.worlds.new("sky")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes["Background"]
    co, sep, ramp = (nt.nodes.new("ShaderNode" + n) for n in ("TexCoord", "SeparateXYZ", "ValToRGB"))
    stops = [(0.0, "#fbe3bd"), (0.06, "#f7dcc0"), (0.16, "#c4e3ea"), (0.36, "#7cc3e6"), (1.0, "#3f93d0")]
    el = ramp.color_ramp.elements
    el[0].position, el[0].color = stops[0][0], srgb(stops[0][1])
    el[1].position, el[1].color = stops[-1][0], srgb(stops[-1][1])
    for p, c in stops[1:-1]:
        e = el.new(p)
        e.color = srgb(c)
    nt.links.new(co.outputs["Generated"], sep.inputs[0])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 1.15


def sea():
    m = material("sea", "#1c8fae", 0.07)
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    co = nt.nodes.new("ShaderNodeTexCoord")
    heights = []
    for scale, stretch in ((1.1, (0.7, 1.7, 1)), (4.5, (0.7, 1.6, 1))):
        mp, n = nt.nodes.new("ShaderNodeMapping"), nt.nodes.new("ShaderNodeTexNoise")
        mp.inputs["Scale"].default_value = stretch
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, 4
        nt.links.new(co.outputs["Object"], mp.inputs["Vector"])
        nt.links.new(mp.outputs["Vector"], n.inputs["Vector"])
        heights.append(n)
    last = None
    for n, dist in zip(heights, (0.22, 0.035)):
        b = nt.nodes.new("ShaderNodeBump")
        b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = 0.55, dist
        nt.links.new(n.outputs["Fac"], b.inputs["Height"])
        if last:
            nt.links.new(last.outputs["Normal"], b.inputs["Normal"])
        last = b
    nt.links.new(last.outputs["Normal"], p.inputs["Normal"])
    # clear green water near the beach, deeper blue towards us
    sep, ramp = nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeValToRGB")
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value = -8, 18
    nt.links.new(co.outputs["Object"], sep.inputs[0])
    nt.links.new(sep.outputs["Y"], mr.inputs["Value"])
    nt.links.new(mr.outputs[0], ramp.inputs["Fac"])
    e = ramp.color_ramp.elements
    e[0].color, e[1].color = srgb("#0f6f97"), srgb("#5cc7bd")
    nt.links.new(ramp.outputs["Color"], p.inputs["Base Color"])
    mesh("sea", [(-400, -20, SEA), (400, -20, SEA), (400, 700, SEA), (-400, 700, SEA)], [(0, 1, 2, 3)], m)


def shore_y(x):
    """Where the beach meets the water. It curves away to open sea on the right."""
    return 15 + 0.9 * math.sin(x * 0.22) + max(0, x - 5) ** 1.7 * 0.55


def land():
    nx, ny, vs, fs = 160, 26, [], []
    for j in range(ny):
        for i in range(nx):
            x, t = -70 + i * 0.62, j / (ny - 1)
            d = t * t * 45
            z = SEA - 0.12 + min(1.15, d * 0.17) + 0.05 * math.sin(x * 1.3 + d) * min(1, d)
            vs.append((x, shore_y(x) + d, z))
    for j in range(ny - 1):
        for i in range(nx - 1):
            a = j * nx + i
            fs.append((a, a + 1, a + nx + 1, a + nx))
    ob = mesh("land", vs, fs, material("sand", "#ecd2a0", 0.95, noise="#dcbc85", bump=0.5, scale=3), True)
    ob.data.materials.append(material("grass", "#6fa548", 0.95, noise="#8cbc57", bump=0.8, scale=5))
    for f in ob.data.polygons:
        f.material_index = 1 if f.index // (nx - 1) >= 9 else 0
    foam = material("foam", "#ffffff", 0.5)
    for k, w in ((0.1, 0.05), (-0.5, 0.025)):
        tube("foam", [(x, shore_y(x) - k + 0.12 * math.sin(x * 2.1 + k * 9), SEA + 0.02) for x in [i * 0.9 - 30 for i in range(52)]], w, foam, res=4)


def leaf_cloud(name, blobs, count, size, mats, seed):
    """A tree crown made of real little leaves on the surface of a few blobs."""
    r, vs, fs, slot = random.Random(seed), [], [], []
    weight = [b[3] ** 2 for b in blobs]
    for _ in range(count):
        x, y, z, rad, flat = r.choices(blobs, weight)[0]
        t, u = r.uniform(0, 2 * math.pi), r.uniform(-0.55, 1)
        c, k = math.sqrt(1 - u * u), rad * r.uniform(0.8, 1.05)
        p = (x + k * c * math.cos(t), y + k * c * math.sin(t), z + k * u * flat)
        a, b, s = r.uniform(0, 6.28), r.uniform(-0.9, 0.9), size * r.uniform(0.6, 1.3)
        ux, uy, uz = math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b)
        wx, wy, wz = -math.sin(a) * 0.5, math.cos(a) * 0.5, r.uniform(-0.3, 0.3)
        n = len(vs)
        vs += [(p[0] + s * (i * ux + j * wx), p[1] + s * (i * uy + j * wy), p[2] + s * (i * uz + j * wz)) for i, j in ((-1, 0), (0, -1), (1, 0), (0, 1))]
        fs.append((n, n + 1, n + 2, n + 3))
        slot.append(0 if u < 0.05 else r.choice((1, 1, 2)))
    ob = mesh(name, vs, fs, mats[0])
    for m in mats[1:]:
        ob.data.materials.append(m)
    ob.data.polygons.foreach_set("material_index", slot)
    return ob


def rain_tree(seed):
    """The wide umbrella trees that line East Coast Park."""
    r = random.Random(seed)
    greens = [material("leaf" + c, c, 0.7) for c in ("#2f6a35", "#4f9440", "#86b84c")]
    bark = material("bark", "#6b4f3b", 0.95, noise="#88694e", bump=1, scale=14, stretch=(1, 1, 0.25))
    blobs, obs = [], [tube("trunk", [(0, 0, -0.2), (0.05, 0, 0.8), (-0.04, 0, 1.6)], 0.17, bark, [1.35, 0.9, 0.8])]
    for k in range(8):
        a = k * 0.785 + r.uniform(-0.2, 0.2)
        d = r.uniform(0.9, 1.65)
        e = (d * math.cos(a), d * math.sin(a), 2.5 + r.uniform(0, 0.35))
        obs.append(tube("limb", [(-0.04, 0, 1.45), (e[0] * 0.5, e[1] * 0.5, 2.05), e], 0.08, bark, [1.1, 0.7, 0.3]))
        blobs.append((*e, r.uniform(0.65, 0.95), 0.55))
    blobs.append((0, 0, 2.95, 1.05, 0.5))
    obs.append(leaf_cloud("crown", blobs, 9000, 0.085, greens, seed))
    return obs


def palm(seed):
    """A coconut palm: ringed trunk, drooping fronds with separate leaflets, coconuts."""
    r = random.Random(seed)
    bark = material("palmbark", "#9a7f62", 0.95, noise="#75604a", bump=1, scale=9, stretch=(0.3, 0.3, 4))
    green = [material("frond" + c, c, 0.55) for c in ("#3f8a3c", "#6aa844")]
    lean = r.uniform(0.4, 0.8)
    top = (lean, 0, 3.5)
    obs = [tube("palmtrunk", [(0, 0, -0.2), (0.08, 0, 1.0), (lean * 0.55, 0, 2.3), top], 0.1, bark, [1.6, 1, 0.8, 0.75])]
    vs, fs, slot = [], [], []
    for k in range(17):
        a, lift, L = k * 2.4, r.uniform(0.1, 1.0), r.uniform(1.25, 1.6)
        pts = [(top[0] + L * t * math.cos(a), top[1] + L * t * math.sin(a), top[2] + lift * t - (1.0 + lift * 0.75) * t * t) for t in [i / 26 for i in range(27)]]
        obs.append(tube("rib", pts[::5] + [pts[-1]], 0.013, green[1], res=3))
        for i, p in enumerate(pts[2:], 2):
            t = i / 26
            w = 0.42 * math.sin(math.pi * min(1, 0.15 + t * 0.85)) ** 0.6 + 0.04
            for s in (-1, 1):
                sx, sy = -math.sin(a) * s, math.cos(a) * s
                fx, fy, n = math.cos(a) * 0.35, math.sin(a) * 0.35, len(vs)
                tip = (p[0] + w * (sx + fx), p[1] + w * (sy + fy), p[2] - w * 0.55)
                vs += [p, (p[0] + 0.05 * math.cos(a) + w * 0.4 * sx, p[1] + 0.05 * math.sin(a) + w * 0.4 * sy, p[2] - w * 0.08), tip, (p[0] + w * 0.4 * sx, p[1] + w * 0.4 * sy, p[2] - w * 0.12)]
                fs.append((n, n + 1, n + 2, n + 3))
                slot.append(k % 2)
    f = mesh("fronds", vs, fs, green[0])
    f.data.materials.append(green[1])
    f.data.polygons.foreach_set("material_index", slot)
    nut = material("nut", "#8a9a3f", 0.5)
    obs.append(f)
    obs += [ball("nut", (top[0] + 0.13 * math.cos(k * 1.3), 0.13 * math.sin(k * 1.3), top[2] - 0.13), (0.085, 0.085, 0.1), nut, seg=16) for k in range(5)]
    return obs


def estate():
    white, glass = material("wall", "#f3ece0", 0.85), material("glass", "#4a6f86", 0.25, noise="#7fa3b3", scale=1.5)
    looks = [("#d9694a", "#f0b48a"), ("#3f8f9c", "#a8d3cf"), ("#e0a03a", "#f4d79a")]
    spots = [(-23, 66, 0.18, 3.7, 0), (-11, 62, -0.12, 3.7, 1), (2.0, 72, 0.1, 3.7, 2), (-37, 60, 0.05, 4.3, 1), (-52, 57, 0.2, 4.0, 2)]
    for x, y, a, s, k in spots:
        loc, rot = (x, y, SEA + 0.8), (0, 0, a)
        core, trim = (material("paint" + c, c, 0.8) for c in looks[k])
        part("hdb_facade", white, loc, rot, s)
        part("hdb_glass", glass, loc, rot, s)
        part("hdb_trim", trim, loc, rot, s)
        part("hdb_core", core, loc, rot, s)


def clouds():
    m = material("cloud", "#eef2f6", 1.0)
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Emission Color"].default_value, p.inputs["Emission Strength"].default_value = srgb("#cfe2f2"), 0.2
    r = random.Random(11)
    for cx, cz, s in ((-62, 44, 1.5), (52, 37, 1.25), (-128, 60, 1.6), (120, 56, 1.7), (18, 74, 1.0), (175, 30, 1.0), (-30, 25, 0.8)):
        obs = []
        for k in range(15):
            u = r.uniform(-1, 1)
            rad = (1 - 0.62 * abs(u)) * r.uniform(4.5, 7.5)
            obs.append(ball("puff", (cx + u * 17 * s, 210 + r.uniform(-4, 4), cz + rad * 0.55 * s), (rad * 1.15 * s, rad * s, rad * 0.8 * s), m, seg=24))
        c = otter.merge(obs, "cloud", 0.8 * s, 3)
        tex = bpy.data.textures.new("puffs", "CLOUDS")
        tex.noise_scale = 3.2 * s
        d = c.modifiers.new("puffs", "DISPLACE")
        d.texture, d.strength, d.mid_level = tex, 2.4 * s, 0.4


def jetty():
    wood = material("deck", "#b98a5d", 0.85, noise="#8f6540", bump=0.9, scale=5, stretch=(9, 0.7, 4))
    beam = material("beam", "#7d5a3f", 0.9, noise="#5f4430", bump=0.8, scale=5, stretch=(0.5, 6, 6))
    concrete = material("pile", "#b9b3a6", 0.95, noise="#8d8a7f", bump=0.6, scale=6)
    steel = material("steel", "#e9eef0", 0.35, metal=0.3)
    weed = material("weed", "#4b5d3a", 1, noise="#6d7450", bump=1, scale=22)
    for x in (-2.15, -11.15, -20.15):
        part("jetty_deck", wood, (x, 0, 0), bevel=0.006)
        part("jetty_bearers", beam, (x, 0, 0), bevel=0.01)
        part("jetty_legs", concrete, (x, 0, 0))
        part("jetty_rail", steel, (x, 0, 0))
        for k in range(6):
            for y in (-0.71, 0.71):
                px = x - 3.75 + 1.5 * k
                lathe("weed", [(0.112, 0.34), (0.122, 0.26), (0.128, 0.1), (0.13, -0.2)], weed, 24, (px, y, SEA))
                ring = lathe("ripple", [(0.15, 0.0), (0.2, 0.012), (0.25, 0.0)], bpy.data.materials.get("foam"), 32, (px, y, SEA + 0.004))
                ring.scale = (1, 0.8, 1)


def tackle():
    red, cream = material("boxred", "#cf4b36", 0.4, coat=0.4), material("boxlid", "#f2e6cf", 0.45)
    part("box", red, (-1.5, -0.42, 0), (0, 0, 0.25), 1.05, 0.004)
    part("box_lid", cream, (-1.5, -0.42, 0), (0, 0, 0.25), 1.05, 0.004)
    zinc = material("zinc", "#c6d0d4", 0.35, metal=0.85, noise="#a9b5ba", scale=9)
    lathe("bucket", [(0.0, 0.01), (0.145, 0.01), (0.15, 0.03), (0.195, 0.33), (0.21, 0.335), (0.2, 0.35), (0.185, 0.33), (0.17, 0.2), (0, 0.2)], zinc, 48, (1.15, -0.4, 0))
    tube("handle", [(0.95, -0.4, 0.33), (1.0, -0.52, 0.2), (1.15, -0.58, 0.15), (1.3, -0.52, 0.2), (1.35, -0.4, 0.33)], 0.008, zinc)
    fish = material("catch", "#b9c9cf", 0.25, noise="#e58f6c", scale=6, coat=0.6)
    for dx, tilt in ((-0.05, -0.3), (0.06, 0.35)):
        x = 1.15 + dx
        mesh("tail", [(x, -0.4, 0.38), (x - 0.09 + tilt * 0.2, -0.41, 0.55), (x + tilt * 0.2, -0.4, 0.49), (x + 0.09 + tilt * 0.2, -0.39, 0.55)], [(0, 1, 2), (0, 2, 3)], fish)
        ball("catch", (x, -0.4, 0.28), (0.045, 0.03, 0.13), fish, (0, tilt * 0.4, 0), 16)
    lathe("cup", [(0, 0), (0.05, 0), (0.065, 0.13), (0.06, 0.13), (0.052, 0.09), (0, 0.09)], material("kopi", "#f7f1e6", 0.4), 32, (-1.08, -0.62, 0))
    lathe("kopi", [(0, 0.1), (0.056, 0.1)], material("coffee", "#5b3620", 0.2), 32, (-1.08, -0.62, 0))


def rod(ox, oy):
    cork = material("cork", "#c99a63", 0.9, noise="#a87a48", bump=0.6, scale=40)
    carbon = material("carbon", "#273842", 0.25, coat=0.8)
    a, tip = (ox - 0.12, oy - 0.3, 0.38), (1.62, -1.45, 1.72)
    at = lambda t: tuple(a[i] + (tip[i] - a[i]) * t + (0.2 * math.sin(math.pi * t) if i == 2 else 0) for i in range(3))
    tube("grip", [at(0), at(0.09), at(0.2)], 0.028, cork)
    tube("rod", [at(t) for t in (0.18, 0.4, 0.6, 0.8, 1)], 0.017, carbon, [1, 0.8, 0.6, 0.42, 0.25])
    brass = material("brass", "#c9a24a", 0.3, metal=0.6)
    p = at(0.24)
    part("reel", brass, (p[0] + 0.0, p[1] - 0.03, p[2] - 0.12), (math.pi / 2, 0.3, -0.3), 0.6, 0.0008)
    for t in (0.4, 0.58, 0.75, 0.9, 1):
        q = at(t)
        bpy.ops.mesh.primitive_torus_add(location=(q[0], q[1], q[2] - 0.025), rotation=(1.2, 0, 0.7), major_radius=0.022, minor_radius=0.004)
        bpy.context.object.data.materials.append(brass)
    line = material("line", "#ffffff", 0.4)
    tube("line", [at(1), (1.76, -1.52, 0.6), (FLOAT[0], FLOAT[1], SEA + 0.2)], 0.0045, line)


def bobber(at):
    m = {"r": material("bobred", "#e0452f", 0.3, coat=0.8), "w": material("bobwhite", "#fdf8ee", 0.3, coat=0.8), "k": material("bobtip", "#f0c33c", 0.4)}
    s = 1.0
    arc = lambda a, b: [(0.115 * s * math.cos(t), 0.115 * s * math.sin(t)) for t in [a + (b - a) * i / 14 for i in range(15)]]
    lathe("bob", arc(0, math.pi / 2), m["r"], 48, at)
    lathe("bob", arc(-math.pi / 2, 0), m["w"], 48, at)
    lathe("bob", [(0.117, -0.008), (0.119, 0), (0.117, 0.008)], m["w"], 48, at)
    lathe("bob", [(0.014, 0.1), (0.014, 0.23), (0.0, 0.235)], m["k"], 16, at)


def ships():
    hull, white = material("hull", "#8f3d38", 0.7), material("house", "#f4f0e6", 0.7)
    tones = [material("cargo" + c, c, 0.7) for c in ("#d77a45", "#3d8597", "#e2b558")]
    for x, y, s, a in ((62, 175, 5.5, 0.12), (108, 230, 4.6, 3.0)):
        for n, m in (("hull", hull), ("house", white), ("a", tones[0]), ("b", tones[1]), ("c", tones[2])):
            part("ship_" + n, m, (x, y, SEA - 0.3), (0, 0, a), s)


def birds():
    m = material("bird", "#f8f8f5", 0.8)
    for x, y, z, s in ((3.6, 7, 3.6, 0.26), (4.5, 8, 4.15, 0.2), (-5.4, 8, 3.7, 0.2)):
        mesh("bird", [(x, y - 0.3 * s, z), (x - 0.5 * s, y, z + 0.3 * s), (x - 1.25 * s, y + 0.1, z + 0.12 * s), (x, y + 0.35 * s, z), (x + 0.5 * s, y, z + 0.34 * s), (x + 1.25 * s, y + 0.1, z + 0.2 * s)], [(0, 1, 3), (1, 2, 3), (0, 3, 4), (4, 3, 5)], m)


sun(4.6, "#ffe6c4", (0.55, 0.75, -0.62), 3)
if WHAT == "float":
    sky()
    bobber((0, 0, 0))
    camera((0.3, -4.2, 1.2), (0, 0, 0.05), 200)
    render("float.png", 240, 240, 64, True)
    sys.exit()

sky()
sea()
land()
jetty()
estate()
clouds()
ships()
birds()
trees = [(-8.6, 21.5, 1.15, 0.3), (-15.5, 23, 1.35, 1.9), (0.8, 24.5, 1.2, 3.1), (-23, 22.5, 1.25, 4), (-31, 24, 1.4, 5), (-40, 23, 1.3, 1), (5.2, 30, 1.15, 2.2), (-4.2, 29, 1.4, 0.9)]
palms = [(-4.9, 18.6, 1.15, 0.4), (3.6, 18.9, 1.1, 2.6), (-12, 19.2, 1.2, 3.4), (-19.5, 19, 1.1, 0.1), (-27, 19.5, 1.2, 2.9), (7.4, 23.5, 1.0, 0.2), (-3.4, 19.6, 0.9, 2.4)]


def grow(make, seed, spots):
    """Make one plant, then stand linked copies of it at every spot."""
    group = bpy.data.collections.new(make.__name__)
    for ob in make(seed):
        for c in list(ob.users_collection):
            c.objects.unlink(ob)
        group.objects.link(ob)
    for x, y, s, a in spots:
        e = bpy.data.objects.new("plant", None)
        e.instance_type, e.instance_collection = "COLLECTION", group
        e.location, e.rotation_euler, e.scale = (x, y, SEA + 0.65), (0, 0, a), (s, s, s)
        link(e)


grow(rain_tree, 3, trees[::2])
grow(rain_tree, 8, trees[1::2])
grow(palm, 2, palms[::2])
grow(palm, 5, palms[1::2])
before = set(bpy.data.objects)
otter.build()
seat = bpy.data.objects.new("seat", None)
link(seat)
for ob in set(bpy.data.objects) - before - {seat}:
    if ob.parent is None:
        ob.parent = seat
OX, OY = 0.12, -0.62
seat.location, seat.rotation_euler, seat.scale = (OX, OY, 0.0), (0, 0, 0.16), (1.12,) * 3
rod(OX + 0.24, OY - 0.24)
tackle()

n = 24 if QUICK else 96
def report(cam):
    """Where the float sits in the picture, so the page can lay a moving one on top."""
    from bpy_extras.object_utils import world_to_camera_view

    s = bpy.context.scene
    bpy.context.view_layer.update()
    a, b = (world_to_camera_view(s, cam, Vector((FLOAT[0] + d, FLOAT[1], FLOAT[2]))) for d in (0, 1))
    print(f"FLOAT left {a.x:.4f} top {1 - a.y:.4f} unit {b.x - a.x:.4f}")


if WHAT == "otter":
    camera((0.7, -5, 1.25), (0.2, -0.6, 0.72), 85)
    render("otter.png", 700, 700, 32)
elif WHAT == "phone":
    cam = camera((0.5, -10.4, 1.55), (0.42, 0, 1.08), 57)
    bpy.context.scene.render.resolution_x, bpy.context.scene.render.resolution_y = 1170, 1080
    report(cam)
    render("phone.png", *((585, 540) if QUICK else (1170, 1080)), n)
else:
    cam = camera((0.4, -11, 1.6), (0.4, 0, 0.92), 32)
    bpy.context.scene.render.resolution_x, bpy.context.scene.render.resolution_y = 2400, 1080
    report(cam)
    render("wide.png", *((1200, 540) if QUICK else (2400, 1080)), n)
