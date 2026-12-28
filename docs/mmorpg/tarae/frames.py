"""Rebuild the study pictures from your own copy of the video.

    python docs/mmorpg/tarae/frames.py VIDEO OUT              everything
    python docs/mmorpg/tarae/frames.py VIDEO OUT --only toad  scenes whose name holds a word, or overview
    python docs/mmorpg/tarae/frames.py VIDEO OUT --at 9:36.4 0.4 60   any moment: start, seconds, frames per second

Needs ffmpeg and Pillow. OUT stays outside the repo: the pictures belong to the makers of TARAE.
"""
import argparse, os, re, subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

WORKERS = min(8, os.cpu_count() or 4)


def seconds(text):
    total = 0.0
    for part in str(text).split(':'):
        total = total * 60 + float(part)
    return total


def clock(at):
    # Whole hundredths first, or 59.996 would print as 60.00.
    whole = round(at * 100)
    return f'{whole // 6000:02d}:{whole % 6000 / 100:05.2f}'


def grab(video, start, length, rate, width):
    """Frames of one short stretch, in order. Rounding up keeps each picture on the time written on it."""
    height = round(width * 9 / 16)
    size = width * height * 3
    raw = subprocess.run(
        ['ffmpeg', '-v', 'error', '-threads', '2', '-ss', f'{start:.3f}', '-t', f'{length:.3f}', '-i', str(video), '-an',
         '-vf', f'fps={rate}:round=up,scale={width}:{height}:flags=lanczos', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
        capture_output=True, check=True).stdout
    return [Image.frombytes('RGB', (width, height), raw[i:i + size])
            for i in range(0, len(raw) - size + 1, size)]


def sheet(out, cells, columns):
    """One picture with the time written on every cell."""
    width, height = cells[0][1].size
    page = Image.new('RGB', (columns * width, -(-len(cells) // columns) * height))
    draw, font = ImageDraw.Draw(page), ImageFont.load_default(size=max(12, width // 22))
    for i, (at, image) in enumerate(cells):
        x, y = i % columns * width, i // columns * height
        page.paste(image, (x, y))
        box = draw.textbbox((x + 4, y + 2), clock(at), font=font)
        draw.rectangle((x, y, box[2] + 4, box[3] + 3), fill=(0, 0, 0))
        draw.text((x + 4, y + 2), clock(at), font=font, fill=(255, 230, 0))
    page.save(out, quality=86)


def scene(video, out, name, start, length, rate):
    images = grab(video, start, length, rate, 480)
    if not images:
        raise SystemExit(f'{name}: no picture at {clock(start)}. Is this the 51:37 video?')
    sheet(out / f'{name}.jpg', [(start + i / rate, image) for i, image in enumerate(images)], 4)
    return f'{name}: {len(images)} pictures'


def overview(video, out):
    """The whole film from its key frames alone, about one every five seconds."""
    run = subprocess.run(
        ['ffmpeg', '-hide_banner', '-skip_frame', 'nokey', '-i', str(video), '-an', '-fps_mode', 'passthrough',
         '-vf', 'scale=256:144,showinfo', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True)
    times = [float(at) for at in re.findall(r'pts_time:([\d.]+)', run.stderr.decode('utf-8', 'replace'))]
    size = 256 * 144 * 3
    cells = [(at, Image.frombytes('RGB', (256, 144), run.stdout[i * size:(i + 1) * size])) for i, at in enumerate(times)]
    for page in range(0, len(cells), 60):
        sheet(out / f'overview-{page // 60:02d}.jpg', cells[page:page + 60], 10)
    return len(cells)


def main():
    ask = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ask.add_argument('video', type=Path)
    ask.add_argument('out', type=Path)
    ask.add_argument('--only', default='')
    ask.add_argument('--at', nargs=3, metavar=('START', 'SECONDS', 'RATE'))
    args = ask.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    if args.at:
        start, length, rate = seconds(args.at[0]), float(args.at[1]), float(args.at[2])
        print(scene(args.video, args.out, 'at-' + args.at[0].replace(':', '-'), start, length, rate))
        return
    rows = [line.split('|') for line in (Path(__file__).parent / 'scenes.txt').read_text('utf-8').splitlines()
            if line and line[0] != '#']
    rows = [[cell.strip() for cell in row] for row in rows if args.only in row[0]]
    with ThreadPoolExecutor(WORKERS) as pool:
        for line in pool.map(lambda r: scene(args.video, args.out, r[0], seconds(r[1]), float(r[2]), float(r[3])), rows):
            print(line)
        if args.only in 'overview':
            print('overview:', overview(args.video, args.out), 'pictures')


if __name__ == '__main__':
    main()
