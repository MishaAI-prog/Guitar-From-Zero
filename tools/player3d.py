# 3D-людина з гітарою для уроку «Як тримати гітару».
# Тіло: MakeHuman (CC0) через MPFB. Одяг, волосся, поза, гітара: цей скрипт.
# blender -b --factory-startup -P player3d.py -- <тека p3> <sit|stand> <вихід.png> [швидко]
import bpy, bmesh, math, random, sys, os, re, importlib, addon_utils
from mathutils import Vector as V, Matrix
A = sys.argv[sys.argv.index('--') + 1:]
P3, POSE, OUT, FAST = A[0], A[1], A[2], len(A) > 3
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
ex = bpy.context.preferences.extensions
repo = ex.repos.new(name='tdlocal', module='tdlocal', custom_directory=os.path.join(P3, 'third'), source='USER')
repo.use_custom_directory = True; repo.custom_directory = os.path.join(P3, 'third'); repo.enabled = True
addon_utils.enable('bl_ext.tdlocal.mpfb', default_set=True, persistent=False)
from bl_ext.tdlocal.mpfb.services.humanservice import HumanService
from bl_ext.tdlocal.mpfb.services.targetservice import TargetService


def mat(name, col, rough=0.6, sss=0.0, metal=0.0, noise=0.0, bump=0.0, scale=60):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links
    b = n['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (0.012, 0.004, 0.002); b.inputs['Subsurface Scale'].default_value = 1.0
    if noise or bump:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 6
        c = n.new('ShaderNodeTexCoord'); l.new(c.outputs['Object'], t.inputs['Vector'])
        if noise:
            r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = 0.3; r.color_ramp.elements[1].position = 0.7
            r.color_ramp.elements[0].color = (*[x * (1 - noise) for x in col], 1); r.color_ramp.elements[1].color = (*[min(1, x * (1 + noise)) for x in col], 1)
            l.new(t.outputs['Fac'], r.inputs['Fac']); l.new(r.outputs['Color'], b.inputs['Base Color'])
        if bump:
            k = n.new('ShaderNodeBump'); k.inputs['Strength'].default_value = bump; k.inputs['Distance'].default_value = 0.002
            l.new(t.outputs['Fac'], k.inputs['Height']); l.new(k.outputs['Normal'], b.inputs['Normal'])
    return m


def skinfix(m):
    n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; g = n.new('ShaderNodeNewGeometry'); q = n.new('ShaderNodeValToRGB'); x = n.new('ShaderNodeMixRGB'); x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1
    q.color_ramp.elements[0].position = 0.40; q.color_ramp.elements[0].color = (0.62, 0.40, 0.34, 1); q.color_ramp.elements[1].position = 0.52; q.color_ramp.elements[1].color = (1, 1, 1, 1)
    src = b.inputs['Base Color'].links[0].from_socket; l.new(g.outputs['Pointiness'], q.inputs[0]); l.new(src, x.inputs[1]); l.new(q.outputs[0], x.inputs[2]); l.new(x.outputs[0], b.inputs['Base Color'])


M = dict(skin=mat('skin', (0.58, 0.32, 0.22), 0.5, 0.15, noise=0.06, bump=0.06, scale=90), shirt=mat('shirt', (0.10, 0.27, 0.36), 0.9, noise=0.05, bump=0.15, scale=500),
         jeans=mat('jeans', (0.035, 0.05, 0.085), 0.9, noise=0.3, bump=0.25, scale=400), shoe=mat('shoe', (0.10, 0.11, 0.12), 0.6), sole=mat('sole', (0.9, 0.9, 0.88), 0.7),
         hair=mat('hair', (0.035, 0.018, 0.010), 0.45), white=mat('white', (0.85, 0.83, 0.8), 0.15), iris=mat('iris', (0.10, 0.05, 0.025), 0.1), black=mat('black', (0.004, 0.004, 0.005), 0.12),
         lip=mat('lip', (0.50, 0.20, 0.17), 0.4, 0.2), wood=mat('wood', (0.62, 0.42, 0.2), 0.4), chair=mat('chair', (0.35, 0.2, 0.1), 0.5, noise=0.2, scale=8), strap=mat('strap', (0.75, 0.42, 0.02), 0.8), nail=mat('nail', (0.74, 0.47, 0.40), 0.25), pick=mat('pick', (1, 0.5, 0.02), 0.3))

skinfix(M['skin'])
mac = TargetService.get_default_macro_info_dict()
mac.update({'gender': 0.95, 'age': 0.5, 'muscle': 0.52, 'weight': 0.45, 'height': 0.5, 'proportions': 0.75})
human = HumanService.create_human(macro_detail_dict=mac)
rig = HumanService.add_builtin_rig(human, 'default')
TargetService.bake_targets(human)
for m in list(human.modifiers):
    if m.type == 'MASK': bpy.context.view_layer.objects.active = human; bpy.ops.object.modifier_apply(modifier=m.name)
bpy.context.view_layer.update()
PB = rig.pose.bones
human.data.materials.clear()
for k in ('skin', 'lip'): human.data.materials.append(M[k])
for p in human.data.polygons: p.use_smooth = True; p.material_index = 0
W = lambda n, tail=False: rig.matrix_world @ (PB[n].tail if tail else PB[n].head)

names = {g.index: g.name for g in human.vertex_groups}; dom = {}
for v in human.data.vertices:
    b, w = '', 0
    for g in v.groups:
        n = names[g.group]
        if n in PB and g.weight > w: b, w = n, g.weight
    dom[v.index] = b
for p in human.data.polygons:
    if all(('oris' in dom[i] or 'levator05' in dom[i]) for i in p.vertices): p.material_index = 0


def frac(v, a, b):
    p, q = W(a), W(b); d = q - p; return (human.matrix_world @ v.co - p).dot(d) / d.length_squared


anklez = W('foot.R').z; hipz = W('upperleg01.R').z; neckz = W('neck01').z


def in_shirt(v):
    n = dom[v.index]; p = human.matrix_world @ v.co
    if n.startswith(('lowerarm', 'wrist', 'finger', 'metacarpal', 'lowerleg', 'foot', 'toe')): return False
    if n.startswith('upperarm'): return frac(v, 'upperarm01' + n[-2:], 'lowerarm01' + n[-2:]) < 0.62
    if p.z > neckz + 0.012 - 0.35 * max(0, -(p.y + 0.02)): return abs(p.x) > 0.075 and p.z < neckz + 0.07
    return p.z > hipz - 0.02


def in_jeans(v):
    n = dom[v.index]; z = (human.matrix_world @ v.co).z
    return z < hipz + 0.12 and z > anklez - 0.05 and not n.startswith(('lowerarm', 'wrist', 'finger', 'metacarpal', 'upperarm'))


def in_shoe(v): return (human.matrix_world @ v.co).z < anklez + 0.02 and dom[v.index].startswith(('foot', 'toe', 'lowerleg'))


def shell(name, keep, mt, off, thick=0.004, smooth=6, folds=0.0, cut=None):
    o = human.copy(); o.data = human.data.copy(); o.name = name; sc.collection.objects.link(o)
    bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(human.data.vertices[v.index])], context='VERTS')
    if cut is not None:
        iw = human.matrix_world.inverted(); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=iw @ V((0, 0, cut)), plane_no=(iw.to_3x3() @ V((0, 0, 1))).normalized(), clear_inner=True)
    bm.normal_update()
    for v in bm.verts: v.co += v.normal * off * (max(0.15, min(1, (hipz + 0.085 - (human.matrix_world @ v.co).z) / 0.09)) if name == 'jeans' else 1)
    for _ in range(smooth): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(o.data); bm.free(); o.data.materials.clear(); o.data.materials.append(M[mt])
    for p in o.data.polygons: p.material_index = 0; p.use_smooth = True
    s = o.modifiers.new('cs', 'CORRECTIVE_SMOOTH'); s.iterations = 12; s.use_only_smooth = True
    b = o.modifiers.new('sub', 'SUBSURF'); b.levels = b.render_levels = 2
    if folds:
        t = bpy.data.textures.new(name, 'CLOUDS'); t.noise_scale = 0.09; t.noise_depth = 1
        d = o.modifiers.new('f', 'DISPLACE'); d.texture = t; d.strength = folds; d.mid_level = 0.5
    k = o.modifiers.new('th', 'SOLIDIFY'); k.thickness = thick; k.offset = 1
    return o


