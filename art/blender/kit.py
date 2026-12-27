"""Shared helpers for the Blender scenes: materials, simple meshes and render settings."""
import math
import os

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
PARTS = os.path.join(HERE, "..", "work", "parts")
OUT = os.path.join(HERE, "..", "work", "renders")
os.makedirs(OUT, exist_ok=True)


def srgb(hex_code):
    v = [int(hex_code[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v) + (1,)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, rough=0.6, noise=None, bump=0.0, scale=8, metal=0.0, sheen=0.0, coat=0.0, stretch=(1, 1, 1)):
    """A principled material. noise: second colour mixed in by a noise texture, bump: how rough it feels."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = srgb(color)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    p.inputs["Sheen Weight"].default_value = sheen
    p.inputs["Coat Weight"].default_value = coat
    if noise or bump:
        co = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = stretch
        n = nt.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = 6
        nt.links.new(co.outputs["Object"], mp.inputs["Vector"])
        nt.links.new(mp.outputs["Vector"], n.inputs["Vector"])
        if noise:
            ramp = nt.nodes.new("ShaderNodeValToRGB")
            ramp.color_ramp.elements[0].position = 0.35
            ramp.color_ramp.elements[1].position = 0.65
            ramp.color_ramp.elements[0].color = srgb(color)
            ramp.color_ramp.elements[1].color = srgb(noise)
            nt.links.new(n.outputs["Fac"], ramp.inputs["Fac"])
            nt.links.new(ramp.outputs["Color"], p.inputs["Base Color"])
        if bump:
            b = nt.nodes.new("ShaderNodeBump")
            b.inputs["Strength"].default_value = bump
            b.inputs["Distance"].default_value = 0.02
            nt.links.new(n.outputs["Fac"], b.inputs["Height"])
            nt.links.new(b.outputs["Normal"], p.inputs["Normal"])
    return m


def link(ob):
    if ob.name not in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.link(ob)
    return ob


def mesh(name, verts, faces, mat=None, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    if mat:
        me.materials.append(mat)
    if smooth:
        me.shade_smooth()
    return link(bpy.data.objects.new(name, me))


def ball(name, loc, size, mat, rot=(0, 0, 0), seg=40):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc, rotation=rot)
    ob = bpy.context.object
    ob.name, ob.scale = name, size if hasattr(size, "__len__") else (size,) * 3
    ob.data.shade_smooth()
    if mat:
        ob.data.materials.append(mat)
    return ob


def tube(name, points, radius, mat, radii=None, res=12):
    """A smooth bent rod through the points."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.resolution_u, cu.use_fill_caps = "3D", radius, 5, res, True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(points) - 1)
    for i, (bp, p) in enumerate(zip(sp.bezier_points, points)):
        bp.co, bp.handle_left_type, bp.handle_right_type = p, "AUTO", "AUTO"
        bp.radius = radii[i] if radii else 1
    cu.materials.append(mat)
    return link(bpy.data.objects.new(name, cu))


def lathe(name, profile, mat, seg=64, loc=(0, 0, 0)):
    """Spin (radius, height) points around Z."""
    vs = [(r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg), z) for r, z in profile for k in range(seg)]
    fs = [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for i in range(len(profile) - 1) for k in range(seg)]
    ob = mesh(name, vs, fs, mat, True)
    ob.location = loc
    return ob


def part(name, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, bevel=0.0):
    """Bring in a part made by CDCAD. 100 of its units are one scene unit."""
    bpy.ops.wm.stl_import(filepath=os.path.join(PARTS, name + ".stl"))
    ob = bpy.context.object
    ob.data.transform(Matrix.Scale(0.01, 4))
    ob.location, ob.rotation_euler, ob.scale = loc, rot, (scale,) * 3
    ob.data.materials.append(mat)
    if bevel:
        b = ob.modifiers.new("bevel", "BEVEL")
        b.width, b.segments, b.limit_method = bevel, 2, "ANGLE"
    return ob


def copy(ob, loc, rot=None, scale=None):
    c = link(ob.copy())
    c.location = loc
    if rot is not None:
        c.rotation_euler = rot
    if scale is not None:
        c.scale = (scale,) * 3 if not hasattr(scale, "__len__") else scale
    return c


def aim(ob, target):
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat("-Z", "Y").to_euler()


def sun(strength, color, direction, angle=2.0):
    d = bpy.data.lights.new("sun", "SUN")
    d.energy, d.color, d.angle = strength, srgb(color)[:3], math.radians(angle)
    ob = link(bpy.data.objects.new("sun", d))
    ob.rotation_euler = Vector(direction).to_track_quat("-Z", "Y").to_euler()
    return ob


def camera(loc, target, lens):
    c = bpy.data.cameras.new("cam")
    c.lens, c.clip_end = lens, 2000
    ob = link(bpy.data.objects.new("cam", c))
    ob.location = loc
    aim(ob, target)
    bpy.context.scene.camera = ob
    return ob


def render(path, w, h, samples=64, transparent=False, exposure=-0.25):
    s = bpy.context.scene
    s.render.engine = "BLENDER_EEVEE"
    s.eevee.taa_render_samples = samples
    s.eevee.use_raytracing = True
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.render.film_transparent = transparent
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    s.view_settings.view_transform = "Standard"
    s.view_settings.exposure = exposure
    s.render.filepath = os.path.join(OUT, path)
    bpy.ops.render.render(write_still=True)
