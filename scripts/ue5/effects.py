"""Render the training effects and verify each imported PCM asset before publishing locally."""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import wave

import stage

ROOT = stage.ROOT
OUT = ROOT / 'artifacts/ue5/u06'
DEST = ROOT / 'unreal/HonKiem/Content/PondEffects'


def require(value, label):
    if not value:
        raise ValueError(label)


def verify(folder, count=20):
    catalog = json.loads((folder / 'Cues.json').read_text(encoding='utf-8'), object_pairs_hook=stage.unique)
    require(catalog['rate'] == 44100 and len(catalog['effects']) == count, 'sound bank size')
    require(len(catalog['souls']) == 13 and all(0 < n < 8 for n in catalog['souls']), 'soul pitch')
    for key, cue in catalog['cues'].items():
        require(cue['sound'] in catalog['effects'], key + ' references missing sound ' + cue['sound'])
        require(0 < cue['gain'] <= 4 and 0 < cue['rate'] <= 4, key)
    for key, effect in catalog['effects'].items():
        require(re.fullmatch('[a-zA-Z]+', key), key)
        require(all(math.isfinite(effect[k]) and effect[k] >= 0 for k in ('rest', 'gain', 'vary', 'echo')), key)
        path = folder / ('HK_' + key + '.wav')
        require(hashlib.sha256(path.read_bytes()).hexdigest() == effect['sha256'], key + ' digest')
        with wave.open(str(path), 'rb') as reader:
            require((reader.getnframes(), reader.getframerate(), reader.getsampwidth(), reader.getnchannels())
                    == (effect['count'], 44100, 2, 1), key + ' format')
            require(len(reader.readframes(reader.getnframes())) == 2 * effect['count'], key + ' truncated')
    return catalog


def publish(folder, catalog, install, target=DEST):
    assets = folder / 'Content' / target.name
    names = json.loads((folder / 'sounds.json').read_text(encoding='utf-8'), object_pairs_hook=stage.unique)
    require(set(catalog['effects']) == set(names), 'imported effects differ')
    required = set()
    for key, spec in catalog['effects'].items():
        stem = 'HK_' + key
        required.add(stem + '.uasset')
        require(names[key] == f'/Game/{target.name}/{stem}.{stem}', key + ' object')
        spec['object'] = names[key]
    require(required == {p.name for p in assets.iterdir() if p.is_file()}, 'unexpected packages')
    (assets / 'Data').mkdir()
    stage.write(assets / 'Data/Cues.json', catalog)
    if install:
        require(not target.exists() and not target.is_symlink(), f'refusing to overwrite {target}')
        target.parent.mkdir(parents=True, exist_ok=True)
        # Same filesystem. Preserve the staging project for inspection.
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(target)
    print(len(names), 'PCM assets,', len(catalog['cues']), 'cues,',
          sum(item['count'] for item in catalog['effects'].values()), 'samples, installed:', install)


def split_shared(catalog, base):
    # Keep the original package and validate its PCM before referencing it.
    shared = catalog['effects'].keys() & base['effects'].keys()
    for key in sorted(shared):
        source = base['effects'][key]
        stem = 'HK_' + key
        require(source.get('object') == f'/Game/PondEffects/{stem}.{stem}', key + ' base path')
        require({k: v for k, v in source.items() if k != 'object'} == catalog['effects'][key], key + ' base effect')
    for key in shared:
        del catalog['effects'][key]
    catalog['shared'] = sorted(shared)


def main(spring=False):
    target = DEST.with_name('PondSpringSounds') if spring else DEST
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--install', action='store_true')
    parser.add_argument('--engine', default=os.getenv('UE_ROOT'))
    args = parser.parse_args()
    if not args.engine or not shutil.which('pnpm'):
        parser.error('need UE_ROOT and pnpm')
    if args.install and (target.exists() or target.is_symlink()):
        parser.error(f'refusing to overwrite {target}')
    stage.OUT = ROOT / 'artifacts/ue5/u09' if spring else OUT
    folder = stage.prepare({'assets': [], 'bank': target.name})
    # Avoid a transient Bink decode before the Editor assigns our PCM setting.
    (folder / 'Config/DefaultEngine.ini').write_text(
        '[/Script/Engine.AudioSettings]\nDefaultAudioCompressionType=PCM\n', encoding='utf-8')
    print(folder, flush=True)
    subprocess.run([shutil.which('pnpm'), 'exec', 'vitest', 'run', '--config',
                    'scripts/ue5/native/vitest.config.mjs', 'scripts/ue5/native/sfx.check.mjs'],
                   cwd=ROOT, env={**os.environ, 'HK_EFFECTS': str(folder / 'Wave'),
                                  'HK_SPRING_EFFECTS': '1' if spring else '0'}, check=True)
    catalog = verify(folder / 'Wave', 32 if spring else 20)
    if spring:
        base = json.loads((DEST / 'Data/Cues.json').read_text(encoding='utf-8'), object_pairs_hook=stage.unique)
        split_shared(catalog, base)
        require(len(catalog['cues']) == 55 and len(catalog['shared']) == 13, 'spring catalog')
        stage.write(folder / 'Wave/Cues.json', catalog)
    stage.run_job(folder, args.engine, 'editor_effects.py', 'effects', audio=True)
    publish(folder, catalog, args.install, target)


if __name__ == '__main__':
    main()
