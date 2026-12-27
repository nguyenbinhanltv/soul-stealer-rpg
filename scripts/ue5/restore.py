"""Restore the e1f1f5a editor content in a clean checkout. Never overwrite local work."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tempfile
from zipfile import ZipFile

PROJECT = Path(__file__).resolve().parents[2] / 'unreal/HonKiem'
ASSET = 'repos/nguyenbinhanltv/soul-stealer-rpg/releases/assets/950043056'
SHA256 = '062083370c7d85ca8ca1bcb03c9230e4113eff138e18c7ac81a35851aa34a85b'
FOLDERS = ('Generated', 'PondEffects', 'PondFonts', 'PondInk')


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


def restore(data, project):
    # Authenticate the entire ZIP before reading any members. Only this fixed
    # editor snapshot is eligible, never a newer release or a Mac executable.
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise ValueError('Expected HonKiem-UE5-Content-e1f1f5a.zip. SHA-256 mismatch.')
    content = project / 'Content'
    if not content.is_dir() or content.resolve() != content.absolute() or content.is_symlink():
        raise ValueError('Expected a local project Content directory')
    with tempfile.TemporaryDirectory(dir=project, prefix='.restore-') as temp:
        with ZipFile(io.BytesIO(data)) as archive:
            archive.extractall(temp)
        source = Path(temp) / 'unreal/HonKiem/Content'
        verify_scene(source / 'Generated')
        pending = []
        for name in FOLDERS:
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
        # Preflight all four directories before moving any of them. Interrupted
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
        installed = restore(data, PROJECT)
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        parser.exit(1, f'{exc}\nSee docs/ue5/11-windows.md for access and offline setup.\n')
    print('Verified 158 files for UE 5.6.1 and updated the steel inventory. Installed:', ', '.join(installed) or 'already present')


if __name__ == '__main__':
    main()
