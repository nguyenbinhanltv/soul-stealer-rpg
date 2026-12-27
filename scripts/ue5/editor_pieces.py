"""Rebind each piece to the original imported steel materials, leaving the base pack untouched."""
import hashlib
import json
import os
from pathlib import Path
import runpy

import unreal as u


def build(pack):
    if pack not in ('PondPieces', 'PondMyriad'):
        raise ValueError(pack)
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(u.Paths.convert_relative_path_to_full(u.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    dest = folder / 'Content' / pack
    if dest.exists():
        raise RuntimeError('existing pieces')
    report = json.loads((folder / 'pieces.json').read_text(encoding='utf-8'))
    source = folder / 'pieces.glb'
    if source.is_symlink() or hashlib.sha256(source.read_bytes()).hexdigest() != report['digest']:
        raise ValueError('changed steel')
    u.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(['/Game/Generated'])
    configure = runpy.run_path(str(Path(__file__).with_name('editor_glb.py')))['configure']
    manager = u.InterchangeManager.get_interchange_manager_scripted()
    data = u.InterchangeManager.create_source_data(str(source))
    params = configure()
    pipeline = u.load_asset('/Game/Settings/HonKiemGLTF')
    pipeline.get_editor_property('mesh_pipeline').set_editor_property('collision', False)
    if not u.EditorAssetLibrary.save_loaded_asset(pipeline, False):
        raise RuntimeError('cannot configure cosmetic-only import')
    objects = manager.import_asset('/Game/' + pack + '/Steel', data, params)
    found = {}
    for mesh in objects or []:
        if not isinstance(mesh, u.StaticMesh):
            continue
        key = mesh.get_name()
        spec = report['meshes'][key]
        box = mesh.get_bounding_box()
        dimensions = [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z]
        if max(abs(a-b) for a, b in zip(dimensions, spec['bounds'])) > .01:
            raise ValueError(f"different local geometry {key}: {dimensions}, expected {spec['bounds']}")
        if mesh.get_num_sections(0) != len(spec['surfaces']) or mesh.get_num_triangles(0) != spec['visible']:
            raise ValueError('changed LOD0 ' + key)
        materials = [slot.material_interface.get_name() for slot in mesh.get_editor_property('static_materials')]
        if key in found or sorted(materials) != sorted(spec['surfaces']):
            raise ValueError(f'{key}: changed material bindings {materials}')
        for i, name in enumerate(materials):
            mat = u.load_asset('/Game/Generated/blades/blades/Materials/' + name)
            if not mat:
                raise RuntimeError('missing ' + name)
            mesh.set_material(i, mat)
        if not u.EditorAssetLibrary.save_loaded_asset(mesh, False):
            raise RuntimeError('save ' + key)
        found[key] = mesh.get_path_name()
    if set(found) != set(report['meshes']):
        raise ValueError('missing meshes')
    (dest / 'Data').mkdir()
    value = dict(blades=report['blades'], forms=report['forms'], meshes=found,
                 triangles={key: spec['visible'] for key, spec in report['meshes'].items()})
    if pack == 'PondMyriad':
        value.update(ghosts=report['ghosts'], light=report['light'])
    (dest / 'Data/Steel.json').write_text(json.dumps(value, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    build('PondPieces')
