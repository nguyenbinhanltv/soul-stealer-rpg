"""Build a fresh, isolated UE import project. Never replace existing Content."""
import argparse
import csv
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import struct
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'artifacts/ue5/u03'
SOURCE = ROOT / 'public/assets'
REVISION = '09d97f40b903b91ea73883817802f3e9f656b5d9'
IDS = ('ronin', 'husk', 'diorama', 'props', 'bell')
RECIPE = 'interchange-glb-4'


def unique(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f'duplicate key {key}')
        result[key] = value
    return result


def glb(data, name):
    magic, version, total, size, kind = struct.unpack_from('<4sIII4s', data)
    if (magic, version, total, kind) != (b'glTF', 2, len(data), b'JSON'):
        raise ValueError(f'{name}: invalid GLB')
    doc = json.loads(data[20:20 + size], object_pairs_hook=unique)
    if any('uri' in item for group in ('buffers', 'images') for item in doc.get(group, [])):
        raise ValueError(f'{name}: external data')
    return doc


def describe(entry, reference):
    name = entry['id']
    filename = name + '.glb'
    if name not in IDS + ('blades', 'trees', 'wisp', 'grove', 'onesword') or entry['file'] != filename:
        raise ValueError(f'{name}: invalid source')
    path = SOURCE / filename
    if path.is_symlink() or path.resolve().parent != SOURCE.resolve():
        raise ValueError(f'{name}: source root')
    data = path.read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    if digest != entry['sha256'] or digest != reference[filename]:
        raise ValueError(f'{name}: SHA-256 mismatch')
    doc = glb(data, name)
    materials = [m['name'] for m in doc['materials']]
    if sorted(materials) != sorted(entry['materials']):
        raise ValueError(f'{name}: material list')
    joints = [doc['nodes'][i]['name'] for skin in doc.get('skins', []) for i in skin['joints']]
    durations = {}
    for clip in doc.get('animations', []):
        durations[clip['name']] = max(doc['accessors'][s['input']]['max'][0] for s in clip['samplers'])
    if set(durations) != set(entry['clips']) or len(durations) != len(doc.get('animations', [])):
        raise ValueError(f'{name}: animation list')
    bounds = {}
    for node in doc['nodes']:
        if 'mesh' not in node or 'skin' in node:
            continue
        primitives = doc['meshes'][node['mesh']]['primitives']
        positions = [doc['accessors'][p['attributes']['POSITION']] for p in primitives]
        low = [min(p['min'][i] for p in positions) * 100 for i in (0, 2, 1)]
        high = [max(p['max'][i] for p in positions) * 100 for i in (0, 2, 1)]
        bounds[node['name']] = low + high
    return dict(id=name, file=filename, sha256=digest, joints=joints, clips=durations,
                materials=materials, bounds=bounds, extensions=doc.get('extensionsRequired', []),
                meshes=[n['name'] for n in doc['nodes'] if 'mesh' in n])


def plan(manifest, with_blades=False):
    if manifest['version'] != 1 or manifest['revision'] != REVISION:
        raise ValueError('wrong pond revision')
    if tuple(row['id'] for row in manifest['assets']) != IDS:
        raise ValueError('unexpected, duplicate or missing pond source')
    with (ROOT / 'docs/ue5/assets-09d97f4.csv').open(encoding='utf-8-sig', newline='') as entries:
        reference = {row[1]: row[-1] for row in csv.reader(entries)}
    assets = [describe(entry, reference) for entry in manifest['assets']]
    if with_blades:
        catalog = json.loads((SOURCE / 'manifest.json').read_text(encoding='utf-8'), object_pairs_hook=unique)
        entry = dict(catalog['assets']['blades'], id='blades')
        extra = describe(entry, reference)
        if len(extra['bounds']) != 20 or extra['joints'] or extra['clips']:
            raise ValueError('blades: expected 20 rigid meshes')
        assets.append(extra)
    return dict(revision=REVISION, recipe=RECIPE, profile='original', assets=assets)


def changes(current, previous):
    old = {a['id']: a for a in previous.get('assets', [])}
    new = {a['id']: a for a in current['assets']}
    removed = set(old) - set(new)
    if removed:
        raise ValueError(f'unexpected removal {sorted(removed)}')
    result = {}
    for name, asset in new.items():
        if name not in old:
            result[name] = 'create'
        elif asset != old[name] or any(current[k] != previous.get(k) for k in ('profile', 'recipe')):
            result[name] = 'change'
        else:
            result[name] = 'same'
    return result


