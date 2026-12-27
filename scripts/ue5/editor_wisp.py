"""Staged import only. Leave the original Generated packs untouched."""
import json
import os
from pathlib import Path
import runpy

import unreal as u


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(u.Paths.convert_relative_path_to_full(u.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    dest = folder / 'Content/PondWisp'
    if dest.exists():
        raise RuntimeError('existing wisp')
    recipe = json.loads((folder / 'recipe.json').read_text(encoding='utf-8'))
    asset, = recipe['assets']
    if asset['id'] != 'wisp':
        raise ValueError('unexpected source')
    importer = runpy.run_path(str(Path(__file__).with_name('editor_glb.py')))
    result = dict(sha256=asset['sha256'], objects=[], errors=[])
    importer['load_asset'](folder, asset, result, importer['configure'](), True)
    importer['save_report'](folder, {'wisp': result})
    if result['errors']:
        raise RuntimeError(str(result['errors']))
    u.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(['/Game/Generated'])
    noise = u.load_asset('/Game/Generated/Spring/PondNoise.PondNoise')
    if not noise:
        raise RuntimeError('noise')
    surface = runpy.run_path(str(Path(__file__).with_name('editor_surface.py')))
    settings = json.loads((folder / 'spring.json').read_text(encoding='utf-8'))
    code = surface['lighting'](settings, recipe['height'])
    master = surface['master']('PondShade', code, noise, recipe['span'], root='/Game/PondWisp/Surface')
    objects = {}
    for row in result['objects']:
        path = row['path']
        name = importer['source_name'](asset, row)
        if row['kind'] == 'MaterialInstanceConstant':
            surface['bind_instance'](path, master, recipe['surfaces'][name])
        if row['kind'] in ('SkeletalMesh', 'AnimSequence'):
            objects[name] = path
    if set(objects) != set(asset['clips']) | {'wisp_body'}:
        raise ValueError('unexpected mesh or clip')
    (dest / 'Data').mkdir()
    index = dict(sha256=asset['sha256'], objects=objects, clips=asset['clips'])
    (dest / 'Data/Wisp.json').write_text(json.dumps(index, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
