import unittest

from mac_pond import launch


class PondLaunchTests(unittest.TestCase):
    def test_interactive_game(self):
        args = launch('play')
        self.assertFalse(any(arg.startswith('-HonKiem') for arg in args))
        for switch in ['-NoSound', '-UseNullAudioBackend', '-Unattended']:
            self.assertNotIn(switch, args)
        with self.assertRaises(ValueError):
            launch('benchmark')

    def test_scale_only_changes_3d_on_short_diagnostics(self):
        normal = launch('smoke')
        self.assertEqual(launch('smoke', 80),
                         [a.replace('r.ScreenPercentage 100', 'r.ScreenPercentage 80') for a in normal])
        self.assertEqual(normal, launch('smoke'))
        for mode in ['play', 'measure', 'capture']:
            with self.assertRaises(ValueError):
                launch(mode, 80)
        with self.assertRaises(ValueError):
            launch('smoke', 75)

    def test_diagnostics_are_opt_in(self):
        for mode in ['play', 'capture', 'measure', 'smoke']:
            args = launch(mode)
            self.assertEqual('-HonKiemSmoke' in args, mode == 'smoke')
            self.assertEqual('-HonKiemBenchmark' in args, mode in ('smoke', 'measure'))
            self.assertEqual('-UseNullAudioBackend' in args, mode in ('smoke', 'measure'))
            for key in ['RoundCapture', 'MeasureInk', 'MeasureStroke', 'MeasureColor', 'MeasureLive']:
                self.assertEqual('-HonKiem' + key in args, mode == 'capture')

    def test_native_resolution_and_pacing(self):
        initial = launch('play')
        for mode in ['measure', 'smoke', 'capture', 'play']:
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
