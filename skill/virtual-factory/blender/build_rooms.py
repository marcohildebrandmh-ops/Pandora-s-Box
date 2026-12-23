"""Builds the studio rooms as a true-to-scale blockout and exports one GLB per room.

    blender -b --python build_rooms.py -- --out ./rooms [--room factory] [--accent "#2f7bff"] [--preview]

Every object is a named placeholder at its final place and size. Replace it with a detailed model
of the same name, then export again. Station points are exported as empties: cam_<id> and look_<id>.
Works with Blender 4.2 or newer and with the bpy package.
"""
import argparse, json, math, os, random, sys
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))


def linear(hexa):
    c = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c] + [1]


def clear():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras):
        for d in list(coll):
            coll.remove(d)


def materials(spec, accent):
    out = {}
    for name, (col, rough, metal) in spec.items():
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        p.inputs['Base Color'].default_value = linear(accent if name == 'accent' and accent else col)
        p.inputs['Roughness'].default_value = rough
        p.inputs['Metallic'].default_value = metal
        out[name] = m
    return out


def mesh(name, verts, faces, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.validate()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def box(name, at, size, mat, bevel=.006):
    (x, y, z), (w, d, h) = at, size
    v = [(x + sx * w / 2, y + sy * d / 2, z + sz * h) for sz in (0, 1) for sy in (-1, 1) for sx in (-1, 1)]
    ob = mesh(name, v, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], mat)
    if min(size) > bevel * 5:  # small rounded edges catch the light
        b = ob.modifiers.new('Bevel', 'BEVEL')
        b.width, b.segments = bevel, 2
    return ob


def cylinder(name, at, size, mat, n=48):
    (x, y, z), (w, d, h) = at, size
    ring = [(math.cos(2 * math.pi * i / n) * w / 2, math.sin(2 * math.pi * i / n) * d / 2) for i in range(n)]
    v = [(x + a, y + b, z) for a, b in ring] + [(x + a, y + b, z + h) for a, b in ring]
    f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    ob = mesh(name, v, f + [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))], mat)
    for p in ob.data.polygons[:n]:
        p.use_smooth = True
    return ob


def ramp(name, at, size, mat):
    """Rises towards +Y."""
    (x, y, z), (w, d, h) = at, size
    v = [(x - w / 2, y - d / 2, z), (x + w / 2, y - d / 2, z), (x + w / 2, y + d / 2, z), (x - w / 2, y + d / 2, z),
         (x + w / 2, y + d / 2, z + h), (x - w / 2, y + d / 2, z + h)]
    return mesh(name, v, [(0, 3, 2, 1), (0, 1, 4, 5), (2, 3, 5, 4), (1, 2, 4), (0, 5, 3)], mat)


def rock(name, at, size, mat):
    rnd, n, v, f = random.Random(name), 10, [], []
    rings = [(1, 0), (.92, .45), (.6, .85)]
    for r, k in rings:
        for i in range(n):
            a, j = 2 * math.pi * i / n, rnd.uniform(.9, 1.1)
            v.append((at[0] + math.cos(a) * r * j * size[0] / 2, at[1] + math.sin(a) * r * j * size[1] / 2, at[2] + k * size[2]))
    v.append((at[0], at[1], at[2] + size[2]))
    for q in range(2):
        f += [(q * n + i, q * n + (i + 1) % n, (q + 1) * n + (i + 1) % n, (q + 1) * n + i) for i in range(n)]
    f += [(2 * n + i, 2 * n + (i + 1) % n, 3 * n) for i in range(n)]
    ob = mesh(name, v, f, mat)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


SHAPES = {'box': box, 'cylinder': cylinder, 'ramp': ramp, 'rock': rock}


def shell(room, M):
    w, d, h = room['size']
    box('Floor', (0, 0, -.1), (w, d, .1), M[room['floor']])
    if h <= 0:
        return
    t, op = .12, room['open']
    box('WallBack', (0, d / 2 + t / 2, 0), (w + 2 * t, t, h), M['wall'])
    box('WallRight', (w / 2 + t / 2, 0, 0), (t, d, h), M['wall'])
    if 'left' in op:  # large window
        box('WallLeftBottom', (-w / 2 - t / 2, 0, 0), (t, d, .9), M['wall'])
        box('WallLeftTop', (-w / 2 - t / 2, 0, h - .3), (t, d, .3), M['wall'])
        for i in range(5):
            box(f'WindowBar{i}', (-w / 2 - t / 2, -d / 2 + d * i / 4, .9), (.06, .06, h - 1.2), M['dark'])
    else:
        box('WallLeft', (-w / 2 - t / 2, 0, 0), (t, d, h), M['wall'])
    if 'front' not in op:
        box('WallFront', (0, -d / 2 - t / 2, 0), (w + 2 * t, t, h), M['wall'])
    box('Ceiling', (0, 0, h), (w + 2 * t, d + 2 * t, .1), M['wall'])
    for i in range(3):
        box(f'CeilingLight{i}', (-w / 3 + w / 3 * i, 0, h - .05), (.12, d * .6, .04), M['white'])