shell('shirt', in_shirt, 'shirt', 0.022, 0.004, 6, 0.024, hipz + 0.012); shell('jeans', in_jeans, 'jeans', 0.020, 0.004, 4, 0.020, anklez - 0.004)
SHOES = []
for sd in ('.R', '.L'):
    for nm, mt, lo, hi, off in (('shoe', 'shoe', -1, anklez + 0.015, 0.010), ('sole', 'sole', -1, 0.0, 0.0)):
        P = [human.matrix_world @ v.co + (human.matrix_world.to_3x3() @ v.normal) * 0.009 for v in human.data.vertices if dom[v.index].startswith(('foot', 'toe')) and dom[v.index].endswith(sd)]
        P = [p for p in P if p.z < anklez + 0.03]; zl = min(p.z for p in P)
        if nm == 'sole': P = [V((p.x, p.y, zl + k)) for p in P if p.z < zl + 0.045 for k in (-0.016, 0.010)]
        bm = bmesh.new()
        for p in P: bm.verts.new(p)
        rs = bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=[g for g in rs['geom_interior'] if isinstance(g, bmesh.types.BMVert)], context='VERTS')
        me = bpy.data.meshes.new(nm); bm.to_mesh(me); bm.free(); me.materials.append(M[mt]); o = bpy.data.objects.new(nm, me); sc.collection.objects.link(o)
        q = o.modifiers.new('r', 'REMESH'); q.mode = 'VOXEL'; q.voxel_size = 0.004; q.use_smooth_shade = True; k = o.modifiers.new('s', 'SMOOTH'); k.iterations = 14 if nm == 'shoe' else 4
        SHOES.append((o, 'foot' + sd))
