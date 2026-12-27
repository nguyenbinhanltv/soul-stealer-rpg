import unittest

import wisp


class WispTests(unittest.TestCase):
    def test_pinned_rig_and_attack(self):
        plan = wisp.recipe()
        actor, = plan['assets']
        self.assertEqual(actor['sha256'], wisp.WISP)
        self.assertEqual(len(actor['joints']), 27)
        self.assertIn('socket_muzzle', actor['joints'])
        self.assertIn('socket_core', actor['joints'])
        self.assertEqual(sum(round(t * 60) + 1 for t in actor['clips'].values()), 437)
        self.assertEqual(round(actor['clips']['bolt_windup'] * 60), 48)
        self.assertEqual(round(actor['clips']['bolt'] * 60), 18)

    def test_paper_and_body(self):
        plan = wisp.recipe()
        glow = plan['surfaces']['M_Glow']
        self.assertEqual(glow['parent'], 'PondShade')
        self.assertEqual(glow['params']['Fire'], 1)
        self.assertEqual(glow['params']['Rim'], 0)
        self.assertAlmostEqual(plan['surfaces']['M_Cloth']['params']['Rim'], .88, delta=.003)
        self.assertAlmostEqual(plan['span'][0] + plan['span'][1], 156.28662109375)
