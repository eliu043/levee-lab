"""Index unchanged generated RGBA PNG atlases using the Python standard library.
No image pixels or alpha are modified. Rectangles trim mostly transparent margins.
"""
from pathlib import Path
import json
import struct
import zlib

ROOT = Path(__file__).resolve().parents[1] / 'dist/assets/wetland-pixels'


def read_rgba(path):
    raw = path.read_bytes()
    if raw[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError('Expected PNG')
    offset, data = 8, bytearray()
    while offset < len(raw):
        length = struct.unpack('>I', raw[offset:offset + 4])[0]
        tag, payload = raw[offset + 4:offset + 8], raw[offset + 8:offset + 8 + length]
        offset += length + 12
        if tag == b'IHDR':
            width, height, bits, color, comp, filt, interlace = struct.unpack('>IIBBBBB', payload)
            if (bits, color, interlace) != (8, 6, 0):
                raise ValueError('Expected non-interlaced 8-bit RGBA')
        elif tag == b'IDAT':
            data.extend(payload)
    scanlines = zlib.decompress(data)
    stride, offset, rows = width * 4, 0, []
    previous = bytearray(stride)
    for _ in range(height):
        filtering = scanlines[offset]
        row = bytearray(scanlines[offset + 1:offset + 1 + stride])
        offset += stride + 1
        for x in range(stride):
            left = row[x - 4] if x >= 4 else 0
            above = previous[x]
            upper_left = previous[x - 4] if x >= 4 else 0
            if filtering == 0:
                prediction = 0
            elif filtering == 1:
                prediction = left
            elif filtering == 2:
                prediction = above
            elif filtering == 3:
                prediction = (left + above) // 2
            elif filtering == 4:
                p = left + above - upper_left
                pa, pb, pc = abs(p - left), abs(p - above), abs(p - upper_left)
                prediction = left if pa <= pb and pa <= pc else above if pb <= pc else upper_left
            else:
                raise ValueError('Unsupported PNG filtering')
            row[x] = (row[x] + prediction) & 255
        rows.append(row)
        previous = row
    return width, height, rows


def index_sheet(filename, names, row_count, sheet):
    width, height, rows = read_rgba(ROOT / filename)
    frames = {}
    for k, name in enumerate(names):
        column, row = k % 4, k // 4
        # The broad first tree extends slightly past its nominal quarter-cell.
        cuts = [0, .28, .5, .76, 1] if sheet == 'vegetation' and row == 0 else [0, .25, .5, .75, 1]
        x0, x1 = round(cuts[column] * width), round(cuts[column + 1] * width)
        y0, y1 = round(row * height / row_count), round((row + 1) * height / row_count)
        points = [(x, y) for y in range(y0, y1) for x in range(x0, x1) if rows[y][x * 4 + 3] >= 128]
        if not points:
            raise ValueError(f'Missing sprite {name}')
        x = max(x0, min(x for x, y in points) - 2)
        y = max(y0, min(y for x, y in points) - 2)
        right = min(x1, max(x for x, y in points) + 3)
        bottom = min(y1, max(y for x, y in points) + 3)
        frames[name] = dict(x=x, y=y, w=right-x, h=bottom-y, sheet=sheet)
    return dict(image=filename, size=[width, height], frames=frames)


base = index_sheet('wetland-atlas.png', ['cypress', 'sapling', 'reeds', 'home', 'raisedHome', 'levee', 'damagedLevee', 'hyacinth', 'nutria', 'egret', 'mud', 'shore'], 3, 'base')
vegetation = index_sheet('vegetation-atlas.png', ['cypressBroad', 'cypressTall', 'cypressForked', 'cypressSparse', 'grassLow', 'reedsDense', 'reedsSparse', 'sedge'], 2, 'vegetation')
for filename, atlas in [('atlas.json', base), ('vegetation.json', vegetation)]:
    (ROOT / filename).write_text(json.dumps(atlas, indent=2) + '\n')
    print(filename, atlas['size'], len(atlas['frames']), 'frames')
