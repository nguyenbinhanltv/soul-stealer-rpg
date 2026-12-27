"""Run a Development probe from a specified UE installation. No SDK updates or deployment."""
import argparse
import json
import os
from pathlib import Path
import platform
import re
import subprocess
import sys
import tempfile
from zipfile import BadZipFile, ZipFile

ROOT = Path(__file__).resolve().parents[2]
PROJECT = ROOT / 'unreal/HonKiem/HonKiem.uproject'
HOSTS = {'Darwin': ('Mac', 'Android', 'IOS'), 'Windows': ('Win64', 'Android')}


def check_config(root):
    # Default Android File Server settings may generate a local token during cook.
    sensitive = re.compile(r"(?im)^\s*(?:SecurityToken|KeyStorePassword|KeyPassword|SigningPrivateExponent|EncryptionKey)\s*=[ \t]*([^\r\n]*)")
    for ini in root.rglob('*.ini'):
        for match in sensitive.finditer(ini.read_text(encoding='utf-8-sig')):
            if match[1].strip().strip('"'):
                sys.exit(f'Local credentials found in {ini.name}. Do not commit or distribute this build.')


def ensure_ink(content, root, run):
    # The initial 5.9.0 snapshots contain the three older brush materials.
    # Install only the new brush alongside them, preserving user assets.
    folder = content / 'PondInk'
    original = ['PondArc.uasset', 'PondSector.uasset', 'PondSpark.uasset']
    if content.is_symlink() or folder.is_symlink() or folder.resolve() != content.resolve() / 'PondInk':
        sys.exit(f'Expected a local PondInk folder at {folder}')
    if not folder.exists():
        run('ink', sys.executable, 'scripts/ue5/ink.py', '--engine', str(root), '--install')
    elif all((folder / f).is_file() for f in original) and not (folder / 'Glints.uasset').exists():
        run('glints', sys.executable, 'scripts/ue5/ink.py', '--engine', str(root), '--add-glints')
    if not all((folder / f).is_file() for f in [*original, 'Glints.uasset']):
        sys.exit(f'Incomplete PondInk at {folder}')


def win64_game(path):
    """Check the game executable itself, not the bootstrapper at the archive root."""
    with path.open('rb') as stream:
        if stream.read(2) != b'MZ':
            return False
        stream.seek(0x3c)
        offset = int.from_bytes(stream.read(4), 'little')
        if offset < 64:
            return False
        stream.seek(offset)
        # PE signature, AMD64 machine, executable image, not a DLL, PE32+.
        header = stream.read(26)
        return (len(header) == 26 and header[:6] == b'PE\0\0\x64\x86'
                and int.from_bytes(header[22:24], 'little') & 0x2002 == 2
                and header[24:] == b'\x0b\x02')


def android_game(path):
    """Check the UE library in the APK, never extract it or run an install script."""
    try:
        with ZipFile(path) as apk:
            lib = 'lib/arm64-v8a/libUnreal.so'
            libs = [name for name in apk.namelist() if name.startswith('lib/') and name.endswith('/libUnreal.so')]
            if libs != [lib] or not apk.getinfo('AndroidManifest.xml').file_size:
                return False
            with apk.open(lib) as stream:
                header = stream.read(20)
            # ELF64, little-endian, current version, shared object, AArch64.
            return (len(header) == 20 and header[:7] == b'\x7fELF\x02\x01\x01'
                    and header[16:] == b'\x03\x00\xb7\x00')
    except (BadZipFile, KeyError, EOFError):
        return False


def check_build(log):
    # UBT can finish with exit code 0 even after reporting a first-include
    # error. Read both editor and BuildCookRun diagnostics, never echo a line
    # that may include local arguments or signing information.
    problem = re.compile(r'(?:^|[\s:])(?:fatal\s+)?error(?:\s+[a-z]+\d+)?\s*:\s*\S|'
                         r'\b(?:Ensure condition failed|Assertion failed)\b|^\s*Result:\s*Failed\b',
                         re.IGNORECASE)
    with log.open(encoding='utf-8-sig', errors='replace') as stream:
        for line, text in enumerate(stream, 1):
            if problem.search(text):
                sys.exit(f'Build diagnostic. See {log}:{line}')


def check_cook(log):
    # UAT can return success after substituting the default material. Treat a
    # missing shader map as a failed build before reporting a usable archive.
    invalid = re.compile(r'Failed to compile Material\b|Default Material will be used in game|'
                         r"(?:doesn't have a valid|invalid) ShaderMap\b", re.IGNORECASE)
    with log.open(encoding='utf-8-sig', errors='replace') as stream:
        for line, text in enumerate(stream, 1):
            if invalid.search(text):
                sys.exit(f'Material failed to cook. See {log}:{line}')


