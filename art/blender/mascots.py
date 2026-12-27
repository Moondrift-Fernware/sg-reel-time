"""The two stars: the little otter in the straw hat, and the striped fish. Smooth shapes, like painted vinyl toys."""
import math

import bpy
from kit import ball, lathe, material, mesh, srgb, tube


def vinyl(name, color, rough=0.38, coat=0.35):
    """Smooth painted plastic. The same name gives the same material back."""
    return bpy.data.materials.get(name) or material(name, color, rough, coat=coat)


def merge(obs, name, voxel, smooth=8):
    """Melt overlapping balls into one shape."""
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


def otter():
    """Sits on z=0 and looks towards -Y. The head is bigger than the body on purpose."""
    brown, dark = vinyl("otter", "#a3683a", 0.5, 0.15), vinyl("paw", "#7d4c2b", 0.5, 0.15)
    cream, pink = vinyl("cream", "#ffe6c0", 0.5, 0.15), vinyl("cheek", "#ff9388", 0.6, 0)
    black, white = vinyl("eye", "#2b1a12", 0.06, 1), vinyl("glint", "#ffffff", 0.2)
    white.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (1, 1, 1, 1)
    white.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0.6

    merge(
        [
            ball("a", (0, 0, 0.38), (0.42, 0.36, 0.43), brown),
            ball("a", (0, 0, 0.62), (0.32, 0.29, 0.3), brown),
            tube("a", [(-0.22, 0.16, 0.14), (-0.58, 0.2, 0.12), (-0.86, 0.16, 0.3), (-0.98, 0.12, 0.58)], 0.15, brown, [1, 0.95, 0.8, 0.35]),
        ],
        "body",
        0.02,
    )
    # one arm reaches across, both hold the rod
    for pts in ([(-0.3, -0.12, 0.66), (-0.33, -0.34, 0.5), (0.02, -0.5, 0.5)], [(0.3, -0.12, 0.66), (0.42, -0.32, 0.55), (0.27, -0.48, 0.6)]):
        merge([tube("b", pts, 0.105, brown, [0.9, 1, 1]), ball("b", pts[-1], 0.125, brown)], "arm", 0.018, 5)
    ball("belly", (0, -0.12, 0.38), (0.31, 0.275, 0.34), cream)
    for s in (-1, 1):
        ball("foot", (s * 0.23, -0.4, 0.09), (0.165, 0.2, 0.1), dark, (0.12, 0, s * -0.25))
        ball("ear", (s * 0.46, 0.02, 1.44), (0.14, 0.09, 0.14), dark)
        ball("inner", (s * 0.475, -0.05, 1.44), (0.085, 0.05, 0.085), pink)
        ball("eye", (s * 0.215, -0.445, 1.2), (0.072, 0.045, 0.09), black, (0.1, 0, s * 0.4))
        ball("glint", (s * 0.215 - 0.022, -0.487, 1.235), (0.026, 0.012, 0.028), white, seg=20)
        ball("glint", (s * 0.215 + 0.026, -0.487, 1.172), (0.012, 0.008, 0.013), white, seg=16)
        ball("cheek", (s * 0.385, -0.34, 1.045), (0.09, 0.035, 0.06), pink, (0, 0, s * 0.75))
    ball("head", (0, -0.02, 1.13), (0.57, 0.48, 0.47), brown, seg=64)
    ball("muzzle", (0, -0.37, 1.02), (0.27, 0.17, 0.165), cream)
    ball("nose", (0, -0.54, 1.09), (0.072, 0.045, 0.05), black)
    tube("smile", [(-0.105, -0.525, 1.0), (-0.055, -0.543, 0.965), (0, -0.545, 0.995), (0.055, -0.543, 0.965), (0.105, -0.525, 1.0)], 0.011, black)
    hat((0, -0.01, 1.46), (-0.1, 0.07, 0))


def hat(loc, rot):
    straw, band = vinyl("straw", "#ffd23f", 0.55, 0.1), vinyl("hatband", "#ff6f50", 0.5, 0.1)
    brim = [(0.0, -0.02), (0.6, -0.075), (0.74, -0.1), (0.775, -0.085), (0.74, -0.06), (0.6, -0.02), (0.44, 0.02)]
    crown = [(0.44, 0.0), (0.43, 0.12), (0.4, 0.22), (0.32, 0.31), (0.19, 0.365), (0.0, 0.38)]
    ring = [(0.43, 0.02), (0.462, 0.03), (0.462, 0.13), (0.425, 0.145)]
    for name, shape, mat in (("brim", brim, straw), ("crown", crown, straw), ("ring", ring, band)):
        o = lathe(name, shape, mat, 96)
        o.modifiers.new("s", "SUBSURF").render_levels = 2
        o.location, o.rotation_euler = loc, rot
    # woven rings, pressed lightly into the straw
    for r, z in ((0.52, -0.045), (0.6, -0.058), (0.68, -0.075)):
        o = lathe("weave", [(r - 0.012, z), (r, z + 0.014), (r + 0.012, z)], vinyl("weave", "#f2b92e", 0.6, 0), 96)
        o.location, o.rotation_euler = loc, rot


