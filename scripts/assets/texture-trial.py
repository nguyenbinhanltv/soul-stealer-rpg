"""Offline texture experiment. Requires Pillow and a basisu CLI with KTX2 support."""
import io
import json
import os
from pathlib import Path
import struct
import subprocess

from PIL import Image

out = Path('artifacts/texture-trial')
out.mkdir(parents=True, exist_ok=True)
tool = os.environ.get('BASISU', 'basisu')
for glb in sorted(Path('public/assets').glob('*.glb')):
    data = glb.read_bytes()
    size = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20 + size])
    for i, source in enumerate(doc.get('images', [])):
        view = doc['bufferViews'][source['bufferView']]
        start = 28 + size + view.get('byteOffset', 0)
        original = Image.open(io.BytesIO(data[start:start + view['byteLength']])).convert('RGBA')
        path = out / f'{glb.stem}-{i}.png'
        original.save(path)
        packed = path.with_suffix('.ktx2')
        for args in [['-ktx2', '-uastc', '-mipmap', '-file', str(path), '-output_file', str(packed)],
                     ['-validate', '-file', str(packed)]]:
            subprocess.run([tool, *args], check=True, stdout=subprocess.DEVNULL)
        print(path.stem, original.size, 'alpha', original.getextrema()[3], 'webp', view['byteLength'], 'ktx2', packed.stat().st_size)
