"""Run only in sky.py's temporary editor project."""
import json
import os
from pathlib import Path
import runpy

import unreal as u


def linear(value):
    a = value / 255
    return a / 12.92 if a <= .04045 else ((a + .055) / 1.055) ** 2.4


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(u.Paths.convert_relative_path_to_full(u.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    if (folder / 'Content/PondSky').exists():
        raise RuntimeError('existing sky')
    surface = runpy.run_path(str(Path(__file__).with_name('editor_spring.py')))['surface']
    u.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(['/Game/Generated'])
    field = u.load_asset('/Game/Generated/Spring/PondNoise.PondNoise')
    if not field:
        raise RuntimeError('noise')
    args = dict(Ray=(u.MaterialExpressionCameraVectorWS, {}), uTime=(u.MaterialExpressionTime, {}),
                Field=(u.MaterialExpressionTextureObject, dict(texture=field,
                       sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)))
    palette = json.loads((folder / 'palette.json').read_text(encoding='utf-8'))['spring']
    values = dict(uDiscDir=(-.3769, .1636, -.912), uDiscShape=(.99905, 1, 0))
    for key, src in dict(uTop='skyTop', uMid='skyMid', uHorizon='skyHorizon', uDisc='disc', uFog='fog').items():
        values[key] = tuple(linear(n) for n in bytes.fromhex(palette[src]))
    for key, v in values.items():
        args[key] = (u.MaterialExpressionVectorParameter, dict(parameter_name=key, default_value=u.LinearColor(*v, 1)))
    for key, v in dict(uMoon=1, uEclipse=0, uClouds=0, uHeaven=0, uGlare=0).items():
        args[key] = (u.MaterialExpressionScalarParameter, dict(parameter_name=key, default_value=v))
    surface('PondHorizon', (folder / 'sky.ush').read_text(encoding='utf-8'), args, root='/Game/PondSky', sky=True)


if __name__ == '__main__':
    main()
