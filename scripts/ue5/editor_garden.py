"""UE-only. Import the two tree variants and their seasonal geometry in a fresh project."""
import hashlib
import json
import os
from pathlib import Path
import runpy

import unreal as u

ROOT = '/Game/PondGarden'
M = u.MaterialEditingLibrary


def require(value, message):
    if not value:
        raise RuntimeError(message)
    return value


def tree_material(name, crown, root=ROOT):
    result = require(u.AssetToolsHelpers.get_asset_tools().create_asset(
        name, root, u.Material, u.MaterialFactoryNew()), name)
    result.set_editor_property('two_sided', crown)
    result.set_editor_property('used_with_instanced_static_meshes', True)

    def node(kind, x, y, **properties):
        obj = M.create_material_expression(result, getattr(u, 'MaterialExpression' + kind), x, y)
        for key, value in properties.items():
            obj.set_editor_property(key, value)
        return obj

    def pin(src, target, key):
        require(M.connect_material_expressions(src, '', target, key), key)

    def output(src, prop):
        require(M.connect_material_property(src, '', getattr(u.MaterialProperty, 'MP_' + prop)), prop)

    def shader(code, level, **inputs):
        expr = node('Custom', -450, level, code=code, output_type=u.CustomMaterialOutputType.CMOT_FLOAT3)
        args = []
        for key in inputs:
            item = u.CustomInput()
            item.set_editor_property('input_name', key)
            args.append(item)
        expr.set_editor_property('inputs', args)
        for key, src in inputs.items():
            pin(src, expr, key)
        return expr

    tint = node('PerInstanceCustomData3Vector', -1480, -910, data_index=0,
                const_default_value=u.LinearColor(1, 1, 1, 1))
    color = node('VertexInterpolator', -1160, -910)
    pin(tint, color, 'VS')
    pigment = node('Multiply', -830, -900)
    pin(color, pigment, 'A')
    pin(node('VertexColor', -1150, -1170), pigment, 'B')
    output(pigment, 'BASE_COLOR')
    output(node('Constant', -410, -1200, r=.72 if crown else .82), 'ROUGHNESS')
    # Match the hemisphere, back colour and cubic rim used on the rest of the diorama.
    fill = shader("""
float3 n = normalize(N * (Soft > 0 ? Side : 1));
float f = 1 - saturate(dot(n, V));
float3 hemi = lerp(float3(.02315,.02519,.03310), float3(.33716,.47932,.70110), .5 + .5*n.z);
float edge = f*f*f * (.35 + .65*saturate(n.z*.6+.4));
return Tint * hemi / 3.14159265 + float3(1.0,.58408,.70110) * edge * (Soft > 0 ? .30 : .35);
""", -540, Tint=pigment, N=node('PixelNormalWS', -830, -690), V=node('CameraVectorWS', -830, -510),
                  Side=node('TwoSidedSign', -830, -330), Soft=node('Constant', -830, -140, r=int(crown)))
    output(fill, 'EMISSIVE_COLOR')
    if crown:
        motion = shader("""
float gust = .5 + .5 * sin(Clock * .37) * sin(Clock * .83 + 1.7);
float phase = Tex.y * 6.2832 + Phase;
float sway = sin(Clock*1.5 + phase)*.6 + sin(Clock*3.7 + phase*2.3)*.25 + .35;
float gain = Tex.x * Weight * 100 * (.55 + .9 * gust);
return float3(Direction.z * sway, -Direction.x * sway, -Direction.y * abs(sway)*.15*length(float2(.86,.51))) * gain;
""", 220, Clock=node('Time', -830, 100), Tex=node('TextureCoordinate', -830, 300),
                        Phase=node('PerInstanceCustomData', -830, 480, data_index=3),
                        Direction=node('PerInstanceCustomData3Vector', -830, 660, data_index=4),
                        Weight=node('ScalarParameter', -830, 850, parameter_name='Weight', default_value=.16*.5))
        output(motion, 'WORLD_POSITION_OFFSET')
    M.recompile_material(result)
    require(u.EditorAssetLibrary.save_loaded_asset(result, False), 'save ' + name)
    return result


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(u.Paths.convert_relative_path_to_full(u.Paths.get_project_file_path())).resolve()
    require(project == folder / 'PondProbe.uproject' and folder.name.startswith('import-'), 'unexpected project')
    dest = folder / 'Content/PondGarden'
    require(not dest.exists(), 'existing garden')
    recipe = json.loads((folder / 'recipe.json').read_text(encoding='utf-8'))
    spec, arena = recipe['assets']
    require(spec['id'] == 'trees' and arena['id'] == 'diorama', 'wrong source')
    for entry in recipe['assets']:
        source = folder / 'Input' / (entry['id'] + '.glb')
        require(not source.is_symlink() and hashlib.sha256(source.read_bytes()).hexdigest() == entry['sha256'],
                'copy changed ' + entry['id'])
    pipeline = runpy.run_path(str(Path(__file__).with_name('editor_glb.py')))['configure']()
    manager = u.InterchangeManager.get_interchange_manager_scripted()
    data = u.InterchangeManager.create_source_data(str(folder / 'Input/trees.glb'))
    objects = manager.import_asset(ROOT + '/Trees', data, pipeline)
    bark = tree_material('PondBark', False)
    leaf = tree_material('PondCrown', True)
    meshes, worst = {}, 0
    for mesh in objects or []:
        if not isinstance(mesh, u.StaticMesh):
            continue
        key = mesh.get_name()
        require(key in spec['bounds'] and key not in meshes, 'unexpected tree ' + key)
        box = mesh.get_bounding_box()
        actual = [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z]
        error = max(abs(a - b) for a, b in zip(actual, spec['bounds'][key]))
        require(error <= .1 and mesh.get_num_sections(0) == 1, key + ': changed mesh')
        worst = max(worst, error)
        mesh.set_material(0, bark if key.startswith('trunk_') else leaf)
        require(u.EditorAssetLibrary.save_loaded_asset(mesh, False), 'save ' + key)
        meshes[key] = mesh.get_path_name()
    require(set(meshes) == set(spec['bounds']), 'missing meshes ' + str(set(spec['bounds']) - set(meshes)))
    anchors = json.loads((folder / 'anchors.json').read_text(encoding='utf-8'))
    (dest / 'Data').mkdir()
    report = dict(meshes=meshes, anchors=anchors, error=worst, revision=recipe['revision'])
    (dest / 'Data/Garden.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
