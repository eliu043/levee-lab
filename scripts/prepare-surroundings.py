"""Build the land around the Barataria Preserve board: a ring of MARGIN tiles on every side, on the
same 309 m grid and with the same rules as prepare-playable-places.py (NOAA C-CAP 2021 sampled 5x5 per
tile, majority type, 4+ built points make it developed, Census water at the centre, USACE levee lines).
The ring is scenery for the horizon view: it lets the edge of the board be brought to the middle of the
screen. No rule reads it and no action reaches it.
Network operations only read public land-cover samples, cached in data-source/. No uploads.
"""
import concurrent.futures,urllib.request,urllib.parse,json,pathlib,collections,time,datetime
ROOT=pathlib.Path(__file__).resolve().parents[1];RAW=ROOT/'data-source';OUT=ROOT/'dist/data'
W,H,MARGIN,GRID,BATCH,DEVELOPED_AT=36,30,8,5,200,4;CENTRE=GRID*GRID//2
BBOX=[-90.1876,29.76,-90.0724,29.843333]  # the preserve board, as in prepare-playable-places.py
BASE='https://coast.noaa.gov/arcgis/rest/services/Landcover/CCAP_Regional_Landcover/ImageServer'
CROSS={0:'unknown',1:'unknown',2:'developed',3:'developed',4:'developed',5:'meadow',6:'meadow',7:'meadow',8:'meadow',9:'forest',10:'forest',11:'forest',12:'meadow',13:'forest',14:'marsh',15:'marsh',16:'forest',17:'marsh',18:'marsh',19:'sand',20:'meadow',21:'water',22:'water',23:'water',24:'meadow',25:'unknown'}
FEDERAL={'New Orleans West Bank'}
dx,dy=(BBOX[2]-BBOX[0])/W,(BBOX[3]-BBOX[1])/H
OW,OH=W+2*MARGIN,H+2*MARGIN
cells=[(x,y)for y in range(-MARGIN,H+MARGIN)for x in range(-MARGIN,W+MARGIN)if not(0<=x<W and 0<=y<H)]
centre=lambda x,y:[round(BBOX[0]+(x+.5)*dx,7),round(BBOX[3]-(y+.5)*dy,7)]
grid=[[round(BBOX[0]+(x+(k%GRID+.5)/GRID)*dx,7),round(BBOX[3]-(y+(k//GRID+.5)/GRID)*dy,7)]for x,y in cells for k in range(GRID*GRID)]

def request(params):
 for attempt in range(4):
  try:
   req=urllib.request.Request(BASE+'/getSamples',data=urllib.parse.urlencode(params).encode(),headers={'User-Agent':'levee-lab-classroom-game'})
   with urllib.request.urlopen(req,timeout=120)as r:return json.load(r)
  except Exception:
   if attempt==3:raise
   time.sleep(4*(attempt+1))
def sample(job):
 offset,points=job
 cached=RAW/f'ccap25-surround-preserve-{offset:06}.json'
 result=json.loads(cached.read_text())if cached.exists()else request({'f':'json','geometry':json.dumps({'points':points,'spatialReference':{'wkid':4326}},separators=(',',':')),'geometryType':'esriGeometryMultipoint','returnFirstValueOnly':'true','mosaicRule':json.dumps({'mosaicMethod':'esriMosaicLockRaster','lockRasterIds':[83],'mosaicOperation':'MT_FIRST'}),'renderingRule':'{"rasterFunction":"None"}','interpolation':'RSP_NearestNeighbor'})
 if 'error'in result:raise RuntimeError(result['error'])
 cached.write_text(json.dumps(result,separators=(',',':')))
 values=[None]*len(points)
 for s in result.get('samples',[]):
  k=s.get('locationId');v=s.get('value')
  if k is not None:values[k]=int(float(v))if v!='NoData'else 0
 if None in values:raise RuntimeError(f'Incomplete samples at {offset}')
 return offset,values

values=[None]*len(grid);jobs=[(o,grid[o:o+BATCH])for o in range(0,len(grid),BATCH)];done=0
with concurrent.futures.ThreadPoolExecutor(max_workers=4)as pool:
 for offset,vs in pool.map(sample,jobs):
  values[offset:offset+len(vs)]=vs;done+=1
  if done%20==0:print(f'{done}/{len(jobs)} batches',flush=True)

def majority(codes):
 kinds=collections.Counter(CROSS[c]for c in codes);top=max(kinds.values())
 lead=[k for k,n in kinds.items()if n==top];kind=CROSS[codes[CENTRE]]if CROSS[codes[CENTRE]]in lead else sorted(lead)[0]
 if kinds.get('developed',0)>=DEVELOPED_AT and kinds.get('water',0)*2<len(codes):kind='developed'
 return kind
def inside(p,rings):
 yes=False
 for ring in rings:
  j=len(ring)-1
  for i,b in enumerate(ring):
   a=ring[j]
   if(a[1]>p[1])!=(b[1]>p[1])and p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]:yes=not yes
   j=i
 return yes

outer=[BBOX[0]-MARGIN*dx,BBOX[1]-MARGIN*dy,BBOX[2]+MARGIN*dx,BBOX[3]+MARGIN*dy]
hit=lambda a:a[0]<=outer[2]and a[2]>=outer[0]and a[1]<=outer[3]and a[3]>=outer[1]
water=[f for f in json.load(open(OUT/'barataria-water.geojson'))['features']if hit(f['bbox'])]
types=[None]*(OW*OH)
for n,(x,y)in enumerate(cells):
 p=centre(x,y);kind=majority(values[n*GRID*GRID:(n+1)*GRID*GRID])
 if any(f['bbox'][0]<=p[0]<=f['bbox'][2]and f['bbox'][1]<=p[1]<=f['bbox'][3]and inside(p,f['geometry']['coordinates'])for f in water):kind='water'
 types[(y+MARGIN)*OW+x+MARGIN]=kind
# Levee lines, rasterised as on the board, but only the main lines: NLD layer 11 (levees). The board
# also takes layer 12 (floodwalls), but around it those mostly run beside a levee already drawn, and at
# 309 m the pair fills a tile-wide band of crossings. The ring is scenery, so it keeps the one line.
levees=0;under={}
for feature in json.load(open(OUT/'barataria-infrastructure.geojson'))['features']:
 if feature['properties']['layer']!=11:continue
 federal=(feature['properties'].get('SYSTEM_NAME')or'')in FEDERAL
 for path in feature['geometry'].get('coordinates',[]):
  if not isinstance(path,list):continue
  for a,b in zip(path,path[1:]):
   steps=max(1,int(max(abs(a[0]-b[0])/dx,abs(a[1]-b[1])/dy)*3))
   if steps>5000:continue
   for k in range(steps+1):
    q=[a[0]+(b[0]-a[0])*k/steps,a[1]+(b[1]-a[1])*k/steps]
    x=int((q[0]-BBOX[0])//dx);y=int((BBOX[3]-q[1])//dy)
    if not(-MARGIN<=x<W+MARGIN and -MARGIN<=y<H+MARGIN)or(0<=x<W and 0<=y<H):continue
    c=(y+MARGIN)*OW+x+MARGIN;t=types[c]
    if t not in['water','developed','unknown','levee']or(federal and t in['water','developed']):under.setdefault(c,t);types[c]='levee';levees+=1
# Thin the lines to one tile (Zhang-Suen): where lines meet or run diagonally the grid fills two-wide
# bands. The board's own levees stay as they are and count as neighbours; a thinned cell gets its cover back.
board=[t['type']for p in json.load(open(OUT/'playable-places.json'))['places']if p['id']=='preserve'for t in p['tiles']]
def on(x,y):
 if not(-MARGIN<=x<W+MARGIN and -MARGIN<=y<H+MARGIN):return 0
 if 0<=x<W and 0<=y<H:return int(board[y*W+x]=='levee')
 return int(types[(y+MARGIN)*OW+x+MARGIN]=='levee')
changed=True
while changed:
 changed=False
 for step in(0,1):
  drop=[]
  for c,t in enumerate(types):
   if t!='levee':continue
   x,y=c%OW-MARGIN,c//OW-MARGIN
   n=[on(x,y-1),on(x+1,y-1),on(x+1,y),on(x+1,y+1),on(x,y+1),on(x-1,y+1),on(x-1,y),on(x-1,y-1)]
   b=sum(n);a=sum(n[k]==0 and n[(k+1)%8]==1 for k in range(8))
   if 2<=b<=6 and a==1 and(n[0]*n[2]*n[4]==0 if step==0 else n[0]*n[2]*n[6]==0)and(n[2]*n[4]*n[6]==0 if step==0 else n[0]*n[4]*n[6]==0):drop.append(c)
  for c in drop:types[c]=under[c]
  changed|=bool(drop)
levees=sum(t=='levee'for t in types)
(OUT/'preserve-surroundings.json').write_text(json.dumps({'version':1,'retrieved':datetime.date.today().isoformat(),'place':'preserve','margin':MARGIN,'width':OW,'height':OH,
 'note':'Scenery around the playable board, on its grid. Board cells are null. Same sources and rules as playable-places.json.',
 'source':'NOAA C-CAP Regional Land Cover, 2021 (raster 83); Census TIGER/Line AREAWATER 2025; USACE NLD snapshot 2026-11-09.','types':types},separators=(',',':')))
print('Saved',OUT/'preserve-surroundings.json',collections.Counter(t for t in types if t),'levee cells',levees)
