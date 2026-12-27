import unittest

from check_wave import CHARGES, PARRY_SPANS, STORM, verify_parry, verify_storm


def trace(bear=False):
    lines = []
    for owner, start, hit, size in STORM:
        for tick in range(start, hit + 11):
            fill = min(1., (tick - start) / (hit - start))
            snap = max(.001, (tick - hit) / 10.2) if tick >= hit else 0.
            line = (f'Pond circle {tick} id {owner} radius {size} fill {fill:.6f} snap {snap:.6f} '
                    'presence 1.000000 pattern 0 yellow 0')
            lines.extend([line] * (3 if tick == hit else 1))
        if not bear:
            for tick in range(hit, hit + 25):
                lines.append(f'Pond lightning {tick} links 15 vertices 60 laden 0')
    if bear:
        for tick, n in (*CHARGES, (3600, 11)):
            lines.append(f'Pond lightning {tick} links 18 vertices 72 laden {n}')
    return '\n'.join(lines)


class StormTests(unittest.TestCase):
    def test_parry_view_tracks_all_windows_and_does_not_count_frozen_frames_twice(self):
        lines = []
        for first, last, owner, star in PARRY_SPANS:
            for tick in range(first, last + 1):
                bright = bool(star and tick >= star)
                lines.append(f'Pond parry {tick} id {owner} left {0.2 if bright else 0.4} vertices {8 if bright else 4}')
        log = '\n'.join([lines[0], *lines])
        self.assertEqual(verify_parry(log), dict(ticks=206, stars=110))
        for change in [log.replace('vertices 8', 'vertices 4', 1), log.replace('id -1', 'id 11', 1),
                       log.replace('left 0.2', 'left 0.4', 1), log.replace(lines[-1], ''), log + '\n' + lines[0]]:
            with self.assertRaises(ValueError):
                verify_parry(change)

    def test_three_impacts_and_frozen_display_frames(self):
        self.assertEqual(verify_storm(trace()), dict(circles=3, lightning_ticks=75, peak_links=15))
        self.assertEqual(verify_storm(trace(True), True)['peak_links'], 18)

    def test_no_missing_frames_or_extra_geometry(self):
        for old, new in [('2838 id', '2839 id'), ('radius 4.8', 'radius 1.9'), ('fill 1.', 'fill 0.'),
                         ('snap 0.001000', 'snap 0.000000'), ('presence 1.', 'presence nan'),
                         ('pattern 0', 'pattern 1'), ('yellow 0', 'yellow 1'),
                         ('vertices 60', 'vertices 61'), ('lightning 2840', 'lightning 2839'),
                         ('lightning 2839', 'lightning 2837'), ('laden 0', 'laden 4')]:
            with self.subTest(old=old), self.assertRaises(ValueError):
                verify_storm(trace().replace(old, new, 1))

    def test_charge_and_discharge_at_the_recorded_ticks(self):
        log = trace(True)
        for old, new in [('laden 16', 'laden 8'), ('3549', '3550'), ('3600', '3599'),
                         ('links 18 vertices 72', 'links 15 vertices 60')]:
            with self.subTest(old=old), self.assertRaises(ValueError):
                verify_storm(log.replace(old, new, 1), True)
        with self.assertRaises(ValueError):
            verify_storm(log)
        with self.assertRaises(ValueError):
            verify_storm(trace(), True)
