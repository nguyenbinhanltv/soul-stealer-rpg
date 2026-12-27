"""Create the warning and lightning materials in a clean import workspace."""
import os
from pathlib import Path
import runpy

import unreal as u


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(u.Paths.convert_relative_path_to_full(u.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    if (folder / 'Content/PondStorm').exists():
        raise RuntimeError('nonempty destination')
    u.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(['/Game/Generated'])
    field = u.EditorAssetLibrary.load_asset('/Game/Generated/Spring/PondNoise')
    if not isinstance(field, u.Texture2D):
        raise RuntimeError('missing spring noise')
    create = runpy.run_path(str(Path(__file__).with_name('editor_ink.py')))['create']
    create('Lightning', (folder / 'lightning.ush').read_text(encoding='utf-8'), None, '/Game/PondStorm')
    create('Warnings', (folder / 'warning.ush').read_text(encoding='utf-8'), field, '/Game/PondStorm')


if __name__ == '__main__':
    main()
