"""Import the unmodified brush pixels as a linear texture in the staging project."""
import os
from pathlib import Path
import runpy

import unreal as u


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(u.Paths.convert_relative_path_to_full(u.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    dest = '/Game/PondCoils'
    if (folder / 'Content/PondCoils').exists():
        raise RuntimeError('nonempty destination')
    task = u.AssetImportTask()
    for key, value in dict(filename=str(folder / 'Derived/BladeBrush.png'), destination_path=dest,
                           automated=True, replace_existing=False, save=True, async_=False).items():
        task.set_editor_property(key, value)
    u.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    tex, = [a for a in task.get_objects() if isinstance(a, u.Texture2D)]
    tex.set_editor_property('compression_settings', u.TextureCompressionSettings.TC_VECTOR_DISPLACEMENTMAP)
    tex.set_editor_property('srgb', False)
    tex.set_editor_property('mip_gen_settings', u.TextureMipGenSettings.TMGS_SIMPLE_AVERAGE)
    tex.set_editor_property('address_y', u.TextureAddress.TA_CLAMP)
    if not u.EditorAssetLibrary.save_loaded_asset(tex, False):
        raise RuntimeError('brush texture')
    create = runpy.run_path(str(Path(__file__).with_name('editor_ink.py')))['create']
    create('BladeCoil', (folder / 'coils.ush').read_text(encoding='utf-8'), tex, dest)


if __name__ == '__main__':
    main()
