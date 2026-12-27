"""Spring water and warm light for the unranked pond. Editor only."""
import json
import os
from pathlib import Path

import unreal as u

M = u.MaterialEditingLibrary
LIB = u.EditorAssetLibrary
ROOT = '/Game/Generated/Spring'


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def import_noise(folder):
    task = u.AssetImportTask()
    for key, value in dict(filename=str(folder / 'Derived/PondNoise.tga'), destination_path=ROOT,
                           automated=True, replace_existing=False, save=True, async_=False).items():
        task.set_editor_property(key, value)
    u.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    textures = [a for a in task.get_objects() if isinstance(a, u.Texture2D)]
    require(len(textures) == 1, 'missing noise')
    tex = textures[0]
    tex.set_editor_property('compression_settings', u.TextureCompressionSettings.TC_VECTOR_DISPLACEMENTMAP)
    tex.set_editor_property('srgb', False)
    tex.set_editor_property('mip_gen_settings', u.TextureMipGenSettings.TMGS_SIMPLE_AVERAGE)
    require(LIB.save_loaded_asset(tex, False), 'noise')
    return tex


def surface(name, code, expressions, additive=False, *, root=ROOT, sky=False):
    material = u.AssetToolsHelpers.get_asset_tools().create_asset(name, root, u.Material, u.MaterialFactoryNew())
    require(material, name)
    material.set_editor_property('shading_model', u.MaterialShadingModel.MSM_UNLIT)
    if sky:
        material.set_editor_property('two_sided', True)
        material.set_editor_property('is_sky', True)
    if additive:
        material.set_editor_property('blend_mode', u.BlendMode.BLEND_ADDITIVE)
        material.set_editor_property('two_sided', True)
    node = M.create_material_expression(material, u.MaterialExpressionCustom, -450, -180)
    node.set_editor_property('code', code)
    node.set_editor_property('output_type', u.CustomMaterialOutputType.CMOT_FLOAT3)
    args = []
    for param in expressions:
        item = u.CustomInput()
        item.set_editor_property('input_name', param)
        args.append(item)
    node.set_editor_property('inputs', args)
    for i, (label, spec) in enumerate(expressions.items()):
        kind, properties = spec
        value = M.create_material_expression(material, kind, -800, -600 + i * 200)
        for field, content in properties.items():
            value.set_editor_property(field, content)
        require(M.connect_material_expressions(value, '', node, label), label)
    require(M.connect_material_property(node, '', u.MaterialProperty.MP_EMISSIVE_COLOR), 'emissive')
    M.recompile_material(material)
    require(LIB.save_loaded_asset(material, False), 'save ' + name)
    return material


def vector(values):
    return 'float3(' + ','.join(format(n, '.10f') for n in values) + ')'


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(u.Paths.convert_relative_path_to_full(u.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    if (folder / 'Content/Generated/Spring').exists():
        raise RuntimeError('existing spring materials')
    u.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(['/Game/Generated'])
    tex = import_noise(folder)
    settings = json.loads((folder / 'spring.json').read_text(encoding='utf-8'))
    report = json.loads((folder / 'report.json').read_text(encoding='utf-8'))
    code = Path(__file__).with_name('pond-water.ush').read_text(encoding='utf-8')
    lamps = []
    bounds = next(row['bounds'] for row in report['props']['objects'] if row['path'].endswith('.lantern_light'))
    height = (bounds[2] + bounds[5]) / 200
    for x, y, z, yaw, scale in settings['lanterns'][:8]:
        lamps.append(vector([x, y + scale * height, z]))
    code = code.replace('HK_LANTERNS', ', '.join(lamps))
    for name, color in settings['colors'].items():
        code = code.replace('HK_' + name.upper(), vector(color))
    require('HK_' not in code, 'unresolved water uniform')
    water = surface('PondWater', code, {
        'World': (u.MaterialExpressionWorldPosition, {}),
        'V': (u.MaterialExpressionCameraVectorWS, {}),
        'DataUV': (u.MaterialExpressionTextureCoordinate, {}),
        'Clock': (u.MaterialExpressionTime, {}),
        'Field': (u.MaterialExpressionTextureObject, {
            'texture': tex, 'sampler_type': u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR}),
    })
    color = vector(settings['colors']['Flame'])
    glow = surface('PondHalo', """
float d = length(DataUV - 0.5) * 2.0;
float a = max(0.0, 1.0 - d);
return """ + color + """ * (a * a * a * 0.42 + a * a * 0.10) * Strength;
""", {
        'DataUV': (u.MaterialExpressionTextureCoordinate, {}),
        'Strength': (u.MaterialExpressionScalarParameter, {'parameter_name': 'Strength', 'default_value': 1.0})
    }, True)
    materials = [tex.get_path_name(), water.get_path_name(), glow.get_path_name()]
    (folder / 'spring-packages.json').write_text(json.dumps(materials), encoding='utf-8')
    u.log('HK_STAGE_SPRING ' + repr(materials))


if __name__ == '__main__':
    main()
