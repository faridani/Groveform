"""Local UE smoke test. Run via a disposable commandlet project only."""
from pathlib import Path
import json
import os
import unreal

checks = Path(__file__).resolve().parent.parent / ".checks"
task = unreal.AssetImportTask()
task.filename = os.environ.get('GROVEFORM_TEST_GLB', str(checks / 'unpacked' / 'Groveform.glb'))
manifest = Path(task.filename).parent.parent / "manifest.json"
clip = json.loads(manifest.read_text())["animation"] if manifest.is_file() else "static"
task.destination_path = '/Game/GroveformCheck'
task.automated = True
task.save = False
task.replace_existing = False
unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
assets = []
for path in task.imported_object_paths:
    obj = unreal.load_asset(path)
    item = dict(path=path,kind=obj.get_class().get_name())
    if isinstance(obj, unreal.StaticMesh):
        item["vertices"] = obj.get_num_vertices(0)
        item["bounds"] = str(obj.get_bounding_box())
    if isinstance(obj, unreal.AnimSequence):
        item["seconds"] = obj.get_play_length()
        item["skeleton"] = obj.get_editor_property("skeleton").get_name()
    if isinstance(obj, unreal.SkeletalMesh):
        item["skeleton"] = obj.get_editor_property("skeleton").get_name()
    assets.append(item)
(checks / "unreal-result.json").write_text(json.dumps(assets,indent=2))
if clip == "static":
    assert any(a["kind"] == "StaticMesh" and a["vertices"] > 0 for a in assets)
else:
    timed = [a for a in assets if a["kind"] == "AnimSequence"]
    expected = json.loads(manifest.read_text()).get("durationSeconds", 4 if clip == "wind" else 3.4)
    assert timed and all(abs(a["seconds"] - expected) < .05 for a in timed), timed
    skeletons = {a["skeleton"] for a in assets if a["kind"] == "SkeletalMesh"}
    animated = {a["skeleton"] for a in timed}
    assert animated <= skeletons
    if clip != 'die':
        assert animated == skeletons
