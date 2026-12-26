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
    if info['MajorVersion'] != 5:
        parser.error('expected UE5')
    patch = '.'.join(str(info[k]) for k in ('MajorVersion', 'MinorVersion', 'PatchVersion'))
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
    limit = [f'-MaxParallelActions={args.jobs}'] if args.jobs else []
    run('editor', build, 'HonKiemEditor', HOSTS[host][0], 'Development', project, '-NoHotReload', *limit)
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
    if not any(p.is_file() for p in (out / 'archive').rglob('*')):
        sys.exit('BuildCookRun returned without archived files')
    print('Archive created. Device install and launch still need verification.')


if __name__ == '__main__':
    main()