# тіло під одягом не потрібне
bm = bmesh.new(); bm.from_mesh(human.data); bm.verts.ensure_lookup_table()
hv = human.data.vertices
hide = [v for v in bm.verts if (in_jeans(hv[v.index]) or in_shoe(hv[v.index]) or (in_shirt(hv[v.index]) and dom[v.index].startswith(('spine', 'breast', 'pelvis', 'root')) and (human.matrix_world @ hv[v.index].co).z < neckz - 0.10) or (in_shirt(hv[v.index]) and abs((human.matrix_world @ hv[v.index].co).x) > 0.11 and (not dom[v.index].startswith('upperarm') or frac(hv[v.index], 'upperarm01' + dom[v.index][-2:], 'lowerarm01' + dom[v.index][-2:]) < 0.4)))]
bmesh.ops.delete(bm, geom=hide, context='VERTS'); bm.to_mesh(human.data); bm.free()
s = human.modifiers.new('sub', 'SUBSURF'); s.levels = s.render_levels = 2
for m in human.modifiers:
    if m.type == 'ARMATURE': m.use_deform_preserve_volume = True


def attach(o, bone):
    o.parent = rig; o.parent_type = 'BONE'; o.parent_bone = bone; bpy.context.view_layer.update()
    pb = PB[bone]; o.matrix_parent_inverse = (rig.matrix_world @ pb.matrix @ Matrix.Translation(V((0, pb.length, 0)))).inverted()


def ball(c, r, mt, sca=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=c, segments=32, ring_count=16); o = bpy.context.object; o.scale = sca; o.data.materials.append(M[mt])
    for p in o.data.polygons: p.use_smooth = True
    return o


for o, b in SHOES: attach(o, b)
deps = bpy.context.evaluated_depsgraph_get(); rr = random.Random(4)


def strands(name, lines, r):
    cd = bpy.data.curves.new(name, 'CURVE'); cd.dimensions = '3D'; cd.bevel_depth = r; cd.bevel_resolution = 1
    for pts in lines:
        s = cd.splines.new('POLY'); s.points.add(len(pts) - 1)
        for i, q in enumerate(pts): s.points[i].co = (*q, 1); s.points[i].radius = 1 - 0.75 * i / (len(pts) - 1)
    o = bpy.data.objects.new(name, cd); sc.collection.objects.link(o); cd.materials.append(M['hair']); attach(o, 'head'); return o


for sd in ('.R', '.L'):
    c = W('eye' + sd); print('EYE', sd, c, W('eye' + sd, True))
    for r, mt, d in ((0.0122, 'white', 0.0), (0.0062, 'iris', 0.0074), (0.0030, 'black', 0.0112)): attach(ball(c + V((0, -d, -0.0004 if mt != 'white' else 0)), r, mt), 'head')
    # брова: волоски по справжній поверхні обличчя
    L = []; sg = -1 if sd == '.R' else 1
    for i in range(110):
        t = rr.random(); x = c.x + sg * (-0.016 + 0.042 * t); z = c.z + 0.0215 + 0.006 * math.sin(t * 2.4) - 0.004 * t + rr.uniform(-1, 1) * 0.0019 * (1 - 0.6 * t)
        hit, loc, nor, _ = human.ray_cast(human.matrix_world.inverted() @ V((x, -0.6, z)), V((0, 1, 0)))
        if hit: q = human.matrix_world @ loc; L.append([q + nor * 0.0003, q + nor * 0.0016 + V((sg * 0.004, 0, 0.0012)), q + nor * 0.0012 + V((sg * 0.0075, 0, -0.0004))])
    if L: strands('brow' + sd, L, 0.0003)
eye = W('eye.R'); top = max((human.matrix_world @ v.co).z for v in human.data.vertices); L = []
mw = human.matrix_world; polys = []
for p in human.data.polygons:
    c = mw @ p.center; hl = eye.z + 0.062 - 0.02 * min(1, abs(c.x) / 0.07)          # лінія росту волосся
    back = c.y > eye.y + 0.075 and c.z > eye.z - 0.055; side = c.y > eye.y + 0.055 and c.z > eye.z + 0.0 and abs(c.x) < 0.2
    ear = abs(c.x) > 0.068 and c.z < eye.z + 0.02 and c.y < eye.y + 0.12
    if (c.z > hl or back or side) and c.z > eye.z - 0.06 and not ear and dom.get(p.vertices[0]) is not None and c.z > neckz: polys.append((c, (mw.to_3x3() @ p.normal).normalized(), p.area))
tot = sum(a for *_, a in polys); bm = bmesh.new(); bm.from_mesh(human.data); bm.faces.ensure_lookup_table(); bm.free()
for c, n, a in polys:
    if n.dot(c - V((0, eye.y + 0.09, eye.z + 0.02))) < 0: continue
    for _ in range(max(1, int((7000 if FAST else 16000) * a / tot))):
        p = c + V([rr.uniform(-1, 1) * math.sqrt(a) * 0.65 for _ in range(3)]); p -= n * (p - c).dot(n)
        h = max(0, min(1, (p.z - eye.z) / 0.09)); ln = 0.012 + 0.026 * h + rr.uniform(0, 0.008); fr = p.y < eye.y + 0.07
        fl = V((0.35 * (1 if p.x > -0.02 else -1) * (0.6 if fr else 0.2), -0.1 if fr else 0.55, 0.15 if fr else -0.75)); fl = (fl + n * 0.25 + V([rr.uniform(-.2, .2) for _ in range(3)])).normalized()
        L.append([p - n * 0.002, p + (n * 0.5 + fl * 0.5) * ln * 0.45, p + (n * 0.2 + fl * 0.8) * ln * 0.8 + V((0, 0, -0.002)), p + (n * 0.1 + fl * 0.9) * ln + V((0, 0.002, -0.006))])
