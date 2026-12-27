"""Play or measure a locally built Mac Development archive of the pond."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile

from workload import summarize

# Tested on the M4. These switches only affect the launched process.
PROFILE = [
    'r.ScreenPercentage 100', 'r.SecondaryScreenPercentage.GameViewport 100',
    'r.DynamicRes.OperationMode 0', 'r.TSR.History.ScreenPercentage 100',
    'r.SSR.Quality 0', 'r.AmbientOcclusionLevels 0', 'r.Shadow.MaxResolution 1024',
    'r.Shadow.CSM.MaxCascades 1', 'r.DepthOfFieldQuality 0', 'r.LensFlareQuality 0',
    'r.VolumetricFog 0', 'r.AntiAliasingMethod 1', 'r.FXAA.Quality 3',
    'r.Shadow.DistanceScale 0.6', 'r.TranslucencyLightingVolume.Dim 16', 'r.ContactShadows 0',
    'r.LightShaftQuality 0', 'r.Shadow.MaxCSMResolution 1024', 'r.ShadowQuality 3',
    'r.TranslucencyLightingVolume.Blur 0', 'r.BloomQuality 2', 'r.MaxAnisotropy 4',
]


def digest_file(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def launch(mode, screen=100):
    if screen != 100 and (screen != 80 or mode != 'smoke'):
        raise ValueError('80% scale is only available for short diagnostics')
    args = ['-windowed', '-NoSplash', '-NoP4']
    profile = [f'r.ScreenPercentage {screen}' if item.startswith('r.ScreenPercentage ') else item
               for item in PROFILE]
    if mode in ('measure', 'smoke'):
        args.extend(['-NoBorder', '-ForceRes', '-ResX=1920', '-ResY=1080', '-Unattended', '-AudioMixer',
                     '-UseNullAudioBackend', '-HonKiemBenchmark', '-stdout', '-FullStdOutLogOutput'])
        profile.extend(['r.VSync 0', 't.MaxFPS 0'])
        if mode == 'smoke':
            args.append('-HonKiemSmoke')
    else:
        args.extend(['-ResX=1280', '-ResY=720'])
        profile.extend(['r.VSync 1', 't.MaxFPS 60'])
        if mode == 'capture':
            args.extend(['-Unattended', '-NoSound', '-HonKiemRoundCapture', '-HonKiemMeasureInk',
                         '-HonKiemMeasureStroke', '-HonKiemMeasureColor', '-HonKiemMeasureLive',
                         '-stdout', '-FullStdOutLogOutput'])
        elif mode == 'mix':
            args.extend(['-Unattended', '-AudioMixer', '-UseNullAudioBackend', '-HonKiemRoundCapture',
                         '-HonKiemMeasureAudio', '-stdout', '-FullStdOutLogOutput'])
        elif mode in ('wave', 'second', 'ordeal', 'counter'):
            args.extend(['-Unattended', '-NoSound', '-HonKiemWaveCapture', '-stdout', '-FullStdOutLogOutput'])
            if mode == 'second':
                args.append('-HonKiemSecondWave')
            if mode == 'ordeal':
                args.extend(['-HonKiemOrdeal', '-HonKiemMeasureStorm', '-HonKiemMeasureParry'])
            if mode == 'counter':
                args.append('-HonKiemCounterTape')
        elif mode != 'play':
            raise ValueError('unknown mode')
    return args + ['-ExecCmds=' + ','.join(profile)]


def run(root, mode, diagnostics, screen=100):
    if sys.platform != 'darwin':
        raise SystemExit('Requires the Mac archive and macOS')
    app = root / 'archive/HonKiem.app'
    binary = app / 'Contents/MacOS/HonKiem'
    if not binary.is_file():
        raise SystemExit('Pass the output folder from package.py Mac --package')
    subprocess.run(['codesign', '--verify', '--deep', '--strict', str(app)], check=True)
    args = launch(mode, screen)
    if mode == 'play':
        subprocess.run([binary, *args], cwd=root, check=True)
        return
    if mode in ('wave', 'second', 'ordeal', 'counter'):
        from check_wave import stage
        stage(diagnostics)
    dest = Path(tempfile.mkdtemp(dir=root, prefix=mode + '-'))
    print('Output', dest, flush=True)
    start = datetime.now(timezone.utc).isoformat()
    digest = digest_file(binary)
    (dest / 'run.json').write_text(json.dumps({'binary': digest, 'start': start,
        'mode': mode, 'args': args}, indent=2) + '\n', encoding='utf-8')
    log = dest / 'pond.stdout'
    with log.open('xb') as output:
        subprocess.run([binary, *args, '-abslog=' + str(dest / 'run.log')], cwd=root,
                       stdout=output, stderr=subprocess.STDOUT, check=True)
    data = log.read_text(encoding='utf-8', errors='replace')
    if mode == 'mix':
        import os
        import shutil
        pnpm = shutil.which('pnpm')
        if not pnpm:
            raise SystemExit('Install pnpm to compare mixer output with web events')
        subprocess.run([pnpm, 'exec', 'vitest', 'run', '--reporter', 'verbose',
                        '--config', 'scripts/ue5/native/vitest.config.mjs', 'scripts/ue5/native/mix.check.mjs'],
                       cwd=Path(__file__).resolve().parents[2], check=True,
                       env=dict(os.environ, HK_MIX_LOG=str(log.resolve())))
        return
    if mode == 'capture':
        from check_pond import verify
        print(verify(data))
        return
    if mode in ('wave', 'second', 'ordeal', 'counter'):
        from check_wave import verify as verify_wave, verify_storm, verify_parry
        report = verify_wave(data, metal=True, second=mode == 'second', ordeal=mode == 'ordeal', counter=mode == 'counter')
        if mode == 'ordeal':
            report['storm'] = verify_storm(data)
            report['parry'] = verify_parry(data)
        (dest / 'report.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
        print(report)
        return
    result = summarize(data, diagnostics)
    if (result['smoke_only'] != (mode == 'smoke') or result['rhi'] != 'Metal' or
            result['viewport'] != [1920, 1080] or result['settings'] !=
            dict(screen_pct=screen, secondary_pct=100, dynamic=0, fps_cap=0, vsync=0)):
        raise ValueError('unexpected duration, resolution, backend or pacing')
    text = json.dumps(result, indent=2, allow_nan=False)
    (dest / 'report.json').write_text(text + '\n', encoding='utf-8')
    print(text)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root', type=Path)
    parser.add_argument('--mode', default='play', choices=['play', 'mix', 'wave', 'second', 'ordeal', 'counter', 'capture', 'smoke', 'measure'])
    parser.add_argument('--diagnostics', type=Path, help='Path to HonKiem/Saved/Diagnostics')
    parser.add_argument('--screen', type=int, choices=[80, 100], default=100,
                        help='3D scale in percent. 80 is restricted to smoke runs.')
    args = parser.parse_args()
    if args.screen != 100 and args.mode != 'smoke':
        parser.error('use --mode smoke to test the 80% scale')
    if args.mode in ('measure', 'smoke', 'wave', 'second', 'ordeal', 'counter') and not args.diagnostics:
        parser.error('pass --diagnostics for the reference tape or workload CSV')
    run(args.root.resolve(), args.mode, args.diagnostics, args.screen)
