"""Build the portable simulation probes, never an Unreal package."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
SIM = ROOT / 'unreal/HonKiem/Source/HonKiem/Sim'
TESTS = ROOT / 'scripts/ue5/native'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--android', action='store_true', help='cross-link arm64 on Linux, no device run')
    args = parser.parse_args()
    out = ROOT / 'artifacts/ue5/native' / ('android' if args.android else sys.platform)
    out.mkdir(parents=True, exist_ok=True)
    windows = sys.platform == 'win32'
    if args.android:
        ndk = os.environ.get('ANDROID_NDK_HOME') or os.environ.get('ANDROID_NDK_LATEST_HOME')
        if not ndk or sys.platform != 'linux':
            parser.error('expected the Linux Android NDK in ANDROID_NDK_HOME')
        tools = Path(ndk) / 'toolchains/llvm/prebuilt/linux-x86_64/bin'
        compiler = str(tools / 'aarch64-linux-android26-clang++')
    else:
        compiler = os.environ.get('CXX', 'cl' if windows else 'clang++')
    if not windows:
        subprocess.run([compiler, '--version'], check=True)
    for test in sorted(TESTS.glob('*.cpp')):
        binary = out / (test.stem + ('.exe' if windows else ''))
        sources = [str(test), *map(str, sorted(SIM.glob('*.cpp')))]
        if windows:
            command = [compiler, '/std:c++20', '/O2', '/fp:strict', '/EHsc', '/W4', '/WX',
                       '/utf-8', '/I' + str(SIM), *sources, '/Fe:' + str(binary)]
        else:
            command = [compiler, '-std=c++20', '-O2', '-fno-fast-math', '-ffp-contract=off',
                       '-Wall', '-Wextra', '-Werror', '-I', str(SIM), *sources, '-o', str(binary)]
        subprocess.run(command, check=True, cwd=out)
        if args.android:
            subprocess.run([tools / 'llvm-readelf', '-h', binary], check=True)
    if not args.android:
        pnpm = shutil.which('pnpm')
        if not pnpm:
            parser.error('pnpm is required for the reference tests')
        subprocess.run([pnpm, 'exec', 'vitest', 'run', '--config', 'scripts/ue5/native/vitest.config.mjs',
                        '--reporter=verbose'], env={**os.environ, 'HK_NATIVE_DIR': str(out)}, cwd=ROOT, check=True)


if __name__ == '__main__':
    main()
