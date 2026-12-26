"""Adapt imported vertex-color material instances in the disposable pond project."""
import json
import os
from pathlib import Path
import struct

import unreal

M = unreal.MaterialEditingLibrary
LIB = unreal.EditorAssetLibrary
ROOT = '/Game/Generated/Surface'


def require(ok, what):
    if not ok:
        raise RuntimeError(what)


def master(name, two_sided):
    material = unreal.AssetToolsHelpers.get_asset_tools().create_asset(
        name, ROOT, unreal.Material, unreal.MaterialFactoryNew())
    require(material, name)
    material.set_editor_property('two_sided', two_sided)
    material.set_editor_property('used_with_skeletal_mesh', True)
    material.set_editor_property('used_with_instanced_static_meshes', True)

    def node(kind, x, y):
        return M.create_material_expression(material, kind, x, y)

    def scalar(label, value, x, y):
        q = node(unreal.MaterialExpressionScalarParameter, x, y)
        q.set_editor_property('parameter_name', 'Pond' + label)
        q.set_editor_property('default_value', value)
        return q

    def multiply(a, b, x, y):
        mul = node(unreal.MaterialExpressionMultiply, x, y)
        require(M.connect_material_expressions(a, '', mul, 'A'), 'multiply A')
        require(M.connect_material_expressions(b, '', mul, 'B'), 'multiply B')
        return mul

    rgb = node(unreal.MaterialExpressionVertexColor, -910, -200)
    tint = node(unreal.MaterialExpressionVectorParameter, -910, 30)
    tint.set_editor_property('parameter_name', 'PondTint')
    tint.set_editor_property('default_value', unreal.LinearColor(1, 1, 1, 1))
    base = multiply(rgb, tint, -620, -180)
    glow = multiply(base, scalar('Glow', 0, -625, 40), -325, 270)
    for expr, channel in [(base, 'BASE_COLOR'), (glow, 'EMISSIVE_COLOR'),
                          (scalar('Rough', 0.9, -360, 0), 'ROUGHNESS'),
                          (scalar('Metal', 0, -360, 125), 'METALLIC')]:
        require(M.connect_material_property(expr, '', getattr(unreal.MaterialProperty, 'MP_' + channel)), channel)
    M.recompile_material(material)
    require(LIB.save_loaded_asset(material, False), 'save ' + name)
    return material


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(unreal.Paths.convert_relative_path_to_full(unreal.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    if (folder / 'Content/Generated/Surface').exists():
        raise RuntimeError('existing surfaces')
    unreal.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(['/Game/Generated'])
    parents = [master('PondVertex', False), master('PondLeaves', True)]
    imported = json.loads((folder / 'report.json').read_text(encoding='utf-8'))
    for key in ['husk', 'diorama', 'props', 'bell']:
        data = (folder / 'Input' / (key + '.glb')).read_bytes()
        size, = struct.unpack_from('<I', data, 12)
        doc = json.loads(data[20:20 + size])
        require(all('COLOR_0' in p['attributes'] for m in doc['meshes'] for p in m['primitives']), key)
        paths = {o['path'].split('.')[-1]: o['path'] for o in imported[key]['objects']
                 if o['kind'] == 'MaterialInstanceConstant'}
        for row in doc['materials']:
            name = row['name']
            instance = unreal.load_asset(paths[name])
            parent = parents[int(row.get('doubleSided', False))]
            M.set_material_instance_parent(instance, parent)
            pbr = row['pbrMetallicRoughness']
            emission = row.get('extensions', {}).get('KHR_materials_emissive_strength', {})
            values = {'PondMetal': pbr.get('metallicFactor', 1), 'PondRough': pbr.get('roughnessFactor', 1),
                      'PondGlow': emission.get('emissiveStrength', 0)}
            for param, value in values.items():
                M.set_material_instance_scalar_parameter_value(instance, param, value)
                actual = M.get_material_instance_scalar_parameter_value(instance, param)
                require(abs(actual - value) < 0.00001, f'{param} {actual} expected {value}')
            M.update_material_instance(instance)
            require(LIB.save_loaded_asset(instance, False), name)
            unreal.log('HK_STAGE_MATERIAL ' + key + '/' + name)
    paths = [p.get_path_name() for p in parents]
    (folder / 'surface.json').write_text(json.dumps(paths), encoding='utf-8')


if __name__ == '__main__':
    main()
