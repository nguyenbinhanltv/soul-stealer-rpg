"""Build spring surfaces in a fresh disposable project, leaving the web GLBs untouched."""
import json
import os
from pathlib import Path

import unreal as u

M = u.MaterialEditingLibrary
LIB = u.EditorAssetLibrary
ROOT = '/Game/Generated/Surface'


def require(ok, what):
    if not ok:
        raise RuntimeError(what)


def master(name, code, noise, span, atlas=None, *, root=ROOT):
    material = u.AssetToolsHelpers.get_asset_tools().create_asset(name, root, u.Material, u.MaterialFactoryNew())
    require(material, name)
    material.set_editor_property('two_sided', name in ('PondLeaves', 'PondSilk'))
    material.set_editor_property('used_with_skeletal_mesh', name in ('PondShade', 'PondSilk'))
    material.set_editor_property('used_with_instanced_static_meshes', True)

    def node(kind, x, y, **fields):
        obj = M.create_material_expression(material, getattr(u, 'MaterialExpression' + kind), x, y)
        for key, value in fields.items():
            obj.set_editor_property(key, value)
        return obj

    def param(label, value, y):
        vector = isinstance(value, tuple)
        return node('VectorParameter' if vector else 'ScalarParameter', -1500, y,
                    parameter_name='Pond' + label, default_value=u.LinearColor(*value, 1) if vector else value)

    def custom(body, entries, y, scalar=False, rgba=False):
        args = []
        for label in entries:
            item = u.CustomInput()
            item.set_editor_property('input_name', label)
            args.append(item)
        types = u.CustomMaterialOutputType
        expr = node('Custom', -750, y, code=body, inputs=args,
                    output_type=types.CMOT_FLOAT4 if rgba else types.CMOT_FLOAT1 if scalar else types.CMOT_FLOAT3)
        for label, output in entries.items():
            src, pin = output if isinstance(output, tuple) else (output, '')
            require(M.connect_material_expressions(src, pin, expr, label), label)
        return expr

    def product(a, b, x, y):
        mul = node('Multiply', x, y)
        require(M.connect_material_expressions(a, '', mul, 'A'), 'multiply A')
        require(M.connect_material_expressions(b, '', mul, 'B'), 'multiply B')
        return mul

    def connect(expr, channel):
        require(M.connect_material_property(expr, '', getattr(u.MaterialProperty, 'MP_' + channel)), channel)

    pigment = param('Tint', (1, 1, 1), -1600)
    if name != 'PondSilk':
        pigment = product(pigment, node('VertexColor', -1500, -1400), -1200, -1400)
    if atlas:
        texel = node('TextureSample', -1500, -2100, texture=atlas, sampler_type=u.MaterialSamplerType.SAMPLERTYPE_COLOR)
        pigment = product(pigment, texel, -1000, -1600)

    position = node('WorldPosition', -1500, -1100)
    if name in ('PondShade', 'PondGreat'):
        material.set_editor_property('blend_mode', u.BlendMode.BLEND_MASKED)
        material.set_editor_property('opacity_mask_clip_value', .5)
        # The web mixes the sampled noise with pre-skin height, so death
        # still travels from the feet up when the body has fallen over.
        level = custom(f'return (Rest.z - {span[0]:.10f}) / {span[1]:.10f};',
                       dict(Rest=node('PreSkinnedPosition', -2000, -3200)), -3200, True)
        interpolated = node('VertexInterpolator', -550, -3200)
        require(M.connect_material_expressions(level, '', interpolated, 'VS'), 'bind height')
        burn = custom("""
if (Gone <= 0) return 1.0;
float3 p = float3(-World.y, World.z, World.x) * 0.01;
float grain = Texture2DSample(Field, FieldSampler, p.xy * 0.45 + p.z * 0.31).r;
return lerp(grain, saturate(Height), 0.7) + 0.12 - Gone * 1.2;
""", dict(World=position, Height=interpolated, Gone=param('Gone', 0, -2600),
          Field=node('TextureObject', -1500, -2400, texture=noise,
                     sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)), -2400, True)
        connect(custom('return step(0.0, Burn);', {'Burn': burn}, -2100, True), 'OPACITY_MASK')
    else:
        burn = node('Constant', -1500, -2500, r=1)
    inputs = dict(World=position, NormWS=node('PixelNormalWS', -1500, -900),
                  ToEye=node('CameraVectorWS', -1500, -700), Clock=node('Time', -1500, -500),
                  Pigment=pigment, Burn=burn)
    for i, (key, default) in enumerate(dict(Glow=0, Rim=.3, Lamp=1, Metal=0, Fire=0,
                                            Flash=0, Flame=(0, 0, 0), Aura=(0, 0, 0)).items()):
        inputs[key] = param(key, default, -300 + i * 175)
    rough = param('Rough', .9, 1200)
    if name in ('PondVertex', 'PondLeaves'):
        # Use the source normal here. PixelNormalWS already includes this material's normal map.
        if name == 'PondVertex':
            material.set_editor_property('tangent_space_normal', False)
            base = node('VertexInterpolator', -1200, -3300)
            require(M.connect_material_expressions(node('VertexNormalWS', -1700, -3300), '', base, 'VS'),
                    'surface normal')
            field = node('TextureObject', -1500, -3100, texture=noise,
                         sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)
            grain = Path(__file__).with_name('pond-grain.ush').read_text(encoding='utf-8')
            values = custom(grain, dict(Base=base, World=position, Field=field,
                                        Detail=param('Detail', 0, -3600)), -3300, rgba=True)
            connect(custom('return D.xyz;', dict(D=values), -3600), 'NORMAL')
            tone = custom('return D.w;', dict(D=values), -3850, True)
        else:
            tone = node('Constant', -1500, -3500, r=0)
        wet = custom('return Wet * (1 - smoothstep(0.02, 0.42, World.z * 0.01 + 0.06));',
                     dict(World=position, Wet=param('Wet', 0, -4000)), -4100, True)
        inputs['Pigment'] = pigment = custom('return Albedo * (1 + Grain * 1.1) * (1 - 0.45 * Wet);',
                                             dict(Albedo=pigment, Grain=tone, Wet=wet), -4400)
        rough = custom('return lerp(clamp(Rough + Grain * 0.45, 0.05, 1.0), 0.22, Wet * 0.75);',
                       dict(Rough=rough, Grain=tone, Wet=wet), -4700, True)
    if name == 'PondSteel':
        # actors/bladeView.ts uses a single-pixel screen door per blade.
        # WebGL fragment coordinates start at the bottom left of the view.
        material.set_editor_property('blend_mode', u.BlendMode.BLEND_MASKED)
        material.set_editor_property('opacity_mask_clip_value', .5)
        mask = custom("""
if (Thin <= 0) return 1.0;
float2 p = Parameters.SvPosition.xy - View.ViewRectMin.xy;
p.y = View.ViewSizeAndInvSize.y - p.y;
float noise = frac(52.9829189 * frac(dot(p, float2(0.06711056, 0.00583715))));
return step(Thin, noise);
""", dict(Thin=param('Thin', 0, -4500)), -4550, True)
        connect(mask, 'OPACITY_MASK')
    if name in ('PondSteel', 'PondGreat'):
        require(atlas, 'missing steel atlas')
        steel = Path(__file__).with_name('pond-steel.ush').read_text(encoding='utf-8')
        require(code.count('return lit +') == 1, 'steel insertion')
        if name == 'PondGreat':
            # The time-varying glint is disabled in GreatSword.show.
            steel = steel.replace('-0.25 + 1.5 * fmod(BladeTime, 5.5) / 0.9', '-1.0')
            require('float gleam = -1.0;' in steel, 'fixed gleam')
            steel += '\nlit += Heat * (0.4 + 0.6 * f * f);'
            inputs['Heat'] = param('Heat', (0, 0, 0), -4200)
            code = code.replace('3.2 * (1.0 - smoothstep', '4.0 * (1.0 - smoothstep')
        code = code.replace('return lit +', steel + '\nreturn lit +')
        rest = node('VertexInterpolator', -1000, -3400)
        require(M.connect_material_expressions(node('PreSkinnedPosition', -1500, -3400), '', rest, 'VS'),
                'blade local position')
        inputs.update(Rest=rest, BladeUp=node('ObjectOrientation', -1500, -3200),
                      Rough=rough, Inlay=(texel, 'A'), BaseZ=param('BaseZ', 0, -3600),
                      SpanZ=param('SpanZ', 1, -3800), BladeTime=param('BladeTime', 0, -4000))
    lit = custom(code, inputs, -900)
    connect(lit, 'EMISSIVE_COLOR')
    gain = custom('float h = pow(1 - saturate(dot(NormWS, ToEye)), 2.5);\n'
                  'return (1 - 0.85 * Flash) * (1 - 0.9 * saturate(1.6 * max(Aura.r, max(Aura.g, Aura.b)) * h));',
                  {k: inputs[k] for k in ('NormWS', 'ToEye', 'Flash', 'Aura')}, -1475, True)
    connect(product(pigment, gain, -300, -1350), 'BASE_COLOR')
    connect(rough, 'ROUGHNESS')
    connect(inputs['Metal'], 'METALLIC')
    M.recompile_material(material)
    require(LIB.save_loaded_asset(material, False), 'save ' + name)
    return material


