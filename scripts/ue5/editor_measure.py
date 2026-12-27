"""Reopen the temporary packages. Export component-space UE transforms, never source keys."""
import json
import os
from pathlib import Path
import struct

import unreal

API = unreal.AnimPoseExtensions
WORLD = unreal.AnimPoseSpaces.WORLD


def transform(t):
    p, q, s = t.translation, t.rotation, t.scale3d
    return struct.pack('<10d', p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z)


def measure(folder, asset, imported):
    key = asset['id']
    joints = asset['joints']
    paths = {o['path'].split('.')[-1]: o['path'] for o in imported['objects'] if o['kind'] == 'AnimSequence'}
    if sorted(paths) != sorted(asset['clips']) or imported['errors']:
        raise RuntimeError('incomplete import ' + key)
    sequences = {name: unreal.load_asset(path) for name, path in paths.items()}
    options = unreal.AnimPoseEvaluationOptions()
    first = API.get_anim_pose_at_time(sequences['idle'], 0, options)
    if sorted(str(n) for n in API.get_bone_names(first)) != sorted(joints):
        raise RuntimeError('joint mismatch ' + key)
    data = dict(id=key, sha256=imported['sha256'], joints=joints, samples=[], hz=60)
    # Wisp has authored axial stretch at body. Retain the local transforms
    # too, to verify the full product without flattening parent scale into TRS.
    space = unreal.AnimPoseSpaces.LOCAL if key == 'wisp' else WORLD
    data['space'] = 'local' if key == 'wisp' else 'component'
    with (folder / (key + '.poses')).open('xb') as stream:
        for bone in joints:
            stream.write(transform(API.get_ref_bone_pose(first, bone, WORLD)))
        for mode in ('RAW', 'COMPRESSED'):
            options.evaluation_type = getattr(unreal.AnimDataEvalType, mode)
            for clip, duration in asset['clips'].items():
                sequence = sequences[clip]
                last = round(duration * 60)
                if not sequence or abs(sequence.get_play_length() - duration) > 0.00001:
                    raise RuntimeError('duration ' + key + '/' + clip)
                for frame in range(last + 1):
                    time = frame / 60 if frame < last else duration
                    pose = API.get_anim_pose_at_time(sequence, time, options)
                    stream.write(b''.join(transform(API.get_bone_pose(pose, n, space)) for n in joints))
                    data['samples'].append([mode, clip, frame, time])
            unreal.log('HK_STAGE_MEASURE ' + key + ' ' + mode)
    (folder / (key + '.poses.json')).write_text(json.dumps(data), encoding='utf-8')


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(unreal.Paths.convert_relative_path_to_full(unreal.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    recipe = json.loads((folder / 'recipe.json').read_text(encoding='utf-8'))
    report = json.loads((folder / 'report.json').read_text(encoding='utf-8'))
    unreal.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(['/Game/Generated', '/Game/PondWisp'])
    for asset in recipe['assets']:
        if asset['joints']:
            measure(folder, asset, report[asset['id']])


if __name__ == '__main__':
    main()
