"""Run only through stage.py in its disposable, editor-only project."""
import hashlib
import json
import math
import os
from pathlib import Path
import runpy

import unreal

source_name = runpy.run_path(str(Path(__file__).with_name('preview.py')))['source_name']


def save_report(folder, report):
    (folder / 'report.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')


def configure():
    unreal.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(['/Interchange/Pipelines'])
    library = unreal.EditorAssetLibrary
    pipeline = library.duplicate_asset('/Interchange/Pipelines/DefaultGLTFAssetsPipeline',
                                       '/Game/Settings/HonKiemGLTF')
    pipeline.set_editor_property('use_source_name_for_asset', False)
    common = pipeline.get_editor_property('common_meshes_properties')
    common.set_editor_property('convert_statics_with_animated_transform_to_skeletals', False)
    common.set_editor_property('bake_meshes', False)
    common.set_editor_property('bake_pivot_meshes', False)
    common.set_editor_property('recompute_normals', False)
    common.set_editor_property('use_full_precision_u_vs', True)
    mesh = pipeline.get_editor_property('mesh_pipeline')
    mesh.set_editor_property('build_nanite', False)
    animation = pipeline.get_editor_property('animation_pipeline')
    animation.set_editor_property('use30_hz_to_bake_bone_animation', False)
    animation.set_editor_property('custom_bone_animation_sample_rate', 60)
    if not library.save_loaded_asset(pipeline):
        raise RuntimeError('could not save the temporary pipeline')
    gltf = unreal.load_asset('/Interchange/Pipelines/DefaultGLTFPipeline')

    params = unreal.ImportAssetParameters()
    params.set_editor_property('is_automated', True)
    params.set_editor_property('replace_existing', False)
    params.set_editor_property('override_pipelines', [unreal.SoftObjectPath(p.get_path_name())
                                                      for p in [pipeline, gltf]])
    return params


def populate(sequence, entry):
    controller = sequence.get_editor_property('controller')
    controller.open_bracket('Source GLB at 60 Hz', False)
    try:
        controller.remove_all_bone_tracks(False)
        controller.set_frame_rate(unreal.FrameRate(numerator=60, denominator=1), False)
        controller.set_number_of_frames(unreal.FrameNumber(value=entry['frame']), False)
        for name, keys in entry['keys'].items():
            if not controller.add_bone_curve(name, False):
                raise RuntimeError('add bone ' + name)
            positions = [unreal.Vector(*r[0:3]) for r in keys]
            rotations = [unreal.Quat(*r[3:7]) for r in keys]
            scales = [unreal.Vector(*r[7:10]) for r in keys]
            if not controller.set_bone_track_keys(name, positions, rotations, scales, False):
                raise RuntimeError('set keys ' + name)
    finally:
        controller.close_bracket(False)


def apply_keys(folder, asset, assets, result):
    imported = {v.get_name(): v for v in assets.values() if v.get_class().get_name() == 'AnimSequence'}
    if sorted(imported) != sorted(asset['clips']):
        raise RuntimeError('unexpected imported clips')
    seen = set()
    result['originalDurations'] = {}
    with (folder / 'Derived' / (asset['id'] + '.tracks')).open(encoding='utf-8') as stream:
        for line in stream:
            entry = json.loads(line)
            clip = entry['clip']
            if (entry['sha256'] != asset['sha256'] or clip in seen or clip not in imported
                    or entry['frame'] != round(asset['clips'][clip] * 60)):
                raise RuntimeError('source mismatch ' + clip)
            keys = entry['keys']
            if 'root' not in keys or set(keys) - set(asset['joints']):
                raise RuntimeError('joint mismatch ' + clip)
            for name, rows in keys.items():
                if len(rows) != entry['frame'] + 1 or any(
                        len(r) != 10 or not all(math.isfinite(n) for n in r) for r in rows):
                    raise RuntimeError('invalid key ' + clip + '/' + name)
            sequence = imported[clip]
            result['originalDurations'][clip] = sequence.get_play_length()
            populate(sequence, entry)
            seen.add(clip)
    if seen != set(imported):
        raise RuntimeError('missing tracks')


