"""Convert a local, embedded Groveform GLB to Blender, FBX and USD."""
import sys
from math import sin, cos
from pathlib import Path

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
model = Path(args[0]).resolve()
portrait = len(args) == 4
fbx_only = args[1:] == ['--unity']
out = model.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
if fbx_only:
    bpy.context.scene.render.fps = 30
bpy.ops.import_scene.gltf(filepath=str(model), import_pack_images=True)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
if not meshes or not all(len(obj.data.polygons) for obj in meshes):
    raise ValueError("No plant geometry")
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0
materials = [obj.active_material for obj in meshes]
textures = out / "textures"
textures.mkdir(exist_ok=True)
# Keep the original pixels from the GLB, including all alpha values.
for mat in materials:
    nodes = mat.node_tree.nodes
    shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    links = mat.node_tree.links
    for node in list(nodes):
        if node.type != 'TEX_IMAGE' or not node.image:
            continue
        image = node.image
        if image.colorspace_settings.name == 'sRGB':
            channel = "BaseColor"
            links.new(node.outputs['Color'], shader.inputs['Base Color'])
            if mat.name.startswith('Foliage'):
                links.new(node.outputs['Alpha'], shader.inputs['Alpha'])
        elif any(c.to_node.type == 'NORMAL_MAP' for c in node.outputs['Color'].links):
            channel = "NormalGL"
        else:
            channel = "ORM"
        image.name = mat.name + "_" + channel
        path = textures / (image.name + (".jpg" if image.file_format == 'JPEG' else ".png"))
        path.write_bytes(image.packed_file.data)
        image.filepath_raw = str(path)
    # Keep a vertex-color fallback for untextured low-poly meshes.
    if not any(n.type == 'TEX_IMAGE' for n in nodes):
        obj = next(o for o in meshes if o.active_material == mat)
        attr = obj.data.color_attributes.active_color
        if attr and len(attr.data):
            samples = [attr.data[i].color for i in range(0,len(attr.data),max(1,len(attr.data)//250))]
            shader.inputs['Base Color'].default_value = [sum(c[i] for c in samples)/len(samples) for i in range(4)]
    mat.use_backface_culling = False

# Export clean geometry before adding the Blender-only render rig.
if not portrait:
    animate = fbx_only and bool(bpy.data.actions)
    if animate:
        # Wind and shake swing both directions. Imported zero-starting
        # morphs otherwise clamp the negative half of their tracks.
        for key in bpy.data.shape_keys:
            for block in key.key_blocks[1:]:
                if block.name.startswith(("Breeze_", "Shake")):
                    block.slider_min = -1
        scene.frame_start = 0
        scene.frame_end = round(max(a.frame_range[1] for a in bpy.data.actions))
        scene.frame_set(0)
    # The GLB already consists of triangles. Triangulating again in the
    # Blender FBX exporter copies the mesh and freezes its shape keys.
    bpy.ops.export_scene.fbx(filepath=str(model.with_suffix(".fbx")), check_existing=False,
        use_triangles=False, mesh_smooth_type='FACE', colors_type='LINEAR',
        path_mode='RELATIVE', embed_textures=False, bake_anim=animate, use_tspace=True,
        bake_anim_use_all_actions=False, bake_anim_use_nla_strips=False,
        axis_forward='-Z', axis_up='Y', bake_anim_simplify_factor=0,
        apply_unit_scale=True, add_leaf_bones=False)
    if fbx_only:
        if not model.with_suffix(".fbx").is_file():
            raise RuntimeError('Missing FBX after export')
        bpy.ops.wm.quit_blender()
        sys.exit(0)
    bpy.ops.wm.usd_export(filepath=str(out / "Groveform.usdc"), check_existing=False,
        export_animation=False, export_uvmaps=True, export_mesh_colors=True,
        export_normals=True, export_materials=True, generate_preview_surface=True,
        export_textures_mode='KEEP', relative_paths=True, convert_world_material=False,
        root_prim_path='/Groveform', export_custom_properties=False)

# Preserve authored vertex shading, cutouts and mild translucency for Cycles.
for mat in materials:
    tree = mat.node_tree
    shader = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    mix = next((n for n in tree.nodes if n.type == 'MIX'), None)
    if mix:
        tree.links.new(mix.outputs['Result'], shader.inputs['Base Color'])
    if mat.name.startswith('Foliage'):
        shader.inputs['Subsurface Weight'].default_value = .07
        shader.inputs['Subsurface Scale'].default_value = .001
        shader.inputs['Specular IOR Level'].default_value = .27
        shader.inputs['Sheen Weight'].default_value = .09

rig = bpy.data.collections.new("Studio lighting")
scene.collection.children.link(rig)
points = [obj.matrix_world @ Vector(v) for obj in meshes for v in obj.bound_box]
height = max(v.z for v in points)
span = max(height, max(max(v[k] for v in points) - min(v[k] for v in points) for k in (0, 1)))
target = Vector((0, 0, height*.50))
def aim(name, data, direction):
    obj = bpy.data.objects.new(name, data)
    rig.objects.link(obj)
    obj.location = target + span * Vector(direction)
    obj.rotation_euler = (target - obj.location).to_track_quat('-Z', 'Y').to_euler()
    return obj
cam = bpy.data.cameras.new("Plant portrait")
cam.lens = 61
cam.clip_end = max(200, 10*span)
cam.clip_start = .001
yaw, pitch = (float(args[2]), float(args[3])) if portrait else (.27, .10)
direction = Vector((sin(yaw)*cos(pitch), -cos(yaw)*cos(pitch), sin(pitch)))
scene.camera = aim("Plant portrait", cam, direction * 2.14)
for name, direction, watts, color in [
        ('Key', (-2, -1, 3), 3.6, (1,.91,.79)),
        ('Rim', (1, 2, 2), 2.2, (1,.93,.81)),
        ('Fill', (1, -3, .6), 1.1, (.89, .95, 1.))]:
    light = bpy.data.lights.new(name, 'SUN')
    light.energy = watts
    light.angle = .12
    light.color = color
    aim(name, light, direction)
scene.world = bpy.data.worlds.new('Sky')
scene.world.color = (.50, .60, .72)
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.64,.72,.81,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value = 1.15
scene.view_settings.exposure = .65
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.cycles.transparent_max_bounces = 32
scene.render.resolution_x = scene.render.resolution_y = 1600
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        area.spaces.active.region_3d.view_perspective = 'CAMERA'
        area.spaces.active.overlay.show_overlays = False
        area.spaces.active.shading.color_type = 'VERTEX'
bpy.ops.object.select_all(action='DESELECT')
if portrait:
    scene.render.resolution_x = scene.render.resolution_y = int(args[1])
    scene.render.filepath = str(out / 'Portrait.png')
    bpy.ops.render.render(write_still=True)
else:
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "Groveform.blend"), compress=True, relative_remap=True)
