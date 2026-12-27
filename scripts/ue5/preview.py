"""Copy only freshly checked, generated packages to an empty preview destination."""
import hashlib
import json
from pathlib import Path
import re
import shutil
import tempfile


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def package_name(key, obj):
    match = re.fullmatch(r'/Game/Generated/([A-Za-z0-9_]+(?:/[A-Za-z0-9_]+)*)\.([A-Za-z0-9_]+)', obj)
    if not match or not match[1].startswith(key + '/') or match[1].split('/')[-1] != match[2]:
        raise ValueError('unexpected generated package ' + obj)
    return match[1] + '.uasset'


def source_name(asset, row):
    # Interchange 5.9 appends the skeleton root to the package name of the
    # single skinned GLB node. Keep its actual path and expose its source ID.
    name = row['path'].rsplit('.', 1)[-1]
    body = asset['id'] + '_body'
    if (row['kind'] == 'SkeletalMesh' and set(asset['meshes']) - set(asset['bounds']) == {body} and
            'root' in asset['joints'] and name == body + '_root'):
        return body
    return name


def bundle(folder, manifest, recipe):
    root = folder / 'Content/Generated'
    report = read(folder / 'report.json')
    poses = read(folder / 'pose-diff.json')
    engine = read(folder / 'Build.version')
    version = [engine[k] for k in ('MajorVersion', 'MinorVersion', 'PatchVersion')]
    if version != [5, 9, 0] or recipe['profile'] != 'source-60' or recipe != read(folder / 'recipe.json'):
        raise ValueError('expected a fresh UE 5.9.0 source-60 import')
    if manifest['revision'] != recipe['revision']:
        raise ValueError('revision mismatch')
    objects, files = {}, {}
    for asset in recipe['assets']:
        key = asset['id']
        result = report[key]
        if result['errors'] or result['sha256'] != asset['sha256']:
            raise ValueError('invalid import ' + key)
        if asset['joints']:
            pose = poses[key]
            if pose['sha256'] != asset['sha256'] or pose['bind']['failures']:
                raise ValueError('bind mismatch ' + key)
            frames = sum(round(d * 60) + 1 for d in asset['clips'].values())
            if pose['frames'] != frames or pose['bind']['count'] != len(asset['joints']):
                raise ValueError('short pose trace ' + key)
            for mode in ('RAW', 'COMPRESSED'):
                for part, size in [('hand', 6 if key == 'ronin' else 3), ('blade', 2 if key == 'ronin' else 0)]:
                    if size and (pose[mode][part]['failures'] or pose[mode][part]['count'] != size * frames):
                        raise ValueError(f'{key} {mode} {part} pose mismatch')
        entries = objects[key] = {}
        for row in result['objects']:
            path = row['path']
            name = package_name(key, path)
            if name in files:
                raise ValueError('duplicate package ' + path)
            src = root / name
            if not src.is_file() or src.resolve() != src.absolute() or not src.stat().st_size:
                raise ValueError('missing or linked package ' + path)
            files[name] = digest(src)
            if row['kind'] in ('StaticMesh', 'SkeletalMesh', 'AnimSequence', 'Texture2D'):
                node = source_name(asset, row)
                if node in entries:
                    raise ValueError('duplicate source ID ' + node)
                entries[node] = path
        for name in asset['meshes'] + list(asset['clips']):
            if name not in entries:
                raise ValueError(f'{key} missing {name}')
    surfaces = read(folder / 'surface.json')
    from light import PARENTS
    if sorted(surfaces) != sorted(f'/Game/Generated/Surface/{p}.{p}' for p in PARENTS):
        raise ValueError('missing pond surfaces')
    for entry in surfaces:
        file = package_name('Surface', entry)
        if (root / file).resolve() != (root / file).absolute():
            raise ValueError('linked surface ' + file)
        files[file] = digest(root / file)
    spring = read(folder / 'spring.json')
    if (len(spring['lotus']), len(spring['reeds']), len(spring['lanterns'])) != (29, 23, 12):
        raise ValueError('spring anchors')
    if spring['noise'] != '87a64b73b4630245649963c813d2ae4c782bcb051cb0a7833bf6a31756e7d0dc':
        raise ValueError('spring noise')
    objects['Spring'] = {}
    for entry in read(folder / 'spring-packages.json'):
        file = package_name('Spring', entry)
        if (root / file).resolve() != (root / file).absolute():
            raise ValueError('linked material ' + file)
        files[file] = digest(root / file)
        objects['Spring'][entry.split('.')[-1]] = entry
    if set(objects['Spring']) != {'PondWater', 'PondNoise', 'PondHalo'}:
        raise ValueError('spring material set')
    for row in manifest['entities']:
        if row['node'] not in objects[row['asset']]:
            raise ValueError('unresolved node ' + row['id'])
    return dict(revision=manifest['revision'], version=manifest['version'], engine=version,
                entities=manifest['entities'], objects=objects, packages=files, spring=spring)


def publish(folder, project, data):
    content = project / 'Content'
    dest = content / 'Generated'
    if content.is_symlink() or dest.is_symlink() or dest.exists():
        raise FileExistsError(f'preserving existing Content at {dest}')
    with tempfile.TemporaryDirectory(dir=project / 'Saved', prefix='Pond-') as temp:
        work = Path(temp) / 'Generated'
        for name, expected in data['packages'].items():
            target = work / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(folder / 'Content/Generated' / name, target)
            if digest(target) != expected:
                raise ValueError('copy changed ' + name)
        meta = work / 'PondData'
        meta.mkdir()
        (meta / 'Scene.json').write_text(json.dumps(data, separators=(',', ':')) + '\n', encoding='utf-8')
        if dest.exists() or dest.is_symlink():
            raise FileExistsError(dest)
        work.rename(dest)
    return dest
