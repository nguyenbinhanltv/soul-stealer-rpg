import tempfile
from pathlib import Path
import unittest

from check_wave import RANGED, stage, verify

from mac_pond import launch


class PondLaunchTests(unittest.TestCase):
    def test_interactive_game(self):
        args = launch('play')
        self.assertFalse(any(arg.startswith('-HonKiem') for arg in args))
        for switch in ['-NoSound', '-UseNullAudioBackend', '-Unattended']:
            self.assertNotIn(switch, args)
        with self.assertRaises(ValueError):
            launch('benchmark')

    def test_59_translucency_console_variables(self):
        for mode in ('play', 'mix', 'capture', 'wave', 'second', 'ordeal', 'counter', 'smoke', 'measure'):
            with self.subTest(mode=mode):
                profile = ' '.join(launch(mode))
                self.assertIn('r.TranslucencyLightingVolume.Dim 16', profile)
                self.assertIn('r.TranslucencyLightingVolume.Blur 0', profile)
                self.assertNotIn('r.TranslucencyLightingVolumeDim', profile)
                self.assertNotIn('r.TranslucencyVolumeBlur', profile)

    def test_mixer_has_audio_without_device_output(self):
        args = launch('mix')
        for flag in ['-AudioMixer', '-UseNullAudioBackend', '-HonKiemRoundCapture', '-HonKiemMeasureAudio']:
            self.assertIn(flag, args)
        for flag in ['-NoSound', '-HonKiemWaveCapture', '-HonKiemBenchmark']:
            self.assertNotIn(flag, args)
        with self.assertRaises(ValueError):
            launch('mix', 80)

    def test_counter_rehearsal(self):
        self.assertIn('-HonKiemCounterTape', launch('counter'))
        self.assertNotIn('-HonKiemCounterTape', launch('wave'))
        log = ('Pond counter 353 foe 8 side 1 x 0.119550067 z 0.804910874 facing 0.147447919\n'
               'Pond clash 353 side 1 vertices 16\nPond clash 365 side 1 vertices 12\n'
               'Pond clash 368 side 1 vertices 8\nPond clash 371 side 1 vertices 4\n'
               'Pond counter 398 foe 11 side 0 x -0.926575303 z 0.065980341 facing -1.199105977\n'
               'Pond clash 398 side 0 vertices 16\nPond clash 410 side 0 vertices 12\n'
               'Pond clash 413 side 0 vertices 8\nPond clash 416 side 0 vertices 4\n'
               'Pond counter trial 420 passed 1')
        self.assertEqual(verify(log, counter=True)['contacts'], 2)
        for bad in [log * 2, log.replace('353', '352'), log.replace('side 1', 'side 0'),
                    log.replace('0.804910874', '0.704910874'), log.replace('vertices 16', 'vertices 24'),
                    log.replace('vertices 12', 'vertices 8'), log.replace('398 side 0', '398 side 2'),
                    log.replace('371', '377'), log.replace('passed 1', 'passed 0')]:
            with self.subTest(log=bad), self.assertRaises(ValueError):
                verify(bad, counter=True)

    def test_wave_log(self):
        metal = 'LogMetal: Display:       Device ID: 123\n'
        row = ('[0]LogTemp: Display: Pond wave tick 1059 kills 32 points 345 hp 123 souls 35 '
               'fan 4 rng 3730415965 draws 532 poses 12 passed 1\n')
        self.assertEqual(verify(metal + row, metal=True)['poses'], 12)
        self.assertEqual(verify(row)['tick'], 1059)
        for bad in (row, metal, metal + row * 2, metal + row.replace('1059', '1060'),
                    metal + row.replace('passed 1', 'passed 0'), metal + row + 'LogTemp: Error: invalid'):
            with self.assertRaises(ValueError):
                verify(bad, metal=True)

    def test_full_tape_and_changed_input_are_distinct(self):
        beats = ('109 waveStart', '1059 waveClear', '1296 waveStart', '1956 intentReady',
                 '2615 waveClear', '2615 ordeal', '2839 skyfall', '2945 skyfall', '3102 skyfall',
                 '3102 ordealPassed', '3487 waveStart')
        log = ''.join(f'LogTemp: Display: Pond milestone {b}\n' for b in beats)
        log += ('LogTemp: Display: Pond full ordinary tick 3600 wave 3 kills 77 points 885 hp 130.00 '
                'souls 97 fan 4 rng 664569306 draws 1405 dealt 5603 taken 23 passed 1\n')
        self.assertEqual(verify(log, full=True)['tick'], 3600)
        for bad in (log * 2, log.replace('2945', '2946'), log.replace('1405', '1406'), log.replace('taken 23', 'taken 24')):
            with self.assertRaises(ValueError):
                verify(bad, full=True)
        with self.assertRaises(ValueError):
            verify(log, call=True)

    def test_local_ordeal_finishes_after_the_clouds_clear(self):
        args = launch('ordeal')
        for switch in ('-HonKiemWaveCapture', '-HonKiemOrdeal', '-HonKiemMeasureStorm'):
            self.assertIn(switch, args)
        self.assertNotIn('-HonKiemSecondWave', args)
        self.assertNotIn('-HonKiemOrdeal', launch('second'))
        beats = ('109 waveStart', '1059 waveClear', '1296 waveStart', '1956 intentReady',
                 '2615 waveClear', '2615 ordeal', '2839 skyfall', '2945 skyfall', '3102 skyfall',
                 '3102 ordealPassed')
        log = ''.join(f'LogTemp: Display: Pond milestone {b}\n' for b in beats)
        log += ('LogTemp: Display: Pond full ordeal tick 3307 wave 3 kills 71 points 815 hp 130.00 '
                'souls 97 fan 4 rng 743663103 draws 1262 dealt 5079 taken 23 passed 1\n')
        self.assertEqual(verify(log, ordeal=True)['tick'], 3307)
        for invalid in [log.replace('3307', '3306'), log.replace('3102 ordealPassed', '3101 ordealPassed'),
                        log.replace('hp 130.00', 'hp 0.00'), log + 'LogTemp: Display: Pond milestone 3487 waveStart\n']:
            with self.assertRaises(ValueError):
                verify(invalid, ordeal=True)
        with self.assertRaises(ValueError):
            verify(log, ordeal=True, full=True)

    def test_three_bolts_require_both_timings_and_charge(self):
        beats = ('109 waveStart', '1059 waveClear', '1296 waveStart', '1956 intentReady',
                 '2615 waveClear', '2615 ordeal', '2839 boltCaught', '2945 boltCaught', '3102 boltCaught',
                 '3102 ordealPassed', '3415 waveStart')
        log = ''.join(f'LogTemp: Display: Pond milestone {b}\n' for b in beats)
        log += ('LogTemp: Display: Pond laden 11\n'
                'LogTemp: Display: Pond full bear tick 3600 wave 3 kills 77 points 885 hp 136.00 '
                'souls 97 fan 4 rng 160616030 draws 1393 dealt 5603 taken 11 passed 1\n')
        self.assertEqual(verify(log, bear=True)['hp'], 136)
        for invalid in [log.replace('laden 11', 'laden 12'), log.replace('boltCaught', 'skyfall', 1),
                        log.replace('3102 boltCaught', '3101 boltCaught'), log.replace('3415', '3487')]:
            with self.assertRaises(ValueError):
                verify(invalid, bear=True)
        with self.assertRaises(ValueError):
            verify(log, call=True, bear=True)

    def test_second_wave_requires_timing_rigs_and_result(self):
        rows = ''.join('[0]LogTemp: Display: Pond ranged ' + event + '\n' for event in RANGED)
        result = ('[0]LogTemp: Display: Pond wave tick 2615 kills 71 points 815 hp 129.5 souls 90 '
                  'fan 4 rng 1375498773 draws 1260 wisps 2 passed 1\n')
        petals = '[0]LogTemp: Display: Pond lotus vertices 4347 indices 19872 seals 12 signs 12 sockets 1\n'
        fire = ('LogTemp: Display: Pond fire tick 1749 out 1 returned 0 vertices 6 ground 4\n'
                'LogTemp: Display: Pond fire tick 1762 out 0 returned 1 vertices 6 ground 4\n'
                'LogTemp: Display: Pond fire tick 2417 out 2 returned 0 vertices 12 ground 8\n')
        log = petals + fire + rows + result
        self.assertEqual(verify(log, second=True)['ranged'], 13)
        with self.assertRaises(ValueError):
            verify(log)
        for bad in (rows, result, rows + result, log + result, rows + log, log + petals,
                    log.replace('vertices 6', 'vertices 5'), log.replace('returned 1', 'returned 0'),
                    log.replace('4347', '4346'), log.replace('sockets 1', 'sockets 0'), log.replace('1737', '1738'),
                    log.replace('rig 1', 'rig 0', 1), log.replace('129.5', '129'),
                    log.replace('wisps 2', 'wisps 1'), log.replace('deflect', 'hit'),
                    log.replace('foe 213', 'foe 148'), log.replace('passed 1', 'passed 0')):
            with self.assertRaises(ValueError):
                verify(bad, second=True)

    def test_wave_tape_preserves_existing_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            tape = stage(Path(tmp))
            self.assertEqual(tape.stat().st_size, 7269)
            self.assertEqual(stage(Path(tmp)), tape)
            tape.write_bytes(b'local')
            with self.assertRaises(ValueError):
                stage(Path(tmp))
            self.assertEqual(tape.read_bytes(), b'local')

    def test_scale_only_changes_3d_on_short_diagnostics(self):
        normal = launch('smoke')
        self.assertEqual(launch('smoke', 80),
                         [a.replace('r.ScreenPercentage 100', 'r.ScreenPercentage 80') for a in normal])
        self.assertEqual(normal, launch('smoke'))
        for mode in ['play', 'measure', 'capture', 'wave']:
            with self.assertRaises(ValueError):
                launch(mode, 80)
        with self.assertRaises(ValueError):
            launch('smoke', 75)

    def test_diagnostics_are_opt_in(self):
        for mode in ['play', 'wave', 'second', 'capture', 'measure', 'smoke']:
            args = launch(mode)
            self.assertEqual('-HonKiemWaveCapture' in args, mode in ('wave', 'second'))
            self.assertEqual('-HonKiemSecondWave' in args, mode == 'second')
            self.assertEqual('-HonKiemSmoke' in args, mode == 'smoke')
            self.assertEqual('-HonKiemBenchmark' in args, mode in ('smoke', 'measure'))
            self.assertEqual('-UseNullAudioBackend' in args, mode in ('smoke', 'measure'))
            for key in ['RoundCapture', 'MeasureInk', 'MeasureStroke', 'MeasureColor', 'MeasureLive']:
                self.assertEqual('-HonKiem' + key in args, mode == 'capture')

    def test_native_resolution_and_pacing(self):
        initial = launch('play')
        for mode in ['measure', 'smoke', 'wave', 'second', 'capture', 'play']:
            measured = mode in ('measure', 'smoke')
            args = launch(mode)
            self.assertEqual('-NoBorder' in args, measured)
            self.assertIn('-ResX=1920' if measured else '-ResX=1280', args)
            self.assertIn('-ResY=1080' if measured else '-ResY=720', args)
            commands, = [arg.split('=', 1)[1] for arg in args if arg.startswith('-ExecCmds=')]
            settings = dict(item.split() for item in commands.split(','))
            self.assertEqual(len(settings), len(commands.split(',')))
            self.assertEqual(settings['r.ScreenPercentage'], '100')
            self.assertEqual(settings['r.SecondaryScreenPercentage.GameViewport'], '100')
            self.assertEqual(settings['r.DynamicRes.OperationMode'], '0')
            self.assertEqual(settings['t.MaxFPS'], '0' if measured else '60')
            self.assertEqual(settings['r.VSync'], '0' if measured else '1')
        self.assertEqual(initial, launch('play'))


if __name__ == '__main__':
    unittest.main()
