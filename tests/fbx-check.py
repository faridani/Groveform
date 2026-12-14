"""Import Groveform CLI output into an empty Blender scene for dimensional and texture checks."""
import json
from pathlib import Path
import sys

import bpy

for arg in sys.argv[sys.argv.index('--') + 1:]:
    folder = Path(arg).resolve()
    manifest = json.loads((folder / 'manifest.json').read_text())
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(folder / manifest['files']['unity']))
    meshes = [obj for obj in bpy.context.scene.objects if obj.type == 'MESH']
    top = max((obj.matrix_world @ vertex.co).z for obj in meshes for vertex in obj.data.vertices)
    missing = [img.filepath for img in bpy.data.images if not img.size[0]]
    keys = [obj.data.shape_keys for obj in meshes if obj.data.shape_keys]
    print(folder.name, len(meshes), 'meshes', round(top,4), 'metres',
          len(bpy.data.images), 'images', len(keys), 'blend shape sets',
          [(action.name, tuple(action.frame_range)) for action in bpy.data.actions])
    assert meshes and not missing, missing
    assert all(obj.data.uv_layers and obj.data.color_attributes for obj in meshes)
    if manifest['parameters']['loss'] == 0:
        assert abs(top - manifest['parameters']['height']) < .002
    if manifest['animation'] != 'static':
        assert keys and bpy.data.actions, 'FBX motion was not preserved'
        samples = []
        scene = bpy.context.scene
        end = max(action.frame_range[1] for action in bpy.data.actions)
        for frame in (1, int(end * .23), int(end * .58), int(end)):
            scene.frame_set(frame)
            samples.append(tuple(round(block.value, 5) for key in keys for block in key.key_blocks[1:]))
        assert len(set(samples)) > 1, "Blend shape weights are constant"
        if manifest["animation"] == "wind":
            assert all(abs(a - b) < .002 for a, b in zip(samples[0], samples[-1])), "Wind loop is open"
            assert any(value < -.1 for value in samples[2]), "Negative sway was clipped"
        seconds = (end - 1) / scene.render.fps
        expected = manifest.get("durationSeconds", 4 if manifest["animation"] == "wind" else 3.4)
        assert abs(seconds - expected) < .05, seconds
    if manifest['files']['textures']:
        assert any('Foliage' in img.filepath for img in bpy.data.images) or len(meshes) == 1