print('STRANDS', len(L)); strands('hair', L, 0.0007)
keyset = {(round(c.x, 4), round(c.y, 4), round(c.z, 4)) for c, *_ in polys}
o = human.copy(); o.data = human.data.copy(); o.name = 'cap'; sc.collection.objects.link(o); bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
def kk(f): c = mw @ f.calc_center_median(); return (round(c.x, 4), round(c.y, 4), round(c.z, 4))
bmesh.ops.delete(bm, geom=[f for f in bm.faces if kk(f) not in keyset], context='FACES'); bm.normal_update()
for v in bm.verts: v.co += v.normal * (0.0008 if v.is_boundary else 0.004)
bm.to_mesh(o.data); bm.free(); o.data.materials.clear(); o.data.materials.append(M['hair'])
for p in o.data.polygons: p.material_index = 0

# ---------- поза ----------


def rot_world(name, R):
    pb = PB[name]; mw = rig.matrix_world; h = mw @ pb.head
    pb.matrix = mw.inverted() @ (Matrix.Translation(h) @ R.to_4x4() @ (mw.to_3x3() @ pb.matrix.to_3x3()).to_4x4()); bpy.context.view_layer.update()


def dirw(name): return (rig.matrix_world.to_3x3() @ PB[name].matrix.to_3x3() @ V((0, 1, 0))).normalized()


def aim(name, d): rot_world(name, dirw(name).rotation_difference(V(d).normalized()).to_matrix())


def limb(parts1, parts2, end, target, pole):
    for b in parts1 + parts2: pass
    root = W(parts1[0]); l1 = (W(parts2[0]) - root).length; l2 = (W(end) - W(parts2[0])).length; d = target - root; L = min(d.length, (l1 + l2) * 0.995); d.normalize()
    a = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = math.sqrt(max(0, l1 * l1 - a * a)); p = V(pole) - d * V(pole).dot(d); p.normalize(); el = root + d * a + p * h
    for b in parts1: aim(b, el - root)
    for b in parts2: aim(b, root + d * L - W(parts2[0]))


def hand_frame(s):
    d = (W('finger3-1' + s) - W('wrist' + s)).normalized(); ac = W('finger2-1' + s) - W('finger5-1' + s); ac = (ac - d * ac.dot(d)).normalized()
    n = d.cross(ac) * HS[s]; return Matrix((d, n, d.cross(n))).transposed()


HS = {'.R': 1, '.L': 1}
for s in HS:
    n = hand_frame(s) @ V((0, 1, 0)); inn = V((1 if s == '.R' else -1, 0, -0.7))
    if n.dot(inn) < 0: HS[s] = -1
    print('PALM', s, HS[s], n)


def orient(s, d, n):
    d = V(d).normalized(); n = V(n); n = (n - d * n.dot(d)).normalized(); T = Matrix((d, n, d.cross(n))).transposed()
    # закрут передпліччя: більшу частину бере на себе рука, щоб зап'ясток не зминався
    ax = dirw('lowerarm02' + s); a = hand_frame(s) @ V((0, 1, 0)); b = T @ V((0, 1, 0)); a = a - ax * a.dot(ax); b = b - ax * b.dot(ax)
    if a.length > 0.2 and b.length > 0.2:
        a.normalize(); b.normalize(); ang = math.atan2(ax.dot(a.cross(b)), a.dot(b)); print('TWIST', s, math.degrees(ang))
        rot_world('lowerarm01' + s, Matrix.Rotation(ang * 0.4, 3, ax)); rot_world('lowerarm02' + s, Matrix.Rotation(ang * 0.45, 3, ax))
    rot_world('wrist' + s, T @ hand_frame(s).inverted())


def curl(s, f, angs, spread=0):
    n = hand_frame(s) @ V((0, 1, 0))
    for j, g in enumerate(angs):
        nm = 'finger%d-%d%s' % (f, j + 1, s); d = dirw(nm)
        if j == 0 and spread: rot_world(nm, Matrix.Rotation(math.radians(spread), 3, n)); d = dirw(nm)
        ax = d.cross(n) if j == 0 else AX
        if j == 0: AX = ax.normalized(); ax = AX
        rot_world(nm, Matrix.Rotation(math.radians(g), 3, ax))


sit = POSE == 'sit'
if sit:
    for b in ('spine05', 'spine04', 'spine03', 'spine02', 'spine01'): aim(b, (0, -0.03, 1))
    for s, sg in (('.R', -1), ('.L', 1)):
        for b in ('upperleg01', 'upperleg02'): aim(b + s, (sg * 0.28, -1, -0.02))
        for b in ('lowerleg01', 'lowerleg02'): aim(b + s, (sg * 0.02, -0.10, -1))
        aim('foot' + s, (sg * 0.15, -1, -0.42))
