"""Run only in mirror.py's temporary editor project."""
import os
from pathlib import Path
import runpy

import unreal as u


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(u.Paths.convert_relative_path_to_full(u.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    if (folder / 'Content/PondMirror').exists():
        raise RuntimeError('existing mirror')
    surface = runpy.run_path(str(Path(__file__).with_name('editor_spring.py')))['surface']
    u.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(['/Game/Generated'])
    field = u.load_asset('/Game/Generated/Spring/PondNoise.PondNoise')
    if not field:
        raise RuntimeError('noise')
    texture = dict(texture=field, sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)
    surface('PondReflection', (folder / 'mirror.ush').read_text(encoding='utf-8'), {
        'World': (u.MaterialExpressionWorldPosition, {}),
        'V': (u.MaterialExpressionCameraVectorWS, {}),
        'DataUV': (u.MaterialExpressionTextureCoordinate, {}),
        'Clock': (u.MaterialExpressionTime, {}),
        'Field': (u.MaterialExpressionTextureObject, texture),
        'ScreenUV': (u.MaterialExpressionScreenPosition, {}),
        'Lake': (u.MaterialExpressionTextureObjectParameter, dict(**texture, parameter_name='Lake')),
    }, root='/Game/PondMirror')


if __name__ == '__main__':
    main()