def load_asset(folder, asset, result, params, source_keys):
    key = asset['id']
    src = folder / 'Input' / (key + '.glb')
    if src.is_symlink() or hashlib.sha256(src.read_bytes()).hexdigest() != asset['sha256']:
        raise RuntimeError(key + ': source changed after staging')
    destination = ('/Game/PondWisp/' if key == 'wisp' else '/Game/Generated/') + key
    if key in ('ronin', 'blades'):
        path = 'texture.json' if key == 'ronin' else 'blades-texture.json'
        metadata = json.loads((folder / path).read_text(encoding='utf-8'))
        src = folder / 'Derived' / (key + '.glb')
        if src.is_symlink() or hashlib.sha256(src.read_bytes()).hexdigest() != metadata['derived']:
            raise RuntimeError(key + ': invalid derived copy')
    manager = unreal.InterchangeManager.get_interchange_manager_scripted()
    source = unreal.InterchangeManager.create_source_data(str(src))
    objects = manager.import_asset(destination, source, params)
    assets = {obj.get_path_name(): obj for obj in objects or [] if obj}
    registry = unreal.AssetRegistryHelpers.get_asset_registry()
    for entry in registry.get_assets_by_path(destination, recursive=True):
        obj = entry.get_asset()
        if obj:
            assets[obj.get_path_name()] = obj
    if source_keys and asset['joints']:
        apply_keys(folder, asset, assets, result)
    if assets and not unreal.EditorAssetLibrary.save_directory(destination, recursive=True):
        result['errors'].append('could not save ' + destination)
    for path in sorted(assets):
        obj = assets[path]
        kind = obj.get_class().get_name()
        record = dict(path=path, kind=kind)
        if not path.startswith(destination + '/'):
            result['errors'].append('unexpected package ' + path)
        if kind == 'StaticMesh':
            box = obj.get_bounding_box()
            actual = [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z]
            expected = asset['bounds'][obj.get_name()]
            record['bounds'] = actual
            if any(abs(a - b) > 0.1 for a, b in zip(actual, expected)):
                result['errors'].append('static bounds ' + obj.get_name())
        if kind == 'AnimSequence':
            record['duration'] = obj.get_play_length()
        if kind in ('SkeletalMesh', 'StaticMesh'):
            slots = obj.get_editor_property('materials' if kind == 'SkeletalMesh' else 'static_materials')
            record['materials'] = [s.material_interface.get_path_name() if s.material_interface else None for s in slots]
            if not slots:
                result['errors'].append('no material slots on ' + path)
            for material in record['materials']:
                if not material or not material.startswith(destination + '/'):
                    result['errors'].append('missing material on ' + path)
        result['objects'].append(record)

    kinds = [entry['kind'] for entry in result['objects']]
    if not assets:
        result['errors'].append('empty import')
    if asset['joints']:
        if kinds.count('SkeletalMesh') != 1 or kinds.count('Skeleton') != 1:
            result['errors'].append('expected one skeletal mesh and one skeleton')
    elif 'StaticMesh' not in kinds:
        result['errors'].append('no static meshes')
    if kinds.count('AnimSequence') != len(asset['clips']):
        result['errors'].append('animation count mismatch')
    if 'EXT_texture_webp' in asset['extensions'] and 'Texture2D' not in kinds:
        result['errors'].append('missing source texture')
    materials = [v.get_name() for v in assets.values() if v.get_class().get_name() == 'MaterialInstanceConstant']
    if sorted(asset['materials']) != sorted(materials):
        result['errors'].append('material names differ')
    if kinds.count('StaticMesh') + kinds.count('SkeletalMesh') != len(asset['meshes']):
        result['errors'].append('mesh count mismatch')
    for name in asset['meshes']:
        matches = [row for row in result['objects'] if row['kind'] in ('StaticMesh', 'SkeletalMesh')
                   and source_name(asset, row) == name]
        if len(matches) != 1:
            result['errors'].append('missing or ambiguous mesh ' + name)
    for clip, duration in asset['clips'].items():
        matches = [v for v in assets.values() if v.get_class().get_name() == 'AnimSequence'
                   and v.get_name() == clip]
        if len(matches) != 1:
            result['errors'].append('missing or ambiguous animation ' + clip)
            continue
        sequence = matches[0]
        if abs(sequence.get_play_length() - duration) > 0.00001:
            result['errors'].append('animation duration ' + clip)
        if 'bones' not in result:
            pose = unreal.AnimPoseExtensions.get_anim_pose_at_time(sequence, 0.0, unreal.AnimPoseEvaluationOptions())
            result['bones'] = [str(n) for n in unreal.AnimPoseExtensions.get_bone_names(pose)]
            if sorted(asset['joints']) != sorted(result['bones']):
                result['errors'].append('unexpected skeleton ' + key)


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(unreal.Paths.convert_relative_path_to_full(unreal.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    if (folder / 'Content/Generated').exists():
        raise RuntimeError('refusing to overwrite an import')
    recipe = json.loads((folder / 'recipe.json').read_text(encoding='utf-8'))
    base = ['ronin', 'husk', 'diorama', 'props', 'bell']
    if [a['id'] for a in recipe['assets']] not in (base, base + ['blades']):
        raise RuntimeError('unexpected recipe')
    params = configure()
    report = {}
    for asset in recipe['assets']:
        key = asset['id']
        unreal.log('HK_STAGE_BEGIN ' + key)
        result = report[key] = dict(sha256=asset['sha256'], objects=[], errors=[])
        try:
            load_asset(folder, asset, result, params, recipe['profile'] == 'source-60')
        except Exception as exc:
            result['errors'].append(repr(exc))
        save_report(folder, report)
        unreal.log('HK_STAGE_END ' + key + ' ' + str(len(result['objects'])))


if __name__ == '__main__':
    main()
