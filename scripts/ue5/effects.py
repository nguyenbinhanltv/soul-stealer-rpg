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


def verify(folder):
    catalog = json.loads((folder / 'Cues.json').read_text(encoding='utf-8'), object_pairs_hook=stage.unique)
    require(catalog['rate'] == 44100 and len(catalog['effects']) == 20, 'training sound bank')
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


def publish(folder, catalog, install):
    assets = folder / 'Content/PondEffects'
    names = json.loads((folder / 'sounds.json').read_text(encoding='utf-8'), object_pairs_hook=stage.unique)
    require(set(catalog['effects']) == set(names), 'imported effects differ')
    required = set()
    for key, spec in catalog['effects'].items():
        stem = 'HK_' + key
        required.add(stem + '.uasset')
        require(names[key] == f'/Game/PondEffects/{stem}.{stem}', key + ' object')
        spec['object'] = names[key]
    require(required == {p.name for p in assets.iterdir() if p.is_file()}, 'unexpected packages')
    (assets / 'Data').mkdir()
    stage.write(assets / 'Data/Cues.json', catalog)
    if install:
        require(not DEST.exists() and not DEST.is_symlink(), f'refusing to overwrite {DEST}')
        DEST.parent.mkdir(parents=True, exist_ok=True)
        # Same filesystem. Preserve the staging project for inspection.
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print(len(names), 'PCM assets,', len(catalog['cues']), 'cues,',
          sum(item['count'] for item in catalog['effects'].values()), 'samples, installed:', install)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--install', action='store_true')
    parser.add_argument('--engine', default=os.getenv('UE_ROOT'))
    args = parser.parse_args()
    if not args.engine or not shutil.which('pnpm'):
        parser.error('need UE_ROOT and pnpm')
    if args.install and (DEST.exists() or DEST.is_symlink()):
        parser.error(f'refusing to overwrite {DEST}')
    stage.OUT = OUT
    folder = stage.prepare({'assets': []})
    # Avoid a transient Bink decode before the Editor assigns our PCM setting.
    (folder / 'Config/DefaultEngine.ini').write_text(
        '[/Script/Engine.AudioSettings]\nDefaultAudioCompressionType=PCM\n', encoding='utf-8')
    print(folder, flush=True)
    subprocess.run([shutil.which('pnpm'), 'exec', 'vitest', 'run', '--config',
                    'scripts/ue5/native/vitest.config.mjs', 'scripts/ue5/native/sfx.check.mjs'],
                   cwd=ROOT, env={**os.environ, 'HK_EFFECTS': str(folder / 'Wave')}, check=True)
    catalog = verify(folder / 'Wave')
    stage.run_job(folder, args.engine, 'editor_effects.py', 'effects', audio=True)
    publish(folder, catalog, args.install)


if __name__ == '__main__':
    main()