else:
    for s, sg in (('.R', -1), ('.L', 1)):
        for b in ('upperleg01', 'upperleg02'): aim(b + s, (sg * 0.09, 0, -1))
        for b in ('lowerleg01', 'lowerleg02'): aim(b + s, (sg * 0.05, 0.02, -1))
for b in ('neck02', 'neck03'): aim(b, (0.04, -0.28, 1))
aim('head', (0.10, -0.34, 1)); rot_world('head', Matrix.Rotation(math.radians(20), 3, 'Z'))
low = min(W(b, t).z for b in ('foot.R', 'toe1-1.R', 'toe3-1.R') for t in (False, True)); rig.location.z -= low - 0.045; bpy.context.view_layer.update()
for b in ('upperleg01.R', 'lowerleg01.R', 'shoulder01.R', 'upperarm01.R', 'lowerarm01.R', 'wrist.R', 'head', 'spine01', 'spine03', 'spine05'): print('B', b, [round(x, 3) for x in W(b)])

# ---------- гітара: 1 одиниця малюнка = 0.608 мм ----------
K = 0.000608
th = W('upperleg02.R')
ax = math.radians(26); yaw = math.radians(-16); tilt = math.radians(8)
G = Matrix.Rotation(yaw, 3, 'Z') @ Matrix.Rotation(-ax, 3, 'Y') @ Matrix.Rotation(-tilt, 3, 'X')
if sit: O = V((th.x + 0.005, W('spine03').y - 0.235, th.z + 0.235))
else: O = V((-0.13, W('spine03').y - 0.225, W('upperleg01.R').z + 0.13))
U, N_, VV = G @ V((1, 0, 0)), G @ V((0, -1, 0)), G @ V((0, 0, 1))
gp = lambda x, y, out=0.0: O + U * ((x - 640) * K) + VV * ((960 - y) * K) + N_ * out
root = bpy.data.objects.new('guitar', None); sc.collection.objects.link(root); root.matrix_world = Matrix.Translation(O) @ G.to_4x4()
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'pacifica.js'), encoding='utf8').read()
PAT = [re.search(r'<path d="(M238 940[^"]+)" fill', src).group(1), re.search(r'<path d="(M1498 927C1516[^"]+)"', src).group(1)]


def outline(d):
    tk = re.findall(r'[A-Za-z]|-?[\d.]+', d); i = 0; cur = (0, 0); P = []; cmd = ''
    def num():
        nonlocal i; i += 1; return float(tk[i - 1])
    while i < len(tk):
        if tk[i].isalpha(): cmd = tk[i]; i += 1
        if cmd == 'Z': break
        if cmd in 'ML': cur = (num(), num()); P.append(cur)
        elif cmd == 'H': cur = (num(), cur[1]); P.append(cur)
        elif cmd == 'V': cur = (cur[0], num()); P.append(cur)
        elif cmd == 'C':
            a, b, c = (num(), num()), (num(), num()), (num(), num())
            for k in range(1, 13): t = k / 12; P.append(tuple((1 - t) ** 3 * cur[j] + 3 * (1 - t) ** 2 * t * a[j] + 3 * (1 - t) * t * t * b[j] + t ** 3 * c[j] for j in (0, 1)))
            cur = c
    return P


def slab(name, P, y0, y1, mt, bev):
    cd = bpy.data.curves.new(name, 'CURVE'); cd.dimensions = '2D'; cd.fill_mode = 'BOTH'; cd.extrude = (y1 - y0) / 2 - bev; cd.bevel_depth = bev; cd.bevel_resolution = 4; cd.offset = -bev
    s = cd.splines.new('POLY'); s.points.add(len(P) - 1); s.use_cyclic_u = True
    for i, (x, y) in enumerate(P): s.points[i].co = ((x - 640) * K, (960 - y) * K, 0, 1)
    o = bpy.data.objects.new(name, cd); sc.collection.objects.link(o); cd.materials.append(M[mt]); o.parent = root; o.rotation_euler = (math.radians(90), 0, 0); o.location = (0, -(y0 + y1) / 2, 0); return o


slab('body', outline(PAT[0]), -0.042, 0.0, 'black', 0.006); slab('headst', outline(PAT[1]), -0.018, -0.004, 'wood', 0.001)
# гриф: напівкругла спинка
bm = bmesh.new(); rings = []
for x, h in ((760, 46), (1000, 43), (1250, 38), (1500, 33), (1545, 36)):
    rings.append([bm.verts.new(((x - 640) * K, -0.003 + 0.021 * math.sin(math.pi * k / 14), h * K * math.cos(math.pi * k / 14))) for k in range(15)])
for a, b in zip(rings, rings[1:]):
    for k in range(14): bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
