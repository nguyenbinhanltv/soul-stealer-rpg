"""Build materials for the moving guard and steel from the original colour and inlay atlas."""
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
    if (folder / 'Content/PondForge').exists():
        raise RuntimeError('nonempty destination')
    root = '/Game/PondForge'
    tools = u.AssetToolsHelpers.get_asset_tools()
    task = u.AssetImportTask()
    for key, value in dict(filename=str(folder / 'Derived/OneAtlas.png'), destination_path=root,
                           automated=True, replace_existing=False, save=True, async_=False).items():
        task.set_editor_property(key, value)
    tools.import_asset_tasks([task])
    tex, = [a for a in task.get_objects() if isinstance(a, u.Texture2D)]
    tex.set_editor_property('srgb', True)
    tex.set_editor_property('compression_no_alpha', False)
    tex.set_editor_property('mip_gen_settings', u.TextureMipGenSettings.TMGS_SIMPLE_AVERAGE)
    if not u.EditorAssetLibrary.save_loaded_asset(tex, False):
        raise RuntimeError('saving great sword atlas')
    u.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(['/Game/Generated'])
    noise = u.load_asset('/Game/Generated/Spring/PondNoise')
    if not noise:
        raise RuntimeError('missing noise')
    surface = runpy.run_path(str(Path(__file__).with_name('editor_surface.py')))
    recipe = json.loads((folder / 'recipe.json').read_text(encoding='utf-8'))
    settings = json.loads((folder / 'spring.json').read_text(encoding='utf-8'))
    code = surface['lighting'](settings, recipe['height'])
    master = surface['master']('PondGreat', code, noise, recipe['span'], tex, root=root)
    for name, spec in recipe['surfaces'].items():
        obj = tools.create_asset(name, root, u.MaterialInstanceConstant, u.MaterialInstanceConstantFactoryNew())
        if not obj:
            raise RuntimeError(name)
        tip, length = recipe['span']
        spec['params'].update(BaseZ=tip + length, SpanZ=-length)
        surface['bind_instance'](obj.get_path_name(), master, spec)


if __name__ == '__main__':
    main()