def write(path, content):
    path.write_text(json.dumps(content, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def prepare(recipe):
    OUT.mkdir(parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(prefix='import-', dir=OUT))
    for name in ['Content', 'Config', 'Input']:
        (folder / name).mkdir()
    for entry in recipe['assets']:
        target = folder / 'Input' / entry['file']
        shutil.copyfile(SOURCE / entry['file'], target)
        if hashlib.sha256(target.read_bytes()).hexdigest() != entry['sha256']:
            raise ValueError(f"{entry['id']}: copy differs")
    write(folder / 'recipe.json', recipe)
    plugins = [{'Name': name, 'Enabled': True, 'TargetAllowList': ['Editor']}
               for name in ('PythonScriptPlugin', 'EditorScriptingUtilities')]
    plugins.append({'Name': 'AndroidFileServer', 'Enabled': False})
    write(folder / 'PondProbe.uproject', {'FileVersion': 3, 'Plugins': plugins})
    return folder


def unpack_texture(folder):
    (folder / 'Derived').mkdir()
    script = ROOT / 'scripts/ue5/webp.mjs'
    for tool in ['node', 'dwebp', 'ffmpeg']:
        if not shutil.which(tool):
            raise RuntimeError(f'{tool} is required for texture staging')
    for key in ['ronin', 'blades']:
        if not (folder / 'Input' / (key + '.glb')).is_file():
            continue
        data = subprocess.check_output(['node', str(script), str(folder), key], cwd=ROOT)
        report = json.loads(data)
        if report['pixelCount'] != 2048 * 2048:
            raise ValueError(key + ': unexpected atlas size')
        write(folder / ('texture.json' if key == 'ronin' else 'blades-texture.json'), report)


def run_job(folder, engine, script, label, *, audio=False):
    binaries = Path(engine).resolve() / 'Engine/Binaries'
    if platform.system() == 'Darwin':
        editor = binaries / 'Mac/UnrealEditor-Cmd'
    elif platform.system() == 'Windows':
        editor = binaries / 'Win64/UnrealEditor-Cmd.exe'
    else:
        raise RuntimeError('this probe requires Mac or Windows')
    if not editor.is_file():
        raise FileNotFoundError(editor)
    version = binaries.parent / 'Build/Build.version'
    shutil.copyfile(version, folder / 'Build.version')
    job = ROOT / 'scripts/ue5' / script
    sound = ['-AllowCommandletAudio', '-AudioMixer', '-UseNullAudioBackend'] if audio else ['-NoSound']
    # UE 5.9 requires a working renderer for MaterialEditingLibrary.recompile_material.
    # Importing meshes, measuring poses and baking audio still work headlessly.
    headless = script in {'editor_glb.py', 'editor_measure.py', 'editor_effects.py', 'editor_pieces.py'}
    rendering = '-NullRHI' if headless else '-AllowCommandletRendering'
    command = [str(editor), str(folder / 'PondProbe.uproject'), '-run=pythonscript',
               f'-script={job}', '-Unattended', '-NoSplash', *sound, rendering, '-NoP4',
               '-ini:Engine:[DevOptions.Shaders]:NumUnusedShaderCompilingThreads=8',
               '-stdout', '-FullStdOutLogOutput', f'-abslog={folder / (label + ".editor.log")}']
    with (folder / (label + '.log')).open('wb') as log:
        proc = subprocess.run(command, cwd=folder, stdout=log, stderr=subprocess.STDOUT,
                              env={**os.environ, 'HK_UE5_STAGE': str(folder)})
    if proc.returncode:
        raise RuntimeError(f'{script} exited {proc.returncode}, check {folder}')


def run_editor(folder, engine):
    unpack_texture(folder)
    recipe = json.loads((folder / 'recipe.json').read_text(encoding='utf-8'))
    if recipe['profile'] == 'source-60':
        subprocess.run(['node', str(ROOT / 'scripts/ue5/tracks.mjs'), str(folder)], cwd=ROOT, check=True)
    run_job(folder, engine, 'editor_glb.py', 'commandlet')
    report = folder / 'report.json'
    results = json.loads(report.read_text(encoding='utf-8'))
    if tuple(results) != tuple(asset['id'] for asset in recipe['assets']):
        raise RuntimeError('incomplete report')
    for key, asset in results.items():
        print(key, len(asset['objects']), 'objects', asset['errors'])
    if any(asset['errors'] for asset in results.values()):
        raise RuntimeError('staging validation failed, do not promote')
    if recipe['profile'] == 'source-60':
        run_job(folder, engine, 'editor_measure.py', 'measurement')
        subprocess.run(['node', str(ROOT / 'scripts/ue5/pose-diff.mjs'), str(folder)], cwd=ROOT, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--previous', type=Path, help='previous recipe.json for ID comparison')
    parser.add_argument('--import-glb', action='store_true')
    parser.add_argument('--source-keys', action='store_true', help='write original 60 Hz local bone keys')
    parser.add_argument('--install-preview', action='store_true',
                        help='install validated packages in a new, empty Content/Generated')
    parser.add_argument('--engine', default=os.getenv('UE_ROOT'))
    args = parser.parse_args()
    if args.install_preview:
        args.source_keys = args.import_glb = True
    if args.import_glb and not args.engine:
        parser.error('set UE_ROOT or use --engine')
    pnpm = shutil.which('pnpm')
    if not pnpm:
        parser.error('pnpm is required')
    tests = ['tests/ue5-pond.test.mjs']
    if args.source_keys and args.import_glb:
        tests.append('tests/ue5-poses.test.mjs')
    subprocess.run([pnpm, 'exec', 'vitest', 'run', *tests], cwd=ROOT,
                   env={**os.environ, 'HK_UE5_CAPTURE': '1'}, check=True)
    manifest = json.loads((OUT / 'pond.json').read_text(encoding='utf-8'), object_pairs_hook=unique)
    recipe = plan(manifest, with_blades=args.install_preview)
    if args.source_keys:
        recipe['profile'] = 'source-60'
    previous = json.loads(args.previous.read_text(encoding='utf-8'), object_pairs_hook=unique) if args.previous else {}
    print(changes(recipe, previous))
    folder = prepare(recipe)
    print('Staging:', folder, flush=True)
    if args.import_glb:
        run_editor(folder, args.engine)
    if args.install_preview:
        from preview import bundle, publish
        from light import build
        build(folder)
        subprocess.run(['node', str(ROOT / 'scripts/ue5/spring.mjs'), str(folder)], cwd=ROOT, check=True)
        run_job(folder, args.engine, 'editor_spring.py', 'spring')
        run_job(folder, args.engine, 'editor_surface.py', 'surface')
        project = ROOT / 'unreal/HonKiem'
        (project / 'Saved').mkdir(exist_ok=True)
        print('Preview:', publish(folder, project, bundle(folder, manifest, recipe)))


if __name__ == '__main__':
    main()
