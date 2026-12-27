"""Validate the isolated great sword before adding the two luminous layers."""
import os
from pathlib import Path
import runpy

import unreal as u


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    runpy.run_path(str(Path(__file__).with_name('editor_pieces.py')))['build']('PondMyriad')
    field = u.EditorAssetLibrary.load_asset('/Game/Generated/Spring/PondNoise')
    if not isinstance(field, u.Texture2D):
        raise RuntimeError('missing spring noise')
    create = runpy.run_path(str(Path(__file__).with_name('editor_ink.py')))['create']
    for name in ('Phantom', 'SwordLight'):
        create(name, (folder / (name + '.ush')).read_text(encoding='utf-8'), field, '/Game/PondMyriad')


if __name__ == '__main__':
    main()
