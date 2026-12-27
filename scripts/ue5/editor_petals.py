"""Commandlet used by petals.py. Offset instances on the GPU without touching the character rig."""
import json
import os
from pathlib import Path

import unreal as u

M = u.MaterialEditingLibrary


def link(output, expr, pin):
    if not M.connect_material_expressions(output, '', expr, pin):
        raise RuntimeError('missing petal input ' + pin)


def layer(name, program, recipe):
    material = u.AssetToolsHelpers.get_asset_tools().create_asset(
        name, '/Game/PondPetals', u.Material, u.MaterialFactoryNew())
    for key, value in dict(two_sided=True, shading_model=u.MaterialShadingModel.MSM_UNLIT,
                           used_with_instanced_static_meshes=True, max_world_position_offset_displacement=4400.).items():
        material.set_editor_property(key, value)

    def node(kind, x, y, **fields):
        obj = M.create_material_expression(material, getattr(u, 'MaterialExpression' + kind), x, y)
        for key, value in fields.items():
            obj.set_editor_property(key, value)
        return obj

    def shader(code, inputs, x, y):
        ports = []
        for key in inputs:
            item = u.CustomInput()
            item.set_editor_property('input_name', key)
            ports.append(item)
        obj = node('Custom', x, y, code=code, inputs=ports, output_type=u.CustomMaterialOutputType.CMOT_FLOAT3)
        for key, expr in inputs.items():
            link(expr, obj, key)
        return obj

    def vector(key, values, y):
        return node('VectorParameter', -1940, y, parameter_name=key, default_value=u.LinearColor(*values, 1))

    def scalar(key, value, y):
        return node('ScalarParameter', -1940, y, parameter_name=key, default_value=value)

    pos = node('WorldPosition', -1940, -1320)
    now = node('Time', -1940, -960)
    inputs = dict(Base=pos, Direction=node('VertexNormalWS', -1940, -1140), Eye=node('CameraPositionWS', -1940, -785),
                  Seed=node('PerInstanceCustomData3Vector', -1940, -610, data_index=0),
                  Phase=node('PerInstanceCustomData', -1940, -440, data_index=3),
                  Spin=node('PerInstanceCustomData3Vector', -1940, -235, data_index=4),
                  Weight=node('PerInstanceCustomData', -1940, -30, data_index=7),
                  uTime=now, uCenter=vector('Centre', (0, 0, 1), 185),
                  Motion=vector('Motion', (.62, 1.1, 1.5), 380),
                  Size=scalar('Size', 1.25, 580), uAmount=scalar('Amount', 1, 785))
    offset = shader(program[0], inputs, -1020, -960)
    axis = shader(program[1], inputs, -1020, -150)
    stem = node('VertexInterpolator', -670, -180)
    link(axis, stem, 'VS')
    light = shader(recipe['light'], dict(At=pos, Clock=now, Stem=stem, Facing=node('TwoSidedSign', -650, 100),
                   Tint=node('VertexColor', -650, 285), Gain=scalar('Gain', .92 if name == 'Floating' else 1, 1020),
                   Key=vector('Key', recipe['colors']['Key'], 1220), Hemi=vector('Hemi', recipe['colors']['Hemi'], 1420)),
                   -360, -500)
    for src, channel in ((offset, 'WORLD_POSITION_OFFSET'), (light, 'EMISSIVE_COLOR')):
        if not M.connect_material_property(src, '', getattr(u.MaterialProperty, 'MP_' + channel)):
            raise RuntimeError(channel)
    M.recompile_material(material)
    if not u.EditorAssetLibrary.save_loaded_asset(material, False):
        raise RuntimeError('save ' + name)


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(u.Paths.convert_relative_path_to_full(u.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    if (folder / 'Content/PondPetals').exists():
        raise RuntimeError('existing petals')
    recipe = json.loads((folder / 'petals.json').read_text(encoding='utf-8'))
    for key, program in recipe['layers'].items():
        layer(key, program, recipe)


if __name__ == '__main__':
    main()
