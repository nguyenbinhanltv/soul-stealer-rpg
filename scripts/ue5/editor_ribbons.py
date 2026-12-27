"""Commandlet for the cloth attached to the original blades."""
import os
from pathlib import Path
import runpy

import unreal as u


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(u.Paths.convert_relative_path_to_full(u.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    if (folder / 'Content/PondRibbons').exists():
        raise RuntimeError('existing silk material')
    u.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(['/Game/Generated'])
    field = u.load_asset('/Game/Generated/Spring/PondNoise.PondNoise')
    if not field:
        raise RuntimeError('noise')
    create = runpy.run_path(str(Path(__file__).with_name('editor_ink.py')))['create']
    create('BladeRibbon', (folder / 'ribbons.ush').read_text(encoding='utf-8'), field, '/Game/PondRibbons')


if __name__ == '__main__':
    main()
