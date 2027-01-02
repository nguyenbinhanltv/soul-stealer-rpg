"""Whether the foes of the Tower have crept darker, brighter or harsher than an earlier state.

    python scripts/verify/tower-drift.py <old> <new> [<old> <new> ...]

Each folder holds sheets of scripts/verify/tower-votes.mjs with the same names, taken with the same seeds.
Fails at one big change of a scene, and at small ones that all go the same way: no vote between two rounds would
show those. The limits lie at twice what the state of 2 January 2027 had moved, which judges had chosen 103 to 2.
"""
import os
import sys

from PIL import Image, ImageStat

# For one scene, and for the mean of all: light and contrast in per cent, near black in points of the picture.
LIMITS = {"light": (5, 1.5), "contrast": (5, 1.5), "near black": (1, 0.3)}


def measure(path: str) -> tuple[float, float, float]:
    grey = Image.open(path).convert("L")
    stat, counts = ImageStat.Stat(grey), grey.histogram()
    return stat.mean[0], stat.stddev[0], 100 * sum(counts[:12]) / sum(counts)


def moved(old: str, new: str) -> dict[str, tuple[float, float, float]]:
    names = sorted(os.listdir(new))
    if names != sorted(os.listdir(old)) or not names:
        sys.exit(f"{old} and {new} hold different scenes")
    found = {}
    for name in names:
        was, now = measure(os.path.join(old, name)), measure(os.path.join(new, name))
        found[name] = (100 * (now[0] / was[0] - 1), 100 * (now[1] / was[1] - 1), now[2] - was[2])
    return found


def main(folders: list[str]) -> None:
    if not folders or len(folders) % 2:
        sys.exit(__doc__)
    scenes = {}
    for old, new in zip(folders[::2], folders[1::2]):
        scenes |= moved(old, new)
    wrong = []
    for i, (what, (most, mean)) in enumerate(LIMITS.items()):
        each = {name: values[i] for name, values in scenes.items()}
        middle = sum(each.values()) / len(each)
        print(f"{what}: {min(each.values()):+.1f} to {max(each.values()):+.1f}, mean {middle:+.2f} over {len(each)} scenes")
        wrong += [f"{name}: {what} {value:+.1f}" for name, value in each.items() if abs(value) > most]
        if abs(middle) > mean:
            wrong.append(f"all together: {what} {middle:+.2f}")
    if wrong:
        sys.exit("\n".join(wrong))


if __name__ == "__main__":
    main(sys.argv[1:])
