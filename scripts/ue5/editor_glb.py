"""Run only through stage.py in its disposable, editor-only project."""
import hashlib
import json
import os
from pathlib import Path

import unreal


def save_report(folder, report):
    (folder / 'report.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')


def load_asset(folder, asset, result):
    key = asset['id']
    src = folder / 'Input' / (key + '.glb')
    if src.is_symlink() or hashlib.sha256(src.read_bytes()).hexdigest() != asset['sha256']:
        raise RuntimeError(key + ': source changed after staging')
    destination = '/Game/Generated/' + key
    task = unreal.AssetImportTask()
    task.set_editor_property('filename', str(src))
    task.set_editor_property('destination_path', destination)
    task.set_editor_property('automated', True)
    task.set_editor_property('replace_existing', False)
    task.set_editor_property('save', True)
    task.set_editor_property('async_', False)
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    assets = {obj.get_path_name(): obj for obj in task.get_objects() if obj}
    registry = unreal.AssetRegistryHelpers.get_asset_registry()
    for entry in registry.get_assets_by_path(destination, recursive=True):
        obj = entry.get_asset()
        if obj:
            assets[obj.get_path_name()] = obj
    for path in sorted(assets):
        obj = assets[path]
        kind = obj.get_class().get_name()
        record = dict(path=path, kind=kind)
        if not path.startswith(destination + '/'):
            result['errors'].append('unexpected package ' + path)
        if kind == 'AnimSequence':
            record['duration'] = obj.get_play_length()
        if kind in ('SkeletalMesh', 'StaticMesh'):
            slots = obj.get_editor_property('materials' if kind == 'SkeletalMesh' else 'static_materials')
            record['materials'] = [s.material_interface.get_path_name() if s.material_interface else None for s in slots]
            for material in record['materials']:
                if not material or material.startswith('/Engine/EngineMaterials/'):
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
    for name in asset['meshes']:
        matches = [k for k, v in assets.items() if v.get_class().get_name() in ('StaticMesh', 'SkeletalMesh')
                   and v.get_name().casefold().endswith(name.casefold())]
        if len(matches) != 1:
            result['errors'].append('missing or ambiguous mesh ' + name)
    for clip, duration in asset['clips'].items():
        matches = [v for v in assets.values() if v.get_class().get_name() == 'AnimSequence'
                   and v.get_name().casefold().endswith(clip.casefold())]
        if len(matches) != 1:
            result['errors'].append('missing or ambiguous animation ' + clip)
            continue
        sequence = matches[0]
        if abs(sequence.get_play_length() - duration) > 0.00001:
            result['errors'].append('animation duration ' + clip)
        if 'bones' not in result:
            pose = unreal.AnimPoseExtensions.get_anim_pose_at_time(sequence, 0.0, unreal.AnimPoseEvaluationOptions())
            result['bones'] = [str(n) for n in unreal.AnimPoseExtensions.get_bone_names(pose)]
            missing = set(asset['joints']) - set(result['bones'])
            if missing:
                result['errors'].append('missing bones ' + ','.join(sorted(missing)))


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(unreal.Paths.convert_relative_path_to_full(unreal.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    if (folder / 'Content/Generated').exists():
        raise RuntimeError('refusing to overwrite an import')
    recipe = json.loads((folder / 'recipe.json').read_text(encoding='utf-8'))
    if [a['id'] for a in recipe['assets']] != ['ronin', 'husk', 'diorama', 'props', 'bell']:
        raise RuntimeError('unexpected recipe')
    report = {}
    for asset in recipe['assets']:
        key = asset['id']
        unreal.log('HK_STAGE_BEGIN ' + key)
        result = report[key] = dict(sha256=asset['sha256'], objects=[], errors=[])
        try:
            load_asset(folder, asset, result)
        except Exception as exc:
            result['errors'].append(repr(exc))
        save_report(folder, report)
        unreal.log('HK_STAGE_END ' + key + ' ' + str(len(result['objects'])))


if __name__ == '__main__':
    main()