me = bpy.data.meshes.new('neck'); bm.to_mesh(me); bm.free(); me.materials.append(M['wood']); o = bpy.data.objects.new('neck', me); sc.collection.objects.link(o); o.parent = root
for p in me.polygons: p.use_smooth = True
# лице гітари: малюнок з програми
bm = bmesh.new(); uv = bm.loops.layers.uv.new(); vs = [bm.verts.new(((x - 640) * K, -0.0015, (960 - y) * K)) for x, y in ((205, 1230), (1845, 1230), (1845, 660), (205, 660))]
f = bm.faces.new(vs)
for lp, q in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): lp[uv].uv = q
me = bpy.data.meshes.new('face'); bm.to_mesh(me); bm.free(); m = bpy.data.materials.new('face'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(os.path.join(P3, 'guitar.png'))
nt.links.new(im.outputs['Color'], b.inputs['Base Color']); nt.links.new(im.outputs['Alpha'], b.inputs['Alpha']); b.inputs['Roughness'].default_value = 0.3; b.inputs['Specular IOR Level'].default_value = 0.15
me.materials.append(m); o = bpy.data.objects.new('face', me); sc.collection.objects.link(o); o.parent = root

# ---------- руки ----------
CURL = {}


def solve(s, f, target, tipdir, w=0.012, lim=((-14, 15, 4), (0, 85, 5), (5, 100, 5), (5, 60, 5))):
    """Палець дотягується кінчиком до target, остання фаланга дивиться вздовж tipdir."""
    nm = ['finger%d-%d%s' % (f, k, s) for k in (1, 2, 3)]; n = hand_frame(s) @ V((0, 1, 0)); P = W(nm[0]); D = [dirw(x) for x in nm]; Ls = [(W(x, True) - W(x)).length for x in nm]
    ax0 = D[0].cross(n).normalized(); best = (1e9, None); tipdir = tipdir.normalized(); rng = [range(*q) for q in lim]
    R = lambda a, x: Matrix.Rotation(math.radians(a), 3, x)
    for sp in rng[0]:
        S_ = R(sp, n); ax = S_ @ ax0; d = [S_ @ q for q in D]
        for a in rng[1]:
            p1 = P + (R(a, ax) @ d[0]) * Ls[0]
            for b in rng[2]:
                p2 = p1 + (R(a + b, ax) @ d[1]) * Ls[1]
                if abs((target - p2).length - Ls[2]) > 0.012: continue
                for g in rng[3]:
                    e = R(a + b + g, ax) @ d[2]; c = (p2 + e * Ls[2] - target).length + w * (1 - e.dot(tipdir)) + 0.00003 * abs(g - 0.65 * b) + 0.00008 * abs(sp)
                    if c < best[0]: best = (c, (sp, a, b, g), (p2 + e * Ls[2] - target).length)
    print('G finger', s, f, best)
    if best[1] is None: return curl(s, f, (30, 50, 30))
    curl(s, f, best[1][1:], best[1][0] or 0.001)


def reach(s, target, weights=(0.5, 0.8, 1.0)):
    nm = ['finger1-%d%s' % (k, s) for k in (1, 2, 3)]
    for _ in range(8):
        for b, w in zip(nm[::-1], weights[::-1]):
            tip = W(nm[2], True); h = W(b); q = (tip - h).rotation_difference(target - h); q = q.to_matrix().to_quaternion(); rot_world(b, q.slerp(q.__class__((1, 0, 0, 0)), 1 - 0.35 * w).to_matrix())
    print('G thumb', s, (W(nm[2], True) - target).length)


# ліва: пальці приблизно біля акорду C; вказівний не дістає точно, тому на картинці це не підписано як акорд
Ys = lambda st, x: 960 + (3.5 - st) * (10 + (1500 - x) / 1065 * 7)
# положення кисті знайдене перебором: кінчики пальців на ладах, зап'ястя майже рівне
hp_ = (0.4718, -0.0419, 0.0437, 1.4245, -0.0976, 0.4426)
kn = O + U * hp_[0] + VV * hp_[1] + N_ * hp_[2]
hd = (U * hp_[4] + VV * math.cos(hp_[3]) + N_ * math.sin(hp_[3])).normalized(); pn = VV * math.sin(hp_[3]) - N_ * math.cos(hp_[3])
pn = (pn - hd * pn.dot(hd)).normalized(); pn = Matrix.Rotation(hp_[5], 3, hd) @ pn
for _ in range(3):
    L_ = kn - hd * (W('finger3-1.L') - W('wrist.L')).length
    limb(['upperarm01.L', 'upperarm02.L'], ['lowerarm01.L', 'lowerarm02.L'], 'wrist.L', L_, (0.75, 0.25, -1.0))
    orient('.L', hd, pn)
fa = dirw('lowerarm02.L'); print('G wristbend', math.degrees(fa.angle(hd)))
near = lambda sp, a, b, g: ((max(-20, sp - 8), min(20, sp + 8) + 1, 2), (a - 12, a + 13, 3), (b - 12, b + 13, 3), (max(0, g - 15), g + 16, 3))
solve('.L', 2, gp(1450, Ys(2, 1450), 0.009), -N_ - VV * 0.35, lim=near(-18, 39, 85, 45))
solve('.L', 3, gp(1394, Ys(4, 1394), 0.009), -N_ - VV * 0.35, lim=near(0, 39, 61, 54))
solve('.L', 4, gp(1342, Ys(5, 1342), 0.009), -N_ - VV * 0.35, lim=near(18, 48, 29, 36))
solve('.L', 5, gp(1300, 1000, 0.034), -N_ + VV * 0.4, lim=near(-18, -6, 45, 36))
reach('.L', gp(1390, 922, -0.028), (0.9, 0.9, 0.22))
# права: медіатор між великим і вказівним
# напрямок кисті й ліктя знайдені перебором: зап'ястя майже рівне, рука над корпусом
rt, rp, rr_, rpole = (0.795, -0.105, -0.26, (-0.4, 1.5, 0.9)) if sit else (0.90, -0.20, -0.30, (-1.2, 1.395, -0.509))
rd = (U * math.cos(rt) * math.cos(rp) - VV * math.sin(rt) * math.cos(rp) - N_ * math.sin(rp)).normalized(); rn = VV * 0.42 - N_ * 0.88
rn = Matrix.Rotation(rr_, 3, rd) @ (rn - rd * rn.dot(rd)).normalized()
wr = gp(640, 946, 0.0) + VV * 0.045 - U * 0.115 + N_ * 0.060
for k in range(3):
    limb(['upperarm01.R', 'upperarm02.R'], ['lowerarm01.R', 'lowerarm02.R'], 'wrist.R', wr, rpole)
    orient('.R', rd, rn)
    for b in ('finger2-1.R', 'finger2-2.R', 'finger2-3.R'): PB[b].matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update(); curl('.R', 2, (32, 62, 34))
    T = W('finger2-3.R', True); q = T - gp(640, 950, 0.024); wr = wr - q; print('G Tmiss', q.length)
print('G wristbendR', math.degrees(dirw('lowerarm02.R').angle(rd)))
for f, a in ((3, (40, 52, 30)), (4, (44, 54, 32)), (5, (46, 50, 30))): curl('.R', f, a)
T = W('finger2-3.R', True); reach('.R', T + N_ * 0.010 + VV * 0.004 + U * 0.004, (0.6, 0.8, 1.0))
c = (T + W('finger1-3.R', True)) / 2 + U * 0.009 + N_ * 0.004; pd = (U * 0.75 - N_ * 0.45 - VV * 0.45).normalized(); pu = (VV - pd * VV.dot(pd)).normalized()
bm = bmesh.new(); vs = [bm.verts.new(c + pu * (0.0115 * math.cos(q)) * (1 if math.sin(q) < 0 else 1 - 0.75 * math.sin(q) ** 2) + pd * (0.010 * math.sin(q) if math.sin(q) < 0 else 0.017 * math.sin(q))) for q in [i * math.pi / 16 for i in range(32)]]
bm.faces.new(vs); me = bpy.data.meshes.new('pick'); bm.to_mesh(me); bm.free(); me.materials.append(M['pick']); o = bpy.data.objects.new('pick', me); sc.collection.objects.link(o); k = o.modifiers.new('s', 'SOLIDIFY'); k.thickness = 0.0012
# нігті: лежать на тильній поверхні останньої фаланги
bpy.context.view_layer.update(); ev = human.evaluated_get(bpy.context.evaluated_depsgraph_get()); iv = ev.matrix_world.inverted()
for s in ('.R', '.L'):
    for f in range(1, 6):
        a, b = W('finger%d-2%s' % (f, s)), W('finger%d-3%s' % (f, s)); e = W('finger%d-3%s' % (f, s), True); d = (e - b).normalized(); m_ = (b - a).normalized()
        dor = m_ - d * m_.dot(d)                          # згин веде кінчик до долоні, тильний бік навпаки
        n = hand_frame(s) @ V((0, 1, 0))
        if f == 1 or dor.length < 0.15: dor = -(n - d * n.dot(d)) if f > 1 else (hand_frame(s) @ V((0, 0, 1))) * (-1 if False else 1)
        if f == 1:
            z = W('finger3-1' + s) - b; dor = -(z - d * z.dot(d))
        dor.normalize(); q = b + d * (e - b).length * 0.72; hit, loc, nor, _ = ev.ray_cast(iv @ (q + dor * 0.03), iv.to_3x3() @ -dor, distance=0.04)
        if not hit: continue
        loc = ev.matrix_world @ loc; nor = (ev.matrix_world.to_3x3() @ nor).normalized(); y = (d - nor * d.dot(nor)).normalized(); x = y.cross(nor)
        o = ball((0, 0, 0), 1, 'nail'); g = 1.25 if f == 1 else 0.8 if f == 5 else 1; o.matrix_world = Matrix.Translation(loc - nor * 0.0012) @ Matrix((x * 0.0045 * g, y * 0.0062 * g, nor * 0.0021)).transposed().to_4x4()
if sit:
    z = W('upperleg01.R').z - 0.085
    def box(c, s):
        bpy.ops.mesh.primitive_cube_add(size=1, location=c); o = bpy.context.object; o.scale = s; o.data.materials.append(M['chair']); bv = o.modifiers.new('b', 'BEVEL'); bv.width = 0.008; bv.segments = 3
    y = W('upperleg01.R').y
    box((0, y - 0.05, z - 0.02), (0.44, 0.42, 0.04))
    for x in (-0.19, 0.19):
        for dy in (-0.23, 0.13): box((x, y + dy, (z - 0.04) / 2), (0.04, 0.04, z - 0.04))
if not sit:
    sh = W('upperarm01.L'); nk = W('neck01'); sx = (sh.x + nk.x) / 2 + 0.01; y0 = W('spine02').y
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); st = bpy.data.objects['shirt'].evaluated_get(dg); iv = st.matrix_world.inverted()
    a = gp(978, 793, -0.02); e = V((sx, 0, sh.z + 0.09)); PT = []
    for i in range(41):
        k = i / 40; x = a.x + (e.x - a.x) * k; zz = a.z + (e.z - a.z) * k; hit, loc, nor, _ = st.ray_cast(iv @ V((x, -1.5, zz)), iv.to_3x3() @ V((0, 1, 0)))
        if hit: PT.append((st.matrix_world @ loc + V((0, -0.006 - 0.02 * (1 - k) ** 2, 0.003)), k))
    PT = [(a, 0)] + PT[2:]; l = PT[-1][0]; PT += [(l + V((0, 0.03, 0.012)), 1), (l + V((-0.003, 0.10, 0.0)), 1), (l + V((-0.01, 0.15, -0.08)), 1)]
    bm = bmesh.new(); w = V((e.z - a.z, 0, -(e.x - a.x))).normalized() * 0.022; R_ = [(bm.verts.new(p - w * (0.35 if i == 0 else 1)), bm.verts.new(p + w * (0.35 if i == 0 else 1))) for i, (p, k) in enumerate(PT)]
    for (p, q), (u, v) in zip(R_, R_[1:]): bm.faces.new((p, q, v, u))
    me = bpy.data.meshes.new('strap'); bm.to_mesh(me); bm.free(); me.materials.append(M['strap']); o = bpy.data.objects.new('strap', me); sc.collection.objects.link(o)
    q = o.modifiers.new('s', 'SMOOTH'); q.iterations = 4; q = o.modifiers.new('t', 'SOLIDIFY'); q.thickness = 0.003
