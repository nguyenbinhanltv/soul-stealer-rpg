"""Builds game assets. Run through `pnpm assets:build`, or directly:

    blender -b --factory-startup -P scripts/blender/build_assets.py -- --out <dir> --only blades

Each module in models/ has a build(out_dir) that writes <name>.glb.
"""

import argparse
import importlib
import os
import sys
import time

from mathutils import noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from lib import scene  # noqa: E402


def main():
    parser = argparse.ArgumentParser(prog="build_assets")
    parser.add_argument("--out", required=True)
    parser.add_argument("--only", required=True, help="comma-separated asset names")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    for name in args.only.split(","):
        started = time.time()
        scene.reset()
        # Blender seeds this from the clock, which would change a model on every build.
        noise.seed_set(1)
        importlib.import_module(f"models.{name}").build(os.path.abspath(args.out))
        print(f"BUILT {name} in {time.time() - started:.1f}s", flush=True)


try:
    main()
except BaseException:
    # Blender exits 0 even when a script raises, so fail loudly.
    import traceback

    traceback.print_exc()
    sys.stdout.flush()
    sys.stderr.flush()
    os._exit(1)
