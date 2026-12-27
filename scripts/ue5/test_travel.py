import unittest

from check_travel import verify


class TravelLogTests(unittest.TestCase):
    def setUp(self):
        self.log = ''.join(f'Pond travel ready {n} wait 0.30 size 1280x720\n'
                           f'Pond travel settled {n} tick 268 process {1000 if n == 5 else 1050}\n'
                           for n in range(21)) + 'Pond travel complete\n'

    def test_initial_map_is_not_a_reload(self):
        data = verify(self.log)
        self.assertEqual(len(data['reload_s']), 20)
        self.assertEqual(data['process_change_pct'], 5)
        self.assertFalse(data['over_budget'])
        self.assertTrue(verify(self.log.replace('1050', '1051'))['over_budget'])

    def test_incomplete_or_inconsistent_run(self):
        for log in [self.log + 'TravelFailure', self.log + self.log, self.log.replace('complete', 'pending'),
                    self.log.replace('ready 6 ', 'ready 7 '), self.log.replace('1280', '1024', 1),
                    self.log.replace('tick 268', 'tick 1178'), self.log.replace('1000', '0')]:
            with self.subTest(), self.assertRaises(ValueError):
                verify(log)