def verify_archive(root, target):
    if not any(p.is_file() and p.stat().st_size for p in root.rglob('*')):
        sys.exit('BuildCookRun returned without archived files')
    # The archive is a local Development output. Reject key containers even in nested stage folders.
    private = {'.keystore', '.jks', '.key', '.p8', '.p12', '.pfx'}
    if any(p.is_file() and (p.suffix.lower() in private or p.name.lower() == 'key.properties')
           for p in root.rglob('*')):
        sys.exit('Unexpected signing material in archive')
    if target == 'Win64':
        games = list(root.rglob('HonKiem/Binaries/Win64/HonKiem.exe'))
        if len(games) != 1 or not win64_game(games[0]):
            sys.exit('Expected a single HonKiem x64 game executable')
    elif target == 'Android':
        games = [apk for apk in root.rglob('*.apk') if android_game(apk)]
        if len(games) != 1:
            sys.exit('Expected one Development APK with the arm64 UE library')
    elif target == 'Mac':
        games = list(root.rglob('HonKiem.app/Contents/MacOS/HonKiem'))
        if len(games) != 1:
            sys.exit('Expected a single HonKiem.app')
        subprocess.run(['lipo', games[0], '-verify_arch', 'arm64'], check=True)
    if target in ('Win64', 'Mac'):
        packs = root.rglob('HonKiem/Content/Paks/*.pak')
        if not any(p.is_file() and p.stat().st_size for p in packs):
            sys.exit('Missing cooked HonKiem pack')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('target', choices=['Win64', 'Mac', 'Android', 'IOS'])
    parser.add_argument('--engine', default=os.environ.get('UE_ROOT'), help='UE root containing Engine/')
    action = parser.add_mutually_exclusive_group()
    action.add_argument('--editor', action='store_true', help='build the host editor target after VerifySdk')
    action.add_argument('--package', action='store_true', help='also build, cook, stage and archive')
    parser.add_argument('--jobs', type=int, help='limit parallel C++ actions')
    args = parser.parse_args()
    host = platform.system()
    if args.target not in HOSTS.get(host, ()):
        parser.error(f'unsupported host for {args.target}: {host}')
    if args.jobs is not None and args.jobs < 1:
        parser.error('--jobs must be positive')
    if not args.engine:
        parser.error('set UE_ROOT or pass --engine')
    engine = Path(args.engine).resolve() / 'Engine'
    version = engine / 'Build/Build.version'
    scripts = engine / 'Build/BatchFiles'
    uat = scripts / ('RunUAT.bat' if host == 'Windows' else 'RunUAT.sh')
    build = scripts / ('Build.bat' if host == 'Windows' else 'Mac/Build.sh')
    for path in [PROJECT, version, uat] + ([build] if args.package or args.editor else []):
        if not path.is_file():
            parser.error(f'missing {path}')
    info = json.loads(version.read_text(encoding='utf-8-sig'))
    patch = '.'.join(str(info[k]) for k in ('MajorVersion', 'MinorVersion', 'PatchVersion'))
    association = json.loads(PROJECT.read_text(encoding='utf-8-sig'))['EngineAssociation']
    if patch != '5.9.0' or association != '5.9':
        sys.exit(f'HonKiem requires UE 5.9.0. Found engine {patch}, project {association}')
    parent = ROOT / 'artifacts/ue5/u02'
    parent.mkdir(parents=True, exist_ok=True)
    out = Path(tempfile.mkdtemp(dir=parent, prefix=f'{args.target}-{patch}-'))
    print(f'UE {patch} on {host} | logs: {out}', flush=True)
    (out / 'Build.version').write_bytes(version.read_bytes())

    def run(name, *command):
        with (out / (name + '.log')).open('wb') as log:
            result = subprocess.run(command, cwd=ROOT, stdout=log, stderr=subprocess.STDOUT)
        if result.returncode:
            sys.exit(f'{name} exited {result.returncode}. See {out / (name + ".log")}')

    check_config(PROJECT.parent / 'Config')
    project = f'-project={PROJECT}'
    target = f'-platform={args.target}'
    run('turnkey', uat, 'Turnkey', '-command=VerifySdk', target, project, '-utf8output', '-unattended')
    # Turnkey can exit successfully without a valid SDK, e.g. for an absent platform.
    status = re.compile(rf'(?im)^\s*{re.escape(args.target)}: \(Status=(\w+)[,)]')
    sdk = status.findall((out / 'turnkey.log').read_text(encoding='utf-8-sig', errors='replace'))
    if len(sdk) != 1 or sdk[0].lower() != 'valid':
        sys.exit(f'{args.target} SDK unavailable or ambiguous ({sdk}). See {out / "turnkey.log"}')
    if not (args.package or args.editor):
        print(f'{args.target} SDK verified. No build requested.')
        return
    content = PROJECT.parent / 'Content'
    if args.package and (content / 'Generated/PondData/Scene.json').is_file():
        scenery = [
            ('garden', 'PondGarden', ['Data/Garden.json', 'PondBark.uasset', 'PondCrown.uasset']),
            ('grove', 'PondGrove', ['Bamboo.uasset', 'PondShoot.uasset',
                                     'Bamboo/grove/StaticMeshes/bamboo_shoot.uasset',
                                     'Bamboo/grove/StaticMeshes/bamboo_stalk.uasset']),
            ('spring_sounds', 'PondSpringSounds', ['Data/Cues.json', 'HK_bolt.uasset', 'HK_flurry.uasset']),
            ('sky', 'PondSky', ['PondHorizon.uasset']),
            ('mirror', 'PondMirror', ['PondReflection.uasset']),
            ('petals', 'PondPetals', ['Falling.uasset', 'Floating.uasset']),
            ('ribbons', 'PondRibbons', ['BladeRibbon.uasset', 'Data/Hems.json']),
            ('pieces', 'PondPieces', ['Data/Steel.json']),
            ('coils', 'PondCoils', ['Data/Edges.json', 'BladeBrush.uasset', 'BladeCoil.uasset']),
            ('signs', 'PondSigns', ['Pointing.uasset', 'Bell.uasset']),
            ('myriad', 'PondMyriad', ['Data/Steel.json', 'Phantom.uasset', 'SwordLight.uasset',
                                       'Steel/pieces/StaticMeshes/blade_one_piece_0.uasset',
                                       'Steel/pieces/StaticMeshes/blade_one_piece_1.uasset']),
            ('storm', 'PondStorm', ['Warnings.uasset', 'Lightning.uasset']),
            ('digits', 'PondDigits', ['Data/Digits.json', 'Digits.uasset', 'Numbers.uasset']),
            ('forge', 'PondForge', ['OneAtlas.uasset', 'PondGreat.uasset', 'M_Silver.uasset', 'M_Bronze.uasset']),
            ('flame', 'PondFlame', ['Fire.uasset']),
            ('lotus', 'PondLotus', ['Data/Lotus.json', 'GiftSigns.uasset', 'Petal.uasset', 'Seal.uasset', 'Sign.uasset']),
            ('wisp', 'PondWisp', ['Data/Wisp.json', 'Surface/PondShade.uasset']),
        ]
        if args.target in ('Mac', 'Win64'):
            scenery.append(('grade', 'PondGrade', ['PondFilm.uasset']))
            scenery.append(('paper', 'PondPaper', ['PondPainting.uasset']))
        for name, directory, required in scenery:
            path = content / directory
            if not path.exists():
                run(name, sys.executable, f'scripts/ue5/{name}.py', '--engine', str(engine.parent), '--install')
            if not all((path / file).is_file() for file in required):
                sys.exit(f'Incomplete {directory} at {path}')
        ensure_ink(content, engine.parent, run)
    if args.package and args.target == 'Mac':
        run('interface', 'node', 'scripts/ue5/interface.mjs', '--install')
    limit = [f'-MaxParallelActions={args.jobs}'] if args.jobs else []
    run('editor', build, 'HonKiemEditor', HOSTS[host][0], 'Development', project, '-NoHotReload', *limit)
    check_build(out / 'editor.log')
    if args.editor:
        print('Host editor target built. No package requested.')
        return
    extra = ['-cookflavor=ASTC'] if args.target == 'Android' else []
    if limit:
        extra.append('-ubtargs=' + limit[0])
    run('package', uat, 'BuildCookRun', project, target, '-clientconfig=Development',
        '-map=/Engine/Maps/Entry', '-build', '-cook', '-stage', '-pak', '-package',
        '-archive', f'-archivedirectory={out / "archive"}', '-unattended', '-utf8output', *extra)
    check_config(PROJECT.parent / 'Config')
    check_build(out / 'package.log')
    check_cook(out / 'package.log')
    verify_archive(out / 'archive', args.target)
    print('Archive created. Device install and launch still need verification.')


if __name__ == '__main__':
    main()