# ---------- світло й камера ----------
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (0.85, 0.9, 1, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = 0.40
for loc, e, sz, col in (((-1.8, -2.6, 2.6), 85, 1.4, (1, 0.94, 0.86)), ((2.4, -1.8, 1.6), 18, 1.6, (0.85, 0.92, 1)), ((1.2, 1.8, 2.4), 50, 0.8, (1, 1, 1)), ((-1.6, 1.6, 2.0), 30, 0.8, (1, 1, 1))):
    L = bpy.data.lights.new('l', 'AREA'); L.energy = e; L.size = sz; L.color = col; o = bpy.data.objects.new('l', L); o.location = loc; o.rotation_euler = (V((0, 0, 0.9)) - V(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
cyc = mat('cyc', (0.80, 0.83, 0.86), 0.9); bm = bmesh.new(); PR = [(-9, 0.0), (1.2, 0.0)] + [(1.2 + 1.6 * math.sin(a * math.pi / 24), 1.6 - 1.6 * math.cos(a * math.pi / 24)) for a in range(1, 13)] + [(2.8, 7)]
A_ = [bm.verts.new((-9, y, z)) for y, z in PR]; B_ = [bm.verts.new((9, y, z)) for y, z in PR]
for i in range(len(PR) - 1): bm.faces.new((A_[i], B_[i], B_[i + 1], A_[i + 1]))
me = bpy.data.meshes.new('cyc'); bm.to_mesh(me); bm.free(); me.materials.append(cyc); sc.collection.objects.link(bpy.data.objects.new('cyc', me))
for p in me.polygons: p.use_smooth = True
hz = 1.36 if sit else 1.82
cd = bpy.data.cameras.new('c'); cd.lens = 85; cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam
tgt = V((0.06, 0, hz / 2 - 0.05)); dist = 4.2 if sit else 5.2; cam.location = tgt + V((0.35, -dist, 0.35)); cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 24 * 1.0; cd.angle = 2 * math.atan((hz / 2 + 0.10) / dist)
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24 if FAST else 160; sc.cycles.use_denoising = True
try:
    pr = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
        try: pr.compute_device_type = t; pr.get_devices(); break
        except Exception: pass
    for d in pr.devices: d.use = True
    sc.cycles.device = 'GPU'
except Exception as e: print('CPU', e)
sc.render.film_transparent = False; sc.view_settings.exposure = 0.25; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.resolution_x, sc.render.resolution_y = (1400, 1400) if sit else (1200, 1500)
sc.render.resolution_percentage = 50 if FAST else 100
sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = OUT; bpy.ops.render.render(write_still=True)
# точки для підписів: частка ширини й висоти кадру
from bpy_extras.object_utils import world_to_camera_view as wc
for n_, p in (('waist', gp(650, 1120, 0.0)), ('armR', W('lowerarm02.R')), ('pick', c), ('handL', W('finger3-1.L')), ('shoulderR', W('upperarm01.R')), ('shoulderL', W('upperarm01.L')), ('footL', W('foot.L', True)), ('spine', W('spine03'))): q = wc(sc, cam, p); print('PT', n_, round(q.x, 3), round(1 - q.y, 3))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(P3, POSE + '.blend'))
