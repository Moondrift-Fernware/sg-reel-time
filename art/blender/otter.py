"""The otter who fishes at the jetty. Sits facing -Y, seat at the origin."""
import math
import random

import bpy
from kit import ball, lathe, material, tube


def merge(obs, name, voxel, smooth=8):
    """Melt overlapping balls into one body."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    r = ob.modifiers.new("melt", "REMESH")
    r.mode, r.voxel_size, r.use_smooth_shade = "VOXEL", voxel, True
    s = ob.modifiers.new("soft", "SMOOTH")
    s.factor, s.iterations = 0.6, smooth
    bpy.ops.object.convert(target="MESH")
    return bpy.context.object


def fur(ob, mat_slot, count, length, seed, clump=0.25):
    ob.modifiers.new("fur", "PARTICLE_SYSTEM")
    st = ob.particle_systems[-1].settings
    ob.particle_systems[-1].seed = seed
    st.type, st.count, st.hair_length, st.hair_step = "HAIR", count, length, 3
    st.child_type, st.rendered_child_count, st.child_length = "INTERPOLATED", 14, 1
    st.clump_factor, st.roughness_1, st.roughness_endpoint = clump, 0.006, 0.012
    st.normal_factor, st.tangent_factor = 0.006, 0.0
    st.object_align_factor = (0, 0.0, -0.01)
    st.root_radius, st.tip_radius, st.radius_scale = 1.0, 0.1, 0.004
    st.use_hair_bspline = True
    st.material = mat_slot
    st.render_step = 3


def build():
    brown = material("fur", "#7a4d2e", 0.75, noise="#93633f", scale=5, sheen=0.5)
    cream = material("cream", "#ecd3a8", 0.8, noise="#f6e4c4", scale=5, sheen=0.4)
    dark = material("dark", "#4b2f1f", 0.6)
    black = material("eye", "#140d0a", 0.08, coat=1)
    nose = material("nose", "#2c1c18", 0.25, bump=0.3, scale=60, coat=0.6)
    white = material("glint", "#ffffff", 0.2)
    pink = material("ear", "#b87a62", 0.7)

    body = merge(
        [
            ball("a", (0, 0.02, 0.30), (0.33, 0.29, 0.34), brown),
            ball("a", (0, 0.03, 0.62), (0.25, 0.22, 0.30), brown),
            ball("a", (0, 0.0, 0.88), (0.19, 0.18, 0.16), brown),
            ball("a", (-0.19, -0.22, 0.12), (0.13, 0.25, 0.13), brown, (0.1, 0, -0.15)),
            ball("a", (0.19, -0.22, 0.12), (0.13, 0.25, 0.13), brown, (0.1, 0, 0.15)),
            tube("a", [(-0.2, -0.42, 0.1), (-0.21, -0.5, -0.08), (-0.21, -0.5, -0.24)], 0.085, brown),
            tube("a", [(0.2, -0.42, 0.1), (0.21, -0.5, -0.06), (0.23, -0.53, -0.22)], 0.085, brown),
            tube("a", [(0, 0.2, 0.16), (-0.3, 0.42, 0.08), (-0.7, 0.3, 0.07), (-0.95, 0.06, 0.13)], 0.15, brown, [1, 0.85, 0.55, 0.12]),
        ],
        "body",
        0.022,
    )
    arms = merge(
        [
            tube("b", [(-0.2, -0.02, 0.74), (-0.29, -0.2, 0.56), (-0.12, -0.38, 0.5), (0.08, -0.42, 0.53)], 0.08, brown, [1.1, 1, 0.85, 0.8]),
            tube("b", [(0.2, -0.02, 0.74), (0.34, -0.18, 0.6), (0.29, -0.36, 0.6)], 0.08, brown, [1.1, 1, 0.85]),
            ball("b", (0.1, -0.43, 0.54), (0.075, 0.07, 0.075), brown),
            ball("b", (0.27, -0.39, 0.62), (0.075, 0.07, 0.075), brown),
        ],
        "arms",
        0.02,
        5,
    )
    head = merge(
        [
            ball("c", (0, -0.03, 1.1), (0.27, 0.25, 0.225), brown),
            ball("c", (-0.11, -0.13, 1.045), (0.16, 0.15, 0.13), brown),
            ball("c", (0.11, -0.13, 1.045), (0.16, 0.15, 0.13), brown),
        ],
        "head",
        0.02,
        6,
    )
    ears = [ball("ear", (s * 0.225, 0.0, 1.2), (0.06, 0.035, 0.06), brown, (0, s * 0.5, s * -0.3), 24) for s in (-1, 1)]
    for s in (-1, 1):
        ball("earin", (s * 0.228, -0.025, 1.2), (0.036, 0.02, 0.038), pink, (0, s * 0.5, s * -0.3), 20)
    belly = ball("belly", (0, -0.085, 0.5), (0.2, 0.2, 0.33), cream)
    muzzle = merge(
        [
            ball("d", (-0.065, -0.265, 1.035), (0.092, 0.075, 0.07), cream),
            ball("d", (0.065, -0.265, 1.035), (0.092, 0.075, 0.07), cream),
            ball("d", (0, -0.235, 0.985), (0.085, 0.07, 0.052), cream),
        ],
        "muzzle",
        0.012,
        4,
    )
    ball("nose", (0, -0.338, 1.085), (0.046, 0.03, 0.032), nose, seg=24)
    tube("mouth", [(-0.11, -0.337, 1.05), (-0.062, -0.366, 1.008), (0, -0.362, 1.02), (0.062, -0.366, 1.008), (0.11, -0.337, 1.05)], 0.009, dark)
    tube("mouth2", [(0, -0.362, 1.02), (0, -0.356, 1.06)], 0.007, dark)
    for s in (-1, 1):
        ball("eye", (s * 0.115, -0.245, 1.14), (0.04, 0.03, 0.045), black, seg=24)
        ball("glint", (s * 0.115 + 0.012, -0.27, 1.155), 0.009, white, seg=12)
        tube("brow", [(s * 0.09, -0.258, 1.212), (s * 0.12, -0.255, 1.218), (s * 0.15, -0.238, 1.203)], 0.005, dark)
        ball("foot", (s * 0.215, -0.56, -0.3), (0.085, 0.13, 0.05), dark, (0.5, 0, 0), 24)
        for k in range(3):
            tube("toe", [(s * 0.215 + (k - 1) * 0.045, -0.64, -0.33), (s * 0.215 + (k - 1) * 0.06, -0.69, -0.365)], 0.022, dark)
        for k in range(4):
            y = 1.045 - k * 0.018
            tube("whisker", [(s * 0.1, -0.325, y), (s * 0.23, -0.35, y + 0.02 - k * 0.012), (s * 0.33, -0.32, y + 0.005 - k * 0.03)], 0.0022, cream, [1, 0.8, 0.2])

    for ob, n, l, sd in ((body, 11000, 0.09, 1), (arms, 4500, 0.07, 2), (head, 6000, 0.055, 3), (belly, 1800, 0.08, 5), (muzzle, 900, 0.026, 6)):
        fur(ob, 1, n, l, sd)
    for e in ears:
        fur(e, 1, 200, 0.02, 9)
    hat()


def hat():
    """A woven straw hat with a red band."""
    straw = material("straw", "#e3b558", 0.75)
    nt = straw.node_tree
    p = nt.nodes["Principled BSDF"]
    co = nt.nodes.new("ShaderNodeTexCoord")
    ring = nt.nodes.new("ShaderNodeTexWave")
    ring.wave_type, ring.rings_direction = "RINGS", "Z"
    ring.inputs["Scale"].default_value, ring.inputs["Distortion"].default_value = 17, 0.6
    grain = nt.nodes.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 55
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value, mix.inputs["B"].default_value = (0.42, 0.24, 0.06, 1), (0.86, 0.6, 0.22, 1)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.7, 0.012
    add = nt.nodes.new("ShaderNodeMath")
    add.operation = "MULTIPLY_ADD"
    add.inputs[1].default_value = 0.6
    nt.links.new(co.outputs["Object"], ring.inputs["Vector"])
    nt.links.new(co.outputs["Object"], grain.inputs["Vector"])
    nt.links.new(ring.outputs["Fac"], add.inputs[0])
    nt.links.new(grain.outputs["Fac"], add.inputs[2])
    nt.links.new(add.outputs[0], mix.inputs["Factor"])
    nt.links.new(mix.outputs["Result"], p.inputs["Base Color"])
    nt.links.new(add.outputs[0], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], p.inputs["Normal"])
    prof = [(0.44, -0.025), (0.45, -0.018), (0.4, 0.0), (0.3, 0.025), (0.225, 0.035), (0.215, 0.1), (0.195, 0.17), (0.15, 0.215), (0.07, 0.235), (0.0, 0.238)]
    band = [(0.226, 0.036), (0.234, 0.04), (0.226, 0.1), (0.216, 0.102)]
    a, b = lathe("hat", prof, straw), lathe("band", band, material("band", "#c8402f", 0.7, bump=0.4, scale=90))
    a.modifiers.new("t", "SOLIDIFY").thickness = 0.012
    a.modifiers.new("s", "SUBSURF").render_levels = 2
    rnd = random.Random(4)
    for o in (a, b):
        o.location, o.rotation_euler = (0, 0.0, 1.26), (-0.12, 0.09, 0)
    # loose straws at the brim
    for _ in range(26):
        t = rnd.uniform(0, 2 * math.pi)
        s = tube("stray", [(0.42 * math.cos(t), 0.42 * math.sin(t), -0.01), (0.475 * math.cos(t + 0.06), 0.475 * math.sin(t + 0.06), rnd.uniform(-0.045, 0.0))], 0.0025, straw)
        s.location, s.rotation_euler = a.location, a.rotation_euler
