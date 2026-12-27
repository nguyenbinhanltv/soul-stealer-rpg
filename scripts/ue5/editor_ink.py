"""Create translucent brush materials with premultiplied alpha in an isolated project."""
import os
from pathlib import Path

import unreal as u

M = u.MaterialEditingLibrary
LIB = u.EditorAssetLibrary


def create(name, fragment, tex, root='/Game/PondInk', *, extra=(), masked=False):
    mat = u.AssetToolsHelpers.get_asset_tools().create_asset(name, root, u.Material, u.MaterialFactoryNew())
    mat.set_editor_property('shading_model', u.MaterialShadingModel.MSM_UNLIT)
    mat.set_editor_property('blend_mode', u.BlendMode.BLEND_MASKED if masked else u.BlendMode.BLEND_ALPHA_COMPOSITE)
    mat.set_editor_property('two_sided', True)
    node = M.create_material_expression(mat, u.MaterialExpressionCustom, -520, -150)
    node.set_editor_property('code', fragment)
    node.set_editor_property('output_type', u.CustomMaterialOutputType.CMOT_FLOAT4)
    sources = [(f'U{i}', u.MaterialExpressionTextureCoordinate, dict(coordinate_index=i)) for i in range(4)]
    sources.append(('Tint', u.MaterialExpressionVertexColor, {}))
    if tex:
        sources.append(('Field', u.MaterialExpressionTextureObject,
                        dict(texture=tex, sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)))
    sources.extend(extra)
    args = []
    for label, _, _ in sources:
        item = u.CustomInput()
        item.set_editor_property('input_name', label)
        args.append(item)
    node.set_editor_property('inputs', args)
    for i, (label, kind, props) in enumerate(sources):
        item = M.create_material_expression(mat, kind, -900, -500 + 185 * i)
        for key, value in props.items():
            item.set_editor_property(key, value)
        if not M.connect_material_expressions(item, '', node, label):
            raise RuntimeError(label)
    cover = u.MaterialProperty.MP_OPACITY_MASK if masked else u.MaterialProperty.MP_OPACITY
    for alpha, out in [(False, u.MaterialProperty.MP_EMISSIVE_COLOR), (True, cover)]:
        item = M.create_material_expression(mat, u.MaterialExpressionComponentMask, -250, 250 if alpha else -150)
        for key in 'rgba':
            item.set_editor_property(key, (key == 'a') == alpha)
        if not M.connect_material_expressions(node, '', item, '') or not M.connect_material_property(item, '', out):
            raise RuntimeError('brush output')
    M.recompile_material(mat)
    if not LIB.save_loaded_asset(mat, False):
        raise RuntimeError(name)


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(u.Paths.convert_relative_path_to_full(u.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    if (folder / 'Content/PondInk').exists():
        raise RuntimeError('nonempty destination')
    u.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(['/Game/Generated'])
    tex = LIB.load_asset('/Game/Generated/Spring/PondNoise')
    if not isinstance(tex, u.Texture2D):
        raise RuntimeError('missing spring noise')
    create('PondArc', (folder / 'arcs.ush').read_text(encoding='utf-8'), tex)
    create('PondSector', (folder / 'telegraphs.ush').read_text(encoding='utf-8'), tex)
    create('Glints', (folder / 'glints.ush').read_text(encoding='utf-8'), tex)
    create('PondSpark', Path(__file__).with_name('pond-spark.ush').read_text(encoding='utf-8'), None)


if __name__ == '__main__':
    main()