def empty(name, at):
    e = bpy.data.objects.new(name, None)
    e.location = at
    bpy.context.scene.collection.objects.link(e)


def check(room):
    """Placeholders must stay inside the room. Returns a list of problems."""
    w, d, h = room['size']
    bad = []
    for o in room['objects']:
        for a, lim in ((0, w), (1, d)):
            if abs(o['at'][a]) + o['size'][a] / 2 > lim / 2 + .011:
                bad.append(f"{o['name']} leaves the room on axis {'XY'[a]}")
        if h and o['at'][2] + o['size'][2] > h:
            bad.append(f"{o['name']} is higher than the room")
    return bad


def preview(room, path):
    sc = bpy.context.scene
    w, d, h = room['size']
    for n in ('Ceiling', 'WallFront', 'CeilingLight0', 'CeilingLight1', 'CeilingLight2'):
        if n in bpy.data.objects:
            bpy.data.objects[n].hide_render = True
    cam = bpy.data.objects.new('PreviewCam', bpy.data.cameras.new('PreviewCam'))
    sc.collection.objects.link(cam)
    aim = bpy.data.objects.new('PreviewAim', None)
    aim.location = (0, 0, .6)
    sc.collection.objects.link(aim)
    cam.location = (w * .3, -d * 1.05, max(5.2, d * .85))
    cam.data.lens = 30
    c = cam.constraints.new('TRACK_TO')
    c.target = aim
    sun = bpy.data.objects.new('PreviewSun', bpy.data.lights.new('PreviewSun', 'SUN'))
    sun.data.energy, sun.data.angle, sun.rotation_euler = 3, .1, (.7, .2, .5)
    sc.collection.objects.link(sun)
    wd = sc.world or bpy.data.worlds.new('World')
    sc.world = wd
    wd.use_nodes = True
    bg = next((n for n in wd.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg:
        bg.inputs['Color'].default_value, bg.inputs['Strength'].default_value = (.85, .92, 1, 1), .7
    sc.render.engine = 'CYCLES'
    sc.cycles.samples, sc.cycles.use_denoising = 24, False
    sc.view_settings.view_transform = 'Standard'
    sc.camera, sc.render.resolution_x, sc.render.resolution_y = cam, 960, 600
    sc.render.image_settings.file_format, sc.render.filepath = 'JPEG', path
    bpy.ops.render.render(write_still=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--out', default='rooms')
    p.add_argument('--layout', default=os.path.join(HERE, 'layout.json'))
    p.add_argument('--room')
    p.add_argument('--accent')
    p.add_argument('--preview', action='store_true')
    a = p.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    with open(a.layout, encoding='utf-8') as f:
        L = json.load(f)
    if a.room and a.room not in L['rooms']:
        sys.exit(f"Unknown room. Choose one of: {', '.join(L['rooms'])}")
    os.makedirs(a.out, exist_ok=True)
    failed = False
    for name, room in L['rooms'].items():
        if a.room and name != a.room:
            continue
        clear()
        M = materials(L['materials'], a.accent)
        shell(room, M)
        for o in room['objects']:
            SHAPES[o['shape']](o['name'], o['at'], o['size'], M[o['mat']])
        for sid, cam, look in room['stations']:
            empty('cam_' + sid, cam)
            empty('look_' + sid, look)
        path = os.path.abspath(os.path.join(a.out, name + '.glb'))
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True, export_yup=True)
        bad = check(room)
        failed |= bool(bad)
        print(f"{name}: {len(room['objects'])} objects, {len(room['stations'])} stations, {os.path.getsize(path) // 1024} KB", *bad, sep='\n  ')
        if a.preview:
            preview(room, os.path.abspath(os.path.join(a.out, name + '.jpg')))
    sys.exit(1 if failed else 0)


main()
