"""UE editor only. Build two meshes in an empty project, with a masked two-sided stalk."""
import hashlib
import json
import os
from pathlib import Path
import runpy

import unreal as u

ROOT = '/Game/PondGrove'
M = u.MaterialEditingLibrary


def require(value, label):
    if not value:
        raise RuntimeError(label)
    return value


def build(chunks, noise):
    mat = require(u.AssetToolsHelpers.get_asset_tools().create_asset(
        'Bamboo', ROOT, u.Material, u.MaterialFactoryNew()), 'material')
    mat.set_editor_property('two_sided', True)
    mat.set_editor_property('used_with_instanced_static_meshes', True)
    mat.set_editor_property('blend_mode', u.BlendMode.BLEND_MASKED)

    def node(kind, x, y, **properties):
        obj = M.create_material_expression(mat, getattr(u, 'MaterialExpression' + kind), x, y)
        for key, value in properties.items():
            obj.set_editor_property(key, value)
        return obj

    def pin(src, target, key):
        expr, channel = src if isinstance(src, tuple) else (src, '')
        require(M.connect_material_expressions(expr, channel, target, key), 'connection ' + key)

    def output(src, prop):
        require(M.connect_material_property(src, '', getattr(u.MaterialProperty, 'MP_' + prop)), prop)

    def shader(code, x, y, scalar=False, **inputs):
        size = u.CustomMaterialOutputType.CMOT_FLOAT1 if scalar else u.CustomMaterialOutputType.CMOT_FLOAT3
        expr = node('Custom', x, y, code=code, output_type=size)
        args = []
        for key in inputs:
            item = u.CustomInput()
            item.set_editor_property('input_name', key)
            args.append(item)
        expr.set_editor_property('inputs', args)
        for key, src in inputs.items():
            pin(src, expr, key)
        return expr

    def attribute(index, single=False):
        return node('PerInstanceCustomData' if single else 'PerInstanceCustomData3Vector',
                    -2380, -1100 + index * 147, data_index=index)

    def vary(source, offset):
        out = node('VertexInterpolator', -2030, offset)
        pin(source, out, 'VS')
        return out

    tex = node('TextureCoordinate', -2640, -1800)
    model = node('PreSkinnedPosition', -2620, -1550)
    position = node('WorldPosition', -2130, 2100)
    state, heat = attribute(7), attribute(10, True)
    bend = shader(chunks['Bend'], -900, 1030, Model=model, Tex=tex, World=position, State=state,
                  Bend=attribute(4), Heat=heat, Wind=attribute(14))
    offset = node('Transform', -440, 1010,
                  transform_source_type=u.MaterialVectorCoordTransformSource.TRANSFORMSOURCE_INSTANCE,
                  transform_type=u.MaterialVectorCoordTransform.TRANSFORM_WORLD)
    pin(bend, offset, '')
    output(offset, 'WORLD_POSITION_OFFSET')
    properties = vary(state, 90)
    cut = shader(chunks['Cut'], -1670, -1230, Model=vary(model, -1490), Tex=tex,
                 Plane=vary(attribute(0), -1090), DistanceAlong=vary(attribute(3, True), -611),
                 State=properties, Heat=vary(heat, 415))
    side = node('TwoSidedSign', -1300, -1420)
    pigment = shader(chunks['Wood'], -980, -1430, Cut=cut, Pigment=node('VertexColor', -1540, -1850),
                     Tint=vary(attribute(11), 760), Side=side)
    output(pigment, 'BASE_COLOR')
    output(node('Constant', -480, -1220, r=.72), 'ROUGHNESS')
    glow = shader(chunks['Heat'], -1080, -960, Cut=cut)
    fill = shader("""
float3 n = normalize(N * Side);
n = normalize(n + V * max(0., .45 - dot(n,V)) * Cut.y);
float f = 1. - saturate(dot(n, V));
float3 hemi = lerp(float3(.02315,.02519,.03310), float3(.33716,.47932,.70110), .5 + .5*n.z);
float edge = f*f*f * (.35 + .65*saturate(n.z*.6+.4));
return Tint * hemi / 3.14159265 + float3(1.,.58408,.70110) * edge * .34 + Glow;
""", -510, -792, Tint=pigment, Glow=glow, N=node('PixelNormalWS', -1040, -765),
                  V=node('CameraVectorWS', -1020, -552), Side=side, Cut=cut)
    output(fill, 'EMISSIVE_COLOR')
    # Distance from the camera to the chest sets the diameter of the see-through
    # area. Test projected depth before thinning; the reflection is below water.
    # The projected chest is shared by the entire grove. Keeping it in
    # primitive data leaves TEXCOORD4 free for UE 5.9's lightmap density pass.
    projection = node('VectorParameter', -1670, 1170, parameter_name='ChestProjection',
                      use_custom_primitive_data=True, primitive_data_index=0)
    mask = shader("""
if (Cut.x < 0. || World.z < -16.) return 0.;
float3 p = World.xzy * .01;
float2 screen = Parameters.SvPosition.xy;
float grain = frac(52.9829189 * frac(dot(screen, float2(.06711056, .00583715))));
if (State.x > 0. && Texture2DSample(Field, FieldSampler, p.xy*.4 + p.z*.27).r * .6 + grain*.4 < State.x * 1.05) return 0.;
if (Eye.z > 0. && Sight.z > 0.) {
    float3 projected = mul(float4(World + DFHackToFloat(ResolvedView.PreViewTranslation),1), ResolvedView.TranslatedWorldToClip).xyw;
    float2 delta = (projected.xy / projected.z - Sight.xy) * float2(Aspect, 1.);
    float proximity = (1. - smoothstep(.45, 1., length(delta) / .3)) * step(projected.z + 50., Sight.z);
    if (grain < proximity * .82) return 0.;
}
return 1.;
""", -465, -80, True, World=position, Cut=cut, State=properties, Eye=node('CameraPositionWS', -1220, 72),
                  Sight=projection, Aspect=(projection, 'A'),
                  Field=node('TextureObject', -1400, 525, texture=noise))
    output(mask, 'OPACITY_MASK')
    M.recompile_material(mat)
    require(u.EditorAssetLibrary.save_loaded_asset(mat, False), 'save material')
    return mat


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(u.Paths.convert_relative_path_to_full(u.Paths.get_project_file_path())).resolve()
    require(project == folder / 'PondProbe.uproject' and folder.name.startswith('import-'), 'unexpected project')
    dest = folder / 'Content/PondGrove'
    require(not dest.exists(), 'existing grove')
    recipe = json.loads((folder / 'recipe.json').read_text(encoding='utf-8'))
    spec, = recipe['assets']
    require(spec['id'] == 'grove', 'wrong source')
    for entry in recipe['assets']:
        source = folder / 'Input' / (entry['id'] + '.glb')
        require(not source.is_symlink() and hashlib.sha256(source.read_bytes()).hexdigest() == entry['sha256'],
                'copy changed ' + entry['id'])
    pipeline = runpy.run_path(str(Path(__file__).with_name('editor_glb.py')))['configure']()
    manager = u.InterchangeManager.get_interchange_manager_scripted()
    data = u.InterchangeManager.create_source_data(str(folder / 'Input/grove.glb'))
    objects = manager.import_asset(ROOT + '/Bamboo', data, pipeline)
    u.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(['/Game/Generated'])
    noise = u.EditorAssetLibrary.load_asset('/Game/Generated/Spring/PondNoise')
    require(isinstance(noise, u.Texture2D), 'missing noise')
    master = build(json.loads((folder / 'shaders.json').read_text(encoding='utf-8')), noise)
    shoot = runpy.run_path(str(Path(__file__).with_name('editor_garden.py')))['tree_material']('PondShoot', False, ROOT)
    meshes, worst = {}, 0
    for mesh in objects or []:
        if not isinstance(mesh, u.StaticMesh):
            continue
        key = mesh.get_name()
        require(key in spec['bounds'] and key not in meshes, 'unexpected mesh ' + key)
        box = mesh.get_bounding_box()
        actual = [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z]
        error = max(abs(a - b) for a, b in zip(actual, spec['bounds'][key]))
        require(error <= .1 and mesh.get_num_sections(0) == 1, key + ': changed mesh')
        worst = max(worst, error)
        mesh.set_material(0, shoot if key == 'bamboo_shoot' else master)
        require(u.EditorAssetLibrary.save_loaded_asset(mesh, False), 'save ' + key)
        meshes[key] = mesh.get_path_name()
    require(set(meshes) == set(spec['bounds']), 'missing meshes ' + str(set(spec['bounds']) - set(meshes)))
    report = dict(meshes=meshes, error=worst, revision=recipe['revision'])
    (folder / 'grove.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
