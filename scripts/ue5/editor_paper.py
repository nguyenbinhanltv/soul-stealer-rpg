"""Create the ink and woodblock pass after desktop colour grading."""
import os
from pathlib import Path

import unreal as u

M = u.MaterialEditingLibrary


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(u.Paths.convert_relative_path_to_full(u.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    if (folder / 'Content/PondPaper').exists():
        raise RuntimeError('existing picture material')
    u.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(['/Game/Generated'])
    noise = u.EditorAssetLibrary.load_asset('/Game/Generated/Spring/PondNoise')
    if not isinstance(noise, u.Texture2D):
        raise RuntimeError('missing pond noise')
    mat = u.AssetToolsHelpers.get_asset_tools().create_asset(
        'PondPainting', '/Game/PondPaper', u.Material, u.MaterialFactoryNew())
    mat.set_editor_property('material_domain', u.MaterialDomain.MD_POST_PROCESS)
    mat.set_editor_property('blendable_location', u.BlendableLocation.BL_SCENE_COLOR_AFTER_TONEMAPPING)
    args = dict(
        Source=(u.MaterialExpressionSceneTexture, dict(scene_texture_id=u.SceneTextureId.PPI_POST_PROCESS_INPUT0)),
        Depth=(u.MaterialExpressionSceneTexture, dict(scene_texture_id=u.SceneTextureId.PPI_SCENE_DEPTH)),
        Viewport=(u.MaterialExpressionScreenPosition, {}),
        Field=(u.MaterialExpressionTextureObject, dict(texture=noise,
               sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)),
        World=(u.MaterialExpressionWorldPosition, {}),
        Camera=(u.MaterialExpressionCameraPositionWS, {}),
    )
    for key, value in dict(uReach=18.5, uPrint=0).items():
        args[key] = (u.MaterialExpressionScalarParameter, dict(parameter_name=key, default_value=value))

    node = M.create_material_expression(mat, u.MaterialExpressionCustom, -360, -240)
    node.set_editor_property('code', (folder / 'paper.ush').read_text(encoding='utf-8'))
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
        raise RuntimeError('missing picture output')
    M.recompile_material(mat)
    if not u.EditorAssetLibrary.save_loaded_asset(mat, False):
        raise RuntimeError('save painting')


if __name__ == '__main__':
    main()
