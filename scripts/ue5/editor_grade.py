"""Create the desktop post-process material in the isolated grading project."""
import json
import os
from pathlib import Path
import runpy

import unreal as u

M = u.MaterialEditingLibrary


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(u.Paths.convert_relative_path_to_full(u.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    if (folder / 'Content/PondGrade').exists():
        raise RuntimeError('existing colour pass')
    linear = runpy.run_path(str(Path(__file__).with_name('editor_sky.py')))['linear']
    mat = u.AssetToolsHelpers.get_asset_tools().create_asset(
        'PondFilm', '/Game/PondGrade', u.Material, u.MaterialFactoryNew())
    mat.set_editor_property('material_domain', u.MaterialDomain.MD_POST_PROCESS)
    mat.set_editor_property('blendable_location', u.BlendableLocation.BL_REPLACING_TONEMAPPER)
    args = dict(
        Source=(u.MaterialExpressionSceneTexture, dict(scene_texture_id=u.SceneTextureId.PPI_POST_PROCESS_INPUT0)),
        Bloom=(u.MaterialExpressionSceneTexture, dict(scene_texture_id=u.SceneTextureId.PPI_POST_PROCESS_INPUT2)),
        Viewport=(u.MaterialExpressionScreenPosition, {}),
        Clock=(u.MaterialExpressionTime, {}),
    )
    palette = json.loads((folder / 'palette.json').read_text(encoding='utf-8'))['spring']
    for key, src in dict(uShadowTint='shadowTint', uHighlightTint='highlightTint').items():
        values = tuple(linear(n) for n in bytes.fromhex(palette[src]))
        args[key] = (u.MaterialExpressionVectorParameter,
                     dict(parameter_name=key, default_value=u.LinearColor(*values, 1)))
    for key, value in dict(uExposure=1.05, uFrame=1, uBloom=.8, uDrain=0, uHurt=0, uFade=0).items():
        args[key] = (u.MaterialExpressionScalarParameter, dict(parameter_name=key, default_value=value))

    node = M.create_material_expression(mat, u.MaterialExpressionCustom, -360, -240)
    node.set_editor_property('code', (folder / 'grade.ush').read_text(encoding='utf-8'))
    node.set_editor_property('output_type', u.CustomMaterialOutputType.CMOT_FLOAT3)
    inputs = []
    for key in args:
        item = u.CustomInput()
        item.set_editor_property('input_name', key)
        inputs.append(item)
    node.set_editor_property('inputs', inputs)
    for index, (key, (kind, fields)) in enumerate(args.items()):
        expr = M.create_material_expression(mat, kind, -860, -820 + index * 185)
        for name, value in fields.items():
            expr.set_editor_property(name, value)
        if not M.connect_material_expressions(expr, '', node, key):
            raise RuntimeError(key)
    if not M.connect_material_property(node, '', u.MaterialProperty.MP_EMISSIVE_COLOR):
        raise RuntimeError('missing film output')
    M.recompile_material(mat)
    if not u.EditorAssetLibrary.save_loaded_asset(mat, False):
        raise RuntimeError('save film')


if __name__ == '__main__':
    main()
