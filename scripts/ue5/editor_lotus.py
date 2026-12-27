"""Import the web emblem atlas as a linear texture in the staging project."""
import os
from pathlib import Path
import runpy

import unreal as u


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(u.Paths.convert_relative_path_to_full(u.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    dest = '/Game/PondLotus'
    if (folder / 'Content/PondLotus').exists():
        raise RuntimeError('nonempty destination')
    task = u.AssetImportTask()
    for key, value in dict(filename=str(folder / 'GiftSigns.png'), destination_path=dest,
                           automated=True, replace_existing=False, save=True, async_=False).items():
        task.set_editor_property(key, value)
    u.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    tex, = [a for a in task.get_objects() if isinstance(a, u.Texture2D)]
    tex.set_editor_property('compression_settings', u.TextureCompressionSettings.TC_VECTOR_DISPLACEMENTMAP)
    tex.set_editor_property('srgb', False)
    tex.set_editor_property('mip_gen_settings', u.TextureMipGenSettings.TMGS_SIMPLE_AVERAGE)
    tex.set_editor_property('address_x', u.TextureAddress.TA_CLAMP)
    tex.set_editor_property('address_y', u.TextureAddress.TA_CLAMP)
    if not u.EditorAssetLibrary.save_loaded_asset(tex, False):
        raise RuntimeError('gift signs')
    create = runpy.run_path(str(Path(__file__).with_name('editor_ink.py')))['create']
    u.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(['/Game/Generated'])
    field = u.EditorAssetLibrary.load_asset('/Game/Generated/Spring/PondNoise')
    if not isinstance(field, u.Texture2D):
        raise RuntimeError('missing spring noise')
    create('Sign', (folder / 'Sign.ush').read_text(encoding='utf-8'), field, dest, extra=[
        ('Atlas', u.MaterialExpressionTextureObject, dict(texture=tex,
                                                          sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)),
    ])
    create('Seal', (folder / 'Seal.ush').read_text(encoding='utf-8'), field, dest)
    create('Petal', (folder / 'Petal.ush').read_text(encoding='utf-8'), field, dest, masked=True, extra=[
        ('World', u.MaterialExpressionWorldPosition, {}),
        ('ToEye', u.MaterialExpressionCameraVectorWS, {}),
        ('Facing', u.MaterialExpressionTwoSidedSign, {}),
    ])


if __name__ == '__main__':
    main()
