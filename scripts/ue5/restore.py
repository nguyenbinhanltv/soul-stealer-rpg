"""Restore the verified UE 5.9.0 editor snapshot in a clean checkout. Never overwrite local work."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tempfile
from zipfile import ZipFile

PROJECT = Path(__file__).resolve().parents[2] / 'unreal/HonKiem'
ASSET = 'repos/nguyenbinhanltv/soul-stealer-rpg/releases/assets/952335924'
SHA256 = '670d1d8fed52632a591d641792b84b5966530e8c575a9faaffe8c305388ba2e0'
STONE_590 = '07111aa96d741a9e38da664d5ab80369fd3c19205b474675a36370312781ece9'
INITIAL_590 = '4ba54b1d561cdc782443db93df8514d727687fcfceb579e0104c2d80d0fb8227'
ARCHIVE = 'HonKiem-UE590-Content-f8e7d3d.zip'
LEGACY_SHA256 = '062083370c7d85ca8ca1bcb03c9230e4113eff138e18c7ac81a35851aa34a85b'
LEGACY_FOLDERS = ('Generated', 'PondEffects', 'PondFonts', 'PondInk')
FOLDERS = (
    'Generated', 'PondCoils', 'PondDigits', 'PondEffects', 'PondFlame', 'PondFonts', 'PondForge',
    'PondGarden', 'PondGrade', 'PondGrove', 'PondInk', 'PondLotus', 'PondMirror', 'PondMyriad',
    'PondPetals', 'PondPieces', 'PondRibbons', 'PondSigns', 'PondSky', 'PondSpringSounds',
    'PondStorm', 'PondWisp',
)


# The packaged Mac trial used the reimported steel material. Only the import
# inventory in its editor backup still refers to the earlier material.
OLD_STEEL = '4c6c920ddad4c7252e961dfc7e42afe6862d08cad2dfb6e1bd53cff2a2e0ca6b'
STEEL = '08c6d6a77eebd489bcbc76b28945104cda8f87289a4cc63d2fddbac04e5f4175'


def verify_scene(generated):
    path = generated / 'PondData/Scene.json'
    raw = path.read_bytes()
    files = json.loads(raw)['packages']
    key = 'Surface/PondSteel.uasset'
    if files[key] != OLD_STEEL or raw.count(OLD_STEEL.encode()) != 1:
        raise ValueError('Unexpected steel metadata in e1f1f5a')
    files[key] = STEEL
    actual = {p.relative_to(generated).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
              for p in generated.rglob('*.uasset')}
    if files != actual:
        raise ValueError('Scene package mismatch')
    path.write_bytes(raw.replace(OLD_STEEL.encode(), STEEL.encode()))


def verify_current(source):
    if {p.name for p in source.iterdir()} != set(FOLDERS):
        raise ValueError('Unexpected editor folders')
    for name in FOLDERS:
        if not (source / name).is_dir():
            raise ValueError(f'Missing {name}')
    generated = source / 'Generated'
    scene = json.loads((generated / 'PondData/Scene.json').read_bytes())
    files = {p.relative_to(generated).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
             for p in generated.rglob('*.uasset')}
    if (scene['engine'] != [5, 9, 0] or scene['revision'] != '09d97f40b903b91ea73883817802f3e9f656b5d9'
            or not files or files != scene['packages']):
        raise ValueError('UE 5.9.0 scene mismatch')


def restore(data, project):
    # Only pinned editor snapshots are eligible. The UE 5.6.1 offline
    # ZIP has different metadata and applies its correction in staging only.
    digest = hashlib.sha256(data).hexdigest()
    legacy = digest == LEGACY_SHA256
    if not legacy and digest not in (SHA256, STONE_590, INITIAL_590):
        raise ValueError(f'Expected {ARCHIVE}. SHA-256 mismatch.')
    folders = LEGACY_FOLDERS if legacy else FOLDERS
    content = project / 'Content'
    if not content.is_dir() or content.resolve() != content.absolute() or content.is_symlink():
        raise ValueError('Expected a local project Content directory')
    with tempfile.TemporaryDirectory(dir=project, prefix='.restore-') as temp:
        with ZipFile(io.BytesIO(data)) as archive:
            archive.extractall(temp)
        source = Path(temp) / 'unreal/HonKiem/Content'
        if legacy:
            verify_scene(source / 'Generated')
        else:
            verify_current(source)
        pending = []
        for name in folders:
            target = content / name
            if target.is_symlink() or target.resolve() != target.absolute():
                raise ValueError(f'Linked folder: {target}')
            if not target.exists():
                pending.append(name)
                continue
            for src in (source / name).rglob('*'):
                if src.is_file():
                    dst = content / src.relative_to(source)
                    if (dst.is_symlink() or dst.resolve() != dst.absolute() or
                            not dst.is_file() or dst.read_bytes() != src.read_bytes()):
                        raise ValueError(f'Preserving local changes at {dst}. Use a clean checkout.')
        # Preflight every directory before moving any of them. Interrupted
        # restores can resume with the same ZIP without rewriting matching files.
        for name in pending:
            target = content / name
            if target.exists() or target.is_symlink():
                raise FileExistsError(target)
            (source / name).rename(target)
        return pending


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip', nargs='?', type=Path, help='local content ZIP instead of authenticated gh')
    args = parser.parse_args()
    try:
        if args.zip:
            data = args.zip.read_bytes()
        else:
            data = subprocess.check_output(['gh', 'api', '--hostname', 'github.com', ASSET,
                                            '-H', 'Accept: application/octet-stream'])
            if hashlib.sha256(data).hexdigest() != SHA256:
                raise ValueError(f'Expected {ARCHIVE}. SHA-256 mismatch.')
        installed = restore(data, PROJECT)
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        parser.exit(1, f'{exc}\nSee docs/ue5/11-windows.md for access and offline setup.\n')
    label = {LEGACY_SHA256: 'legacy e1f1f5a', INITIAL_590: 'UE 5.9.0 initial 7b4bad5',
             STONE_590: 'UE 5.9.0 stone 48c30a0'}.get(hashlib.sha256(data).hexdigest(), 'UE 5.9.0 f8e7d3d')
    print(f'Verified {label}. Installed:', ', '.join(installed) or 'already present')


if __name__ == '__main__':
    main()
