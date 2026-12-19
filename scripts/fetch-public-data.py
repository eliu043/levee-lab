"""Explicit, read-only public-data download. Does not publish or upload anything."""
import concurrent.futures,json,pathlib,urllib.parse,urllib.request
ROOT=pathlib.Path(__file__).resolve().parents[1]
RAW=ROOT/'data-source';OUT=ROOT/'dist/data'
RAW.mkdir(exist_ok=True);OUT.mkdir(exist_ok=True)

def get(url):
 with urllib.request.urlopen(url,timeout=60) as response:return response.read()

def water(parish):
 name=f'water-{parish}.zip';url=f'https://www2.census.gov/geo/tiger/TIGER2025/AREAWATER/tl_2025_{parish}_areawater.zip'
 data=get(url);(RAW/name).write_bytes(data);return name,len(data)

def infrastructure(layer):
 params={'f':'json','where':'1=1','geometry':'-90.48,29.35,-89.80,30.06','geometryType':'esriGeometryEnvelope','inSR':4326,'spatialRel':'esriSpatialRelIntersects','outFields':'*','returnGeometry':'true','outSR':4326,'resultRecordCount':2000}
 url=f'https://geospatial.sec.usace.army.mil/dls/rest/services/NLD/Public/FeatureServer/{layer}/query?'+urllib.parse.urlencode(params)
 data=json.loads(get(url))
 if data.get('error') or data.get('exceededTransferLimit'):raise RuntimeError(f'Incomplete NLD layer {layer}: {data.get("error")}')
 (RAW/f'nld-{layer}.json').write_text(json.dumps(data));features=[]
 for f in data.get('features',[]):
  g=f.get('geometry');a=f['attributes']
  if not g:continue
  geo={'type':'MultiLineString','coordinates':g['paths']} if 'paths'in g else {'type':'Point','coordinates':[g['x'],g['y']]}
  keys=[k for k in a if 'name'in k.lower() or k.lower()in ['objectid','id','segmentid','systemid']]
  features.append({'type':'Feature','properties':{'layer':layer,**{k:a[k]for k in keys}},'geometry':geo})
 return features

if __name__=='__main__':
 with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
  for name,size in pool.map(water,['22051','22057','22075','22089']):print(name,size)
  features=[f for batch in pool.map(infrastructure,[4,10,11,12]) for f in batch]
 (OUT/'barataria-infrastructure.geojson').write_text(json.dumps({'type':'FeatureCollection','source':'USACE NLD public layers 4,10,11,12; context only. Refresh retrieval dates and provenance after download.','features':features},separators=(',',':')))
 image=get('https://www.nps.gov/jela/learn/news/images/Backfill-Canal-Image.jpg');(RAW/'nps-project-map.jpg').write_bytes(image);(OUT/'nps-project-map.jpg').write_bytes(image)
 print('NLD features:',len(features),'Run prepare-geography.py and refresh provenance checksums/date after reviewing sources.')
