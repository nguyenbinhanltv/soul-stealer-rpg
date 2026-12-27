"""Stage the web font subsets and their notices for Slate. No system installation."""
import hashlib
from pathlib import Path
import shutil
import tempfile

ROOT = Path(__file__).resolve().parents[2]
FACES = {
    'cormorant-garamond': (500, '732f37009943e7f4378cf37113c9bcc4716af002a8583511aa91ed5d37683e73',
                          '8197bf53615ddc8c423f444c7f0eec63b7fa0ba093fcfbec60dfdd28429b0fc8',
                          'f245c41ee20c58be0acd85ac9e3060f8ff9a2dba455892ff37c1e11b9133eda0'),
    'be-vietnam-pro': (400, '0bd4db1cda123af9d91794b0f98324b7d7d81aef0fcaf78c433160153f2c6f25',
                       '03d1b589cff172e1a670b3573e731d3380bc326f80cf83b0d3504e3188e2e074',
                       'dc085e2fba3414e5c5bf1e6172f921a9f81c5859946a4ed3d63c1e470d96a9e2'),
}


def verify(file, expected):
    if hashlib.sha256(file.read_bytes()).hexdigest() != expected:
        raise ValueError('unexpected source ' + str(file))


def build(folder):
    from fontTools.ttLib import TTFont

    for face, (weight, notice, latin, vietnamese) in FACES.items():
        family = ROOT / 'node_modules/@fontsource' / face
        verify(family / 'LICENSE', notice)
        shutil.copyfile(family / 'LICENSE', folder / (face + '-LICENSE.txt'))
        covered = set()
        for part, expected in [('latin', latin), ('vietnamese', vietnamese)]:
            name = f'{face}-{part}'
            path = family / f'files/{name}-{weight}-normal.woff2'
            verify(path, expected)
            dest = folder / (name + '.ttf')
            with TTFont(path, recalcTimestamp=False) as font:
                cmap = font.getBestCmap()
                font.flavor = None
                font.save(dest)
            with TTFont(dest) as decoded:
                if decoded.getBestCmap() != cmap:
                    raise ValueError('changed character map ' + name)
                covered.update(cmap)
        missing = set(map(ord, 'Hồn Kiếm Đường · Sân hồ Mùa xuân Né đòn Chơi lại Thất bại')) - covered
        if missing:
            raise ValueError(f'{face} lacks {sorted(missing)}')
        print(face, weight, len(covered), 'codepoints')


def main():
    root = ROOT / 'unreal/HonKiem'
    dest = root / 'Content/PondFonts'
    if dest.parent.resolve() != dest.parent or dest.is_symlink() or dest.exists():
        raise FileExistsError('preserving Content ' + str(dest))
    (root / 'Saved').mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=root / 'Saved', prefix='Fonts-') as temp:
        folder = Path(temp) / 'PondFonts'
        folder.mkdir()
        build(folder)
        if dest.is_symlink() or dest.exists():
            raise FileExistsError(dest)
        folder.rename(dest)


if __name__ == '__main__':
    main()
