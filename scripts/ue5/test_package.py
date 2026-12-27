"""Exercise the launcher in isolation. These tests never invoke Unreal."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import package


class LauncherTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix='hk u02 ')
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        (self.root / 'HonKiem.uproject').write_text(json.dumps(dict(EngineAssociation='5.9')))
        engine = self.root / 'Engine/Build'
        (engine / 'BatchFiles/Mac').mkdir(parents=True)
        (engine / 'Build.version').write_text(json.dumps(dict(MajorVersion=5, MinorVersion=9, PatchVersion=0)))
        for file in ['RunUAT.sh', 'Mac/Build.sh', 'RunUAT.bat', 'Build.bat']:
            (engine / 'BatchFiles' / file).touch()

    def invoke(self, host, target, *options, code=0, report=None, build_log=None):
        args = ['package.py', target, '--engine', str(self.root), *options]
        with patch.object(package, 'ROOT', self.root), patch.object(sys, 'argv', args), \
                patch.object(package, 'PROJECT', self.root / 'HonKiem.uproject'), \
                patch('platform.system', return_value=host), patch('subprocess.run') as run:
            self.run_command = run
            def result(command, cwd, stdout, stderr):
                if 'Turnkey' in command:
                    line = report if report is not None else f'  {target}: (Status=Valid, Flags="test")'
                    stdout.write(line.encode())
                elif build_log and 'HonKiemEditor' in command:
                    stdout.write(build_log.encode())
                return subprocess.CompletedProcess(command, code)

            run.side_effect = result
            package.main()

    def test_zero_exit_does_not_hide_ubt_diagnostics(self):
        for line in ['PondParry.cpp(1): error: Expected PondParry.h to be first header included.',
                     'C:/Project/Pond.cpp(10,3): error C2065: unknown identifier',
                     'Source.cpp:15:2: fatal error: file missing', 'LogTemp: Error: bad input',
                     'Ensure condition failed: indicator', 'Assertion failed: indicator', 'Result: Failed (Other)']:
            with self.subTest(line=line), self.assertRaisesRegex(SystemExit, r'editor\.log:2') as error:
                self.invoke('Darwin', 'Mac', '--editor', build_log='Build\n' + line + '\nResult: Succeeded\n')
            self.assertNotIn(line, str(error.exception))
        self.invoke('Darwin', 'Mac', '--editor', build_log='Success - 0 error(s), 0 warning(s)\nResult: Succeeded\n')

    def test_shader_fallback_rejects_successful_cook(self):
        log = self.root / 'package.log'
        for problem in ['Failed to compile Material /Game/PondGrove/Bamboo.Bamboo',
                        'Default Material will be used in game.',
                        "Cooking a material resource that doesn't have a valid ShaderMap!",
                        'Loading a material resource None with an invalid ShaderMap!']:
            with self.subTest(problem=problem):
                log.write_text(f'LogShaderCompilers: Warning: {problem}\nBUILD SUCCESSFUL\n')
                with self.assertRaisesRegex(SystemExit, 'package.log:1'):
                    package.check_cook(log)
        log.write_text('Missing cached shadermap for /Game/PondGrove/Bamboo, compiling.\nBUILD SUCCESSFUL\n')
        package.check_cook(log)

    def test_previous_engine_cannot_modify_the_migrated_project(self):
        (self.root / 'Engine/Build/Build.version').write_text(json.dumps(dict(MajorVersion=5, MinorVersion=6, PatchVersion=1)))
        with self.assertRaisesRegex(SystemExit, 'requires UE 5.9.0'):
            self.invoke('Darwin', 'Mac', '--package')
        self.run_command.assert_not_called()

    def test_previous_association_blocks_build(self):
        (self.root / 'HonKiem.uproject').write_text(json.dumps(dict(EngineAssociation='5.6')))
        with self.assertRaisesRegex(SystemExit, 'project 5.6'):
            self.invoke('Windows', 'Win64', '--editor')
        self.run_command.assert_not_called()

    def test_verify_only(self):
        self.invoke('Darwin', 'Mac')
        self.run_command.assert_called_once()
        args = self.run_command.call_args.args[0]
        self.assertIn('-command=VerifySdk', args)
        self.assertNotIn('-UpdateIfNeeded', args)

    def test_turnkey_failure_prevents_build(self):
        with self.assertRaisesRegex(SystemExit, 'turnkey exited 7'):
            self.invoke('Windows', 'Win64', '--package', code=7)
        self.run_command.assert_called_once()

    def test_successful_exit_requires_one_valid_target(self):
        for report in ['', 'IOS: (Status=Valid)', 'Mac: (Status=Invalid)', 'Mac@Test: (Status=Valid)',
                       'Mac: (Status=Valid)\nMac: (Status=Invalid)']:
            with self.subTest(report=report), self.assertRaisesRegex(SystemExit, 'Mac SDK unavailable'):
                self.invoke('Darwin', 'Mac', '--package', report=report)
            self.run_command.assert_called_once()

    def test_generated_credentials_rejected_without_logging_values(self):
        cfg = self.root / 'DefaultEngine.ini'
        cfg.write_text('[Local]\nSecurityToken=\nbEnablePlugin=False\n')
        package.check_config(self.root)
        for prop in ('SecurityToken', 'KeyStorePassword', 'KeyPassword', 'SigningPrivateExponent', 'EncryptionKey'):
            cfg.write_text(f'[Local]\n{prop}=fixture-value\n')
            with self.assertRaisesRegex(SystemExit, 'Local credentials') as exc:
                package.check_config(self.root)
            self.assertNotIn('fixture-value', str(exc.exception))

    def test_missing_or_partial_scenery_never_reaches_cook(self):
        content = self.root / 'Content'
        data = content / 'Generated/PondData'
        data.mkdir(parents=True)
        (data / 'Scene.json').touch()
        for created in (False, True):
            if created:
                (content / 'PondGarden').mkdir()
            with self.assertRaisesRegex(SystemExit, 'Incomplete PondGarden'):
                self.invoke('Windows', 'Win64', '--package')
            calls = [call.args[0] for call in self.run_command.call_args_list]
            self.assertEqual(len(calls), 1 if created else 2)
            if not created:
                self.assertEqual(calls[1][1], 'scripts/ue5/garden.py')
                self.assertIn('--install', calls[1])

    def test_glints_extend_an_existing_ink_set_only_once(self):
        ink = self.root / 'PondInk'
        ink.mkdir()
        for brush in ['PondSpark', 'PondSector', 'PondArc']:
            (ink / (brush + '.uasset')).write_bytes(b'original')
        calls = []

        def add(*args):
            calls.append(args)
            (ink / 'Glints.uasset').write_bytes(b'new')

        package.ensure_ink(self.root, self.root, add)
        package.ensure_ink(self.root, self.root, add)
        self.assertEqual(calls, [('glints', sys.executable, 'scripts/ue5/ink.py',
                                  '--engine', str(self.root), '--add-glints')])
        self.assertEqual((ink / 'PondSpark.uasset').read_bytes(), b'original')
        (ink / 'PondArc.uasset').unlink()
        with self.assertRaisesRegex(SystemExit, 'Incomplete PondInk'):
            package.ensure_ink(self.root, self.root, add)
        self.assertEqual(len(calls), 1)

    def test_editor_only(self):
        self.invoke('Darwin', 'Mac', '--editor', '--jobs', '2')
        _, editor = [call.args[0] for call in self.run_command.call_args_list]
        self.assertIn('-MaxParallelActions=2', editor)
        self.assertEqual(editor[1:4], ('HonKiemEditor', 'Mac', 'Development'))

    def test_mac_rebuilds_offline_view_before_cook(self):
        with self.assertRaisesRegex(SystemExit, 'without archived files'):
            self.invoke('Darwin', 'Mac', '--package')
        _, view, editor, cook = [call.args[0] for call in self.run_command.call_args_list]
        self.assertEqual(view, ('node', 'scripts/ue5/interface.mjs', '--install'))
        self.assertEqual(editor[1:3], ('HonKiemEditor', 'Mac'))
        self.assertIn('-stage', cook)

    def test_android_cross_build_needs_real_output(self):
        with self.assertRaisesRegex(SystemExit, 'without archived files'):
            self.invoke('Darwin', 'Android', '--package')
        _, editor, cook = [call.args[0] for call in self.run_command.call_args_list]
        self.assertEqual(editor[1:3], ('HonKiemEditor', 'Mac'))
        for flag in ['-platform=Android', '-cookflavor=ASTC', '-build', '-cook', '-stage', '-package']:
            self.assertIn(flag, cook)
