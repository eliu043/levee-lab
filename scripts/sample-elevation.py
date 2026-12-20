"""Sample USGS 3DEP ground elevation for every tile of the playable places.

Each 309 m tile is sampled on a 5x5 grid (points about 62 m apart, none on the tile edge) from the
3DEP elevation image service, which serves the best available bare-earth DEM (1 m lidar here).
Values are metres above NAVD88. Per tile we keep the median (the tile's typical ground), the 10th
and 90th percentiles, and the highest and lowest point (a levee crest or ridge shows in the
maximum). Raw responses are cached in data-source/ so the build can be rerun offline.
Network operations only read public elevation samples. No uploads or deployments.
"""
import concurrent.futures, datetime, hashlib, json, pathlib, statistics, sys, time, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
RAW = ROOT / 'data-source'
OUT = ROOT / 'dist/data'
SERVICE = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer'
GRID = 5
BATCH = 200


def points_for(place):
    (x0, y0, x1, y1), w, h = place['bbox'], place['width'], place['height']
    dx, dy = (x1 - x0) / w, (y1 - y0) / h
    pts = []
    for i in range(w * h):
        tx, ty = i % w, i // w
        for k in range(GRID * GRID):
            u, v = (k % GRID + .5) / GRID, (k // GRID + .5) / GRID
            pts.append((i, [round(x0 + (tx + u) * dx, 7), round(y1 - (ty + v) * dy, 7)]))
    return pts


def fetch(job):
    pid, offset, pts = job
    cache = RAW / f'3dep-{pid}-{offset:05}.json'
    if cache.exists():
        return pid, offset, json.loads(cache.read_text())
    params = {'f': 'json', 'geometryType': 'esriGeometryMultipoint', 'returnFirstValueOnly': 'true',
              'interpolation': 'RSP_NearestNeighbor',
              'geometry': json.dumps({'points': pts, 'spatialReference': {'wkid': 4326}}, separators=(',', ':'))}
    for attempt in range(4):
        try:
            req = urllib.request.Request(SERVICE + '/getSamples', data=urllib.parse.urlencode(params).encode(),
                                         headers={'User-Agent': 'levee-lab-classroom-game'})
            with urllib.request.urlopen(req, timeout=120) as r:
                result = json.load(r)
            if 'error' in result:
                raise RuntimeError(result['error'])
            if len(result.get('samples', [])) != len(pts):
                raise RuntimeError(f'{len(result.get("samples", []))} of {len(pts)} samples')
            cache.write_text(json.dumps(result, separators=(',', ':')))
            return pid, offset, result
        except Exception as e:  # retry slow or busy responses
            if attempt == 3:
                raise
            time.sleep(4 * (attempt + 1))


def main(ids):
    RAW.mkdir(exist_ok=True)
    places = [p for p in json.loads((OUT / 'playable-places.json').read_text())['places'] if not ids or p['id'] in ids]
    out = {'source': 'USGS 3D Elevation Program (3DEP), bare-earth DEM via the 3DEPElevation image service',
           'service': SERVICE, 'units': 'metres', 'datum': 'NAVD88', 'grid': f'{GRID}x{GRID} points per tile, nearest neighbour',
           'retrieved': datetime.date.today().isoformat(), 'places': {}}
    jobs, layout = [], {}
    for p in places:
        pts = points_for(p)
        layout[p['id']] = pts
        for o in range(0, len(pts), BATCH):
            jobs.append((p['id'], o, [q for _, q in pts[o:o + BATCH]]))
    values = {p['id']: [None] * len(layout[p['id']]) for p in places}
    meta = {p['id']: {'rasters': set(), 'resolutions': set()} for p in places}
    done = 0
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        for pid, offset, result in pool.map(fetch, jobs):
            for s in result['samples']:
                v = s.get('value')
                values[pid][offset + s['locationId']] = None if v in (None, 'NoData') else float(v)
                meta[pid]['rasters'].add(s.get('rasterId'))
                meta[pid]['resolutions'].add(s.get('resolution'))
            done += 1
            if done % 20 == 0:
                print(f'{done}/{len(jobs)} batches', flush=True)
    for p in places:
        pid, tiles = p['id'], []
        for i in range(p['width'] * p['height']):
            vs = sorted(v for v in values[pid][i * GRID * GRID:(i + 1) * GRID * GRID] if v is not None and v > -50)
            if not vs:
                tiles.append(None)
                continue
            q = lambda f: vs[min(len(vs) - 1, int(f * (len(vs) - 1) + .5))]
            g = {'median': round(statistics.median(vs), 2), 'p10': round(q(.1), 2), 'p90': round(q(.9), 2),
                 'min': round(vs[0], 2), 'max': round(vs[-1], 2), 'n': len(vs)}
            # Homes stand where the land cover is built: the median ground at those of the 25 points
            # (the land-cover grid uses the same points), not the marsh around a ribbon of houses.
            built = [values[pid][i * GRID * GRID + k] for k in p['tiles'][i].get('builtPoints', [])]
            built = [v for v in built if v is not None and v > -50]
            if built:
                g['built'] = round(statistics.median(built), 2)
            tiles.append(g)
        out['places'][pid] = {'bbox': p['bbox'], 'width': p['width'], 'height': p['height'],
                              'rasterIds': sorted(r for r in meta[pid]['rasters'] if r is not None),
                              'resolutionsMetres': sorted(r for r in meta[pid]['resolutions'] if r is not None),
                              'tiles': tiles}
    target = OUT / 'playable-elevation.json'
    target.write_text(json.dumps(out, separators=(',', ':')))
    print('wrote', target, hashlib.sha256(target.read_bytes()).hexdigest()[:12])




def merge():
    """Write each tile's sampled ground into playable-places.json as tile.ground (metres, NAVD88)."""
    elev = json.loads((OUT / 'playable-elevation.json').read_text())
    path = OUT / 'playable-places.json'
    catalog = json.loads(path.read_text())
    for p in catalog['places']:
        e = elev['places'].get(p['id'])
        if not e:
            continue
        for t, g in zip(p['tiles'], e['tiles']):
            if g:
                t['ground'] = {k: g[k] for k in ('median', 'p10', 'p90', 'min', 'max', 'built') if k in g}
        p['elevationSource'] = {'source': elev['source'], 'datum': elev['datum'], 'units': elev['units'],
                                'grid': elev['grid'], 'retrieved': elev['retrieved'], 'rasterIds': e['rasterIds']}
    path.write_text(json.dumps(catalog, separators=(',', ':')))
    prov_path = OUT / 'playable-places-provenance.json'
    prov = json.loads(prov_path.read_text())
    prov['elevation'] = {'source': elev['source'], 'service': elev['service'], 'datum': elev['datum'],
                         'units': elev['units'], 'grid': elev['grid'], 'retrieved': elev['retrieved'],
                         'note': 'Bare-earth lidar: buildings and trees removed. Open-water tiles read the hydro-flattened surface and are held at 0 in the game.'}
    for rel in ('dist/data/playable-places.json', 'dist/data/playable-elevation.json', 'scripts/sample-elevation.py'):
        prov.setdefault('sha256', {})[rel] = hashlib.sha256((ROOT / rel).read_bytes()).hexdigest()
    prov_path.write_text(json.dumps(prov, indent=2))
    print('merged ground into', path)


if __name__ == '__main__':
    if sys.argv[1:] == ['--merge']:
        merge()
    else:
        main(sys.argv[1:])
        merge()
