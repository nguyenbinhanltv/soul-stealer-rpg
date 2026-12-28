import json
from pathlib import Path
import tempfile
import unittest

from check_interface import check, check_report
from check_layout import REVISION, SCREENS, compare, measure


class LayoutTests(unittest.TestCase):
    def setUp(self):
        self.button = dict(tag='BUTTON', name='Infinite Tower\nEnter', classes='action',
                           font='"Hon Kiem Text", system-ui, sans-serif',
                           size='18px', color='rgb(45, 42, 44)', rect=[30, 20, 170, 60])
        self.view = dict(size=[1280, 720], buttons=[self.button])

    def test_reference_must_use_the_same_engine_and_revision(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            p = folder / 'layout.json'
            src = dict(ref=REVISION, renderer='WKWebView', agent='AppleWebKit/605.1.15',
                       screens={key: self.view for key in SCREENS})
            for key in SCREENS:
                (folder / f'Pond{key.title()}.json').write_text(json.dumps(self.view))
            p.write_text(json.dumps(src))
            self.assertEqual(list(measure(p, folder)), list(SCREENS))
            for change in [dict(ref='old'), dict(renderer='chromium'), dict(agent='')]:
                with self.subTest(change=change), self.assertRaises(ValueError):
                    p.write_text(json.dumps({**src, **change}))
                    measure(p, folder)

    def test_css_pixels_and_font_serialization(self):
        row = dict(self.button, font='Hon Kiem Text, system-ui, sans-serif', name='Infinite Tower Enter',
                   rect=[30.5, 20, 169, 60])
        result = compare(self.view, dict(self.view, buttons=[row]))
        self.assertEqual(result, dict(elements=1, maximum_css_px=1., differences=[]))

    def test_renamed_restyled_or_displaced_buttons_are_reported(self):
        for change in [dict(name='Infinite Tower'), dict(tag='A'), dict(font='Georgia'), dict(size='17px'),
                       dict(classes='inactive'), dict(color='black'), dict(rect=[30, 21.01, 170, 60])]:
            with self.subTest(change=change):
                row = dict(self.button, **change)
                self.assertEqual(len(compare(self.view, dict(self.view, buttons=[row]))['differences']), 1)

    def test_probe_rejects_engine_errors_even_after_a_normal_exit(self):
        for error in ['LogSlate: Error: attach', 'Ensure condition failed', 'Assertion failed', 'LogTemp: Fatal:']:
            with self.subTest(error=error), self.assertRaisesRegex(ValueError, 'exit cleanly'):
                check(error + '\nLogExit: Exiting.')

    def test_practice_report_matches_native_clock_and_one_manual_press(self):
        name = 'hon-kiem-benchmark-' + 'A' * 32 + '.json'
        log = 'Pond UI export ' + name
        data = dict(build='UE 5.9.0', rules='89316244f358ac4d', seed=321, intervalsMs=[10, 30],
                    summary=dict(frames=2, fps=50, hits=0), actions=[dict(tick=12, event='Slash requested')],
                    setup=dict(wave=1, blade='standard', safe=True, biome='spring'))
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            path = folder / name
            path.write_text(json.dumps(data))
            self.assertIn('2 practice intervals', check_report(log, folder))
            for change in [dict(intervalsMs=[10, 31]), dict(intervalsMs=[0, 40]), dict(intervalsMs=[10]),
                           dict(seed=12345), dict(setup={}), dict(actions=data['actions'] * 2),
                           dict(rules='old'), dict(extra=1)]:
                path.write_text(json.dumps({**data, **change}))
                with self.subTest(change=change), self.assertRaises(ValueError):
                    check_report(log, folder)

    def test_missing_or_invalid_measurement_fails(self):
        for change in [dict(size=[2560, 1440]), dict(buttons=[]),
                       dict(buttons=[dict(self.button, rect=[30, 20, float('nan'), 60])])]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                compare(self.view, dict(self.view, **change))