def fishy(scale=1.0):
    """The coral fish with one white stripe, nose towards +X."""
    m = vinyl("fishy", "#ff7050", 0.28, 0.8)
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    new, wire = nt.nodes.new, nt.links.new

    def calc(op, a, b):
        n = new("ShaderNodeMath")
        n.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                wire(v, n.inputs[i])
        return n.outputs[0]

    co, sep = new("ShaderNodeTexCoord"), new("ShaderNodeSeparateXYZ")
    wire(co.outputs["Object"], sep.inputs[0])
    x, z = sep.outputs["X"], sep.outputs["Z"]
    curve = calc("ADD", calc("MULTIPLY", calc("MULTIPLY", z, z), 0.75), 0.02)
    edge = calc("ABSOLUTE", calc("SUBTRACT", x, curve), 0)
    paint = new("ShaderNodeMix")
    paint.data_type = "RGBA"
    paint.inputs["A"].default_value, paint.inputs["B"].default_value = srgb("#ffffff"), srgb("#fb4a2c")
    ramp = new("ShaderNodeMapRange")
    ramp.inputs["From Min"].default_value, ramp.inputs["From Max"].default_value = 0.085, 0.1
    wire(edge, ramp.inputs["Value"])
    wire(ramp.outputs[0], paint.inputs["Factor"])
    # paler tummy
    belly = new("ShaderNodeMix")
    belly.data_type = "RGBA"
    belly.inputs["B"].default_value = srgb("#ff9466")
    low = new("ShaderNodeMapRange")
    low.inputs["From Min"].default_value, low.inputs["From Max"].default_value, low.inputs["To Max"].default_value = -0.1, -0.5, 0.75
    wire(z, low.inputs["Value"])
    wire(low.outputs[0], belly.inputs["Factor"])
    wire(paint.outputs["Result"], belly.inputs["A"])
    wire(belly.outputs["Result"], p.inputs["Base Color"])

    fin, black, white = vinyl("fin", "#ff7a3d", 0.35, 0.5), vinyl("eye", "#2b1a12", 0.06, 1), vinyl("glint", "#ffffff", 0.2)
    # slim at the tail, round and chubby at the face
    back = [(-1 + 1.12 * i / 24, 0.13 + 0.47 * math.sin(math.pi / 2 * i / 24) ** 1.15) for i in range(24)]
    front = [(0.12 + 0.84 * math.sin(math.pi / 2 * i / 24), 0.6 * math.cos(math.pi / 2 * i / 24)) for i in range(25)]
    outline = [(-1, 0), *back, *front]
    rows, seg, vs, fs = len(outline) - 1, 48, [], []
    for x0, r in outline:
        for k in range(seg):
            a = 2 * math.pi * k / seg
            vs.append((x0, 0.62 * r * math.cos(a), r * math.sin(a)))
    fs = [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for i in range(rows) for k in range(seg)]
    out = [mesh("fish", vs, fs, m, True)]
    out += [
        merge([ball("t", (-1.18, 0, 0.23), (0.36, 0.075, 0.19), fin, (0, 0.75, 0)), ball("t", (-1.18, 0, -0.23), (0.36, 0.075, 0.19), fin, (0, -0.75, 0)), ball("t", (-0.95, 0, 0), (0.18, 0.09, 0.14), fin)], "tail", 0.012, 8),
        ball("top", (-0.16, 0, 0.55), (0.34, 0.06, 0.17), fin, (0, -0.22, 0)),
        ball("under", (-0.25, 0, -0.53), (0.2, 0.055, 0.12), fin, (0, 0.45, 0)),
        ball("side", (-0.2, -0.37, -0.14), (0.21, 0.05, 0.12), fin, (0.35, -0.35, 0.3)),
        ball("eyewhite", (0.5, -0.29, 0.14), (0.19, 0.08, 0.2), white, (0, 0, 0.35)),
        ball("eye", (0.53, -0.345, 0.14), (0.135, 0.05, 0.15), black, (0, 0, 0.35)),
        ball("glint", (0.485, -0.393, 0.2), (0.048, 0.018, 0.054), white, seg=20),
        ball("glint", (0.575, -0.388, 0.075), (0.02, 0.01, 0.022), white, seg=16),
        ball("blush", (0.36, -0.335, -0.15), (0.09, 0.03, 0.055), vinyl("blush", "#ff4d5e", 0.6, 0), (0, 0, 0.25)),
        tube("smile", [(0.58, -0.3, -0.13), (0.67, -0.262, -0.185), (0.77, -0.205, -0.15)], 0.017, black),
    ]
    return out