def vector(values):
    return 'float3(' + ','.join(format(n, '.10f') for n in values) + ')'


def bind_instance(path, master_material, spec):
    instance = u.load_asset(path)
    M.set_material_instance_parent(instance, master_material)
    tint = u.LinearColor(*spec['tint'], 1)
    M.set_material_instance_vector_parameter_value(instance, 'PondTint', tint)
    for label, value in spec['params'].items():
        param = 'Pond' + label
        M.set_material_instance_scalar_parameter_value(instance, param, value)
        actual = M.get_material_instance_scalar_parameter_value(instance, param)
        require(abs(actual - value) < .00001, f'{param} {actual} expected {value}')
    M.update_material_instance(instance)
    require(LIB.save_loaded_asset(instance, False), path)


def lighting(settings, height):
    code = Path(__file__).with_name('pond-light.ush').read_text(encoding='utf-8')
    lamps = [vector([x, y + scale * height, z]) for x, y, z, _, scale in settings['lanterns'][:8]]
    code = code.replace('HK_LANTERNS', ', '.join(lamps))
    for key, color in settings['colors'].items():
        code = code.replace('HK_' + key.upper(), vector(color))
    require('HK_' not in code, 'unresolved light')
    return code


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(u.Paths.convert_relative_path_to_full(u.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    if (folder / 'Content/Generated/Surface').exists():
        raise RuntimeError('existing surfaces')
    u.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(['/Game/Generated'])
    report = json.loads((folder / 'report.json').read_text(encoding='utf-8'))
    settings = json.loads((folder / 'spring.json').read_text(encoding='utf-8'))
    span = json.loads((folder / 'husk-span.json').read_text(encoding='utf-8'))
    groups = json.loads((folder / 'lighting.json').read_text(encoding='utf-8'))
    noise = u.load_asset('/Game/Generated/Spring/PondNoise.PondNoise')
    require(noise, 'noise')
    bounds = next(row['bounds'] for row in report['props']['objects'] if row['path'].endswith('.lantern_light'))
    height = (bounds[2] + bounds[5]) / 200
    code = lighting(settings, height)
    parents = {}
    for key, group in groups.items():
        paths = {o['path'].split('.')[-1]: o['path'] for o in report[key]['objects']
                 if o['kind'] == 'MaterialInstanceConstant'}
        require(set(paths) == set(group), key + ' material set')
        atlas = None
        if key in ('ronin', 'blades'):
            path, = [o['path'] for o in report[key]['objects'] if o['kind'] == 'Texture2D']
            atlas = u.load_asset(path)
            require(atlas and atlas.get_editor_property('srgb'), key + ' sRGB atlas')
        for name, spec in group.items():
            parent = spec['parent']
            if parent not in parents:
                parents[parent] = master(parent, code, noise, span, atlas)
            bind_instance(paths[name], parents[parent], spec)
            u.log('HK_STAGE_MATERIAL ' + key + '/' + name)
    paths = [p.get_path_name() for p in parents.values()]
    (folder / 'surface.json').write_text(json.dumps(paths), encoding='utf-8')


if __name__ == '__main__':
    main()
