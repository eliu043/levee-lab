"""Build 36x30 real-place boards from NOAA 2021 C-CAP and cached Census/NLD.
Network operations only read public land-cover samples. No uploads/deployments.
Each tile samples its geographic center, not a majority of its full footprint.
"""
import concurrent.futures,urllib.request,urllib.parse,json,pathlib,math,hashlib,datetime
ROOT=pathlib.Path(__file__).resolve().parents[1];RAW=ROOT/'data-source';OUT=ROOT/'dist/data';W,H=36,30
BASE='https://coast.noaa.gov/arcgis/rest/services/Landcover/CCAP_Regional_Landcover/ImageServer'
PLACES=[('preserve','Barataria Preserve',[-90.1876,29.76,-90.0724,29.843333],'Forested wetlands and canal edges in the Barataria Preserve area.'),('cataouatche','Lake Cataouatche',[-90.2876,29.80,-90.1724,29.883333],'A real lake margin with open water, wetlands, and mapped defenses.'),('lafitte','Jean Lafitte',[-90.1676,29.68,-90.0524,29.763333],'Bayou Barataria and the developed and wetland landscape around Jean Lafitte.')]
NAMES={0:'Background',1:'Unclassified',2:'Developed, High Intensity',3:'Developed, Medium Intensity',4:'Developed, Low Intensity',5:'Developed, Open Space',6:'Cultivated Crops',7:'Pasture/Hay',8:'Grassland/Herbaceous',9:'Deciduous Forest',10:'Evergreen Forest',11:'Mixed Forest',12:'Scrub/Shrub',13:'Palustrine Forested Wetland',14:'Palustrine Scrub/Shrub Wetland',15:'Palustrine Emergent Wetland',16:'Estuarine Forested Wetland',17:'Estuarine Scrub/Shrub Wetland',18:'Estuarine Emergent Wetland',19:'Unconsolidated Shore',20:'Bare Land',21:'Open Water',22:'Palustrine Aquatic Bed',23:'Estuarine Aquatic Bed',24:'Tundra',25:'Perennial Ice/Snow'}
CROSS={0:'unknown',1:'unknown',2:'developed',3:'developed',4:'developed',5:'meadow',6:'meadow',7:'meadow',8:'meadow',9:'forest',10:'forest',11:'forest',12:'meadow',13:'forest',14:'marsh',15:'marsh',16:'forest',17:'marsh',18:'marsh',19:'sand',20:'meadow',21:'water',22:'water',23:'water',24:'meadow',25:'unknown'}
water=json.load(open(OUT/'barataria-water.geojson'))['features'];nld=json.load(open(OUT/'barataria-infrastructure.geojson'))['features']
FEDERAL={'New Orleans West Bank'}  # USACE Hurricane and Storm Damage Risk Reduction System levees in these windows
def request(url):
 with urllib.request.urlopen(url,timeout=45)as r:return json.load(r)
def sample_job(job):
 pid,offset,points=job
 params={'f':'json','geometry':json.dumps({'points':points,'spatialReference':{'wkid':4326}},separators=(',',':')),'geometryType':'esriGeometryMultipoint','returnFirstValueOnly':'true','mosaicRule':json.dumps({'mosaicMethod':'esriMosaicLockRaster','lockRasterIds':[83],'mosaicOperation':'MT_FIRST'}),'renderingRule':'{"rasterFunction":"None"}','interpolation':'RSP_NearestNeighbor'}
 cached=RAW/f'ccap-{pid}-{offset:04}.json'  # reuse a saved response: the build runs offline
 result=json.loads(cached.read_text()) if cached.exists() else request(BASE+'/getSamples?'+urllib.parse.urlencode(params))
 if 'error'in result:raise RuntimeError(result['error'])
 (RAW/f'ccap-{pid}-{offset:04}.json').write_text(json.dumps(result,separators=(',',':')))
 values=[None]*len(points)
 for s in result.get('samples',[]):
  k=s.get('locationId');v=s.get('value');assert s.get('rasterId')==83
  if k is not None:values[k]=int(float(v)) if v!='NoData' else 0
 if None in values:raise RuntimeError(f'Incomplete C-CAP samples for {pid}, batch {offset}')
 return pid,offset,values

def inside(p,rings):
 yes=False
 for ring in rings:
  j=len(ring)-1
  for i,b in enumerate(ring):
   a=ring[j]
   if(a[1]>p[1])!=(b[1]>p[1])and p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]:yes=not yes
   j=i
 return yes

def intersects(a,b):return a[0]<=b[2]and a[2]>=b[0]and a[1]<=b[3]and a[3]>=b[1]

def cell(p,b):return int((b[3]-p[1])/(b[3]-b[1])*H)*W+int((p[0]-b[0])/(b[2]-b[0])*W)

coords={};values={};jobs=[]
for pid,name,bbox,desc in PLACES:
 points=[[round(bbox[0]+(x+.5)/W*(bbox[2]-bbox[0]),7),round(bbox[3]-(y+.5)/H*(bbox[3]-bbox[1]),7)]for y in range(H)for x in range(W)]
 coords[pid]=points;values[pid]=[None]*(W*H)
 for offset in range(0,len(points),90):jobs.append((pid,offset,points[offset:offset+90]))
with concurrent.futures.ThreadPoolExecutor(max_workers=4)as pool:
 for pid,offset,vs in pool.map(sample_job,jobs):values[pid][offset:offset+len(vs)]=vs;print(pid,offset,flush=True)
places=[]
for pid,name,bbox,desc in PLACES:
 fs=[f for f in water if intersects(f['bbox'],bbox)]
 tiles=[]
 for i,(p,code)in enumerate(zip(coords[pid],values[pid])):
  matches=[f for f in fs if f['bbox'][0]<=p[0]<=f['bbox'][2]and f['bbox'][1]<=p[1]<=f['bbox'][3]and inside(p,f['geometry']['coordinates'])]
  kind=CROSS[code];mappedWater=bool(matches)
  if mappedWater:kind='water'
  tiles.append({'type':kind,'coverCode':code,'coverName':NAMES[code],'mappedWater':mappedWater,'waterName':next((f['properties']['name']for f in matches if f['properties']['name']),''),'waterIds':[f['properties']['id']for f in matches],'longitude':p[0],'latitude':p[1]})
 # Preserve real defense alignments at cell scale; retain the mapped underlying cover.
 seen=set()
 for feature in nld:
  if feature['properties']['layer']not in[11,12]:continue
  for path in feature['geometry'].get('coordinates',[]):
   if not isinstance(path,list):continue
   for a,b in zip(path,path[1:]):
    steps=max(1,int(max(abs(a[0]-b[0])/(bbox[2]-bbox[0])*W,abs(a[1]-b[1])/(bbox[3]-bbox[1])*H)*3))
    if steps>5000:continue
    for n in range(steps+1):
     p=[a[0]+(b[0]-a[0])*n/steps,a[1]+(b[1]-a[1])*n/steps]
     if not(bbox[0]<=p[0]<bbox[2]and bbox[1]<p[1]<=bbox[3]):continue
     i=cell(p,bbox)
     if i<0 or i>=W*H:continue
     t=tiles[i]
     # Mixed developed/water cells retain cover rather than erasing it with a line symbol.
     t['mappedDefense']=True;t['defenseLayer']=feature['properties']['layer'];t['defenseSystem']=feature['properties'].get('SYSTEM_NAME')or''
     if t['type']not in['water','developed','unknown','levee']:
      t['underlyingType']=t['type'];t['type']='levee';seen.add(i)
     # The federal hurricane levee is continuous: drainage canals are pumped over it or gated shut in
     # a storm (the Estelle pump stations sit on this line). At 309 m a canal cell would otherwise
     # punch a hole in the wall. Canals through local levees stay open.
     elif t['type']=='water'and t['defenseSystem']in FEDERAL:
      t['underlyingType']='water';t['type']='levee';t['pumpedCanal']=True;seen.add(i)
 places.append({'id':pid,'name':name,'description':desc,'bbox':bbox,'width':W,'height':H,'tiles':tiles,'sourceRasterId':83,'coverYear':2021,'waterVintage':2025,'defenseRetrieved':'2026-11-09','sampling':'NOAA 30m land-cover class sampled at each coarser tile center; Census polygon-center water overrides; USACE defenses rasterized to intersecting cells. Mixed-cell uncertainty remains.','cellSizeMeters':[round((bbox[2]-bbox[0])*111320*math.cos(math.radians((bbox[1]+bbox[3])/2))/W),round((bbox[3]-bbox[1])*111320/H)],'boundsUnchangedBySeed':True})
 print(name,'cover counts',{t:sum(x['type']==t for x in tiles)for t in set(x['type']for x in tiles)},'defense cells',len(seen))
result={'version':1,'retrieved':'2026-11-10','source':'NOAA C-CAP Regional Land Cover, 2021 (raster 83); Census TIGER/Line AREAWATER 2025; USACE NLD snapshot 2026-11-09.','sources':{'noaa':BASE,'noaaMetadata':'https://www.fisheries.noaa.gov/inport/item/74032','census':'https://www2.census.gov/geo/tiger/TIGER2025/AREAWATER/','nld':'https://nld.sec.usace.army.mil/data-services/services/'},'crosswalk':CROSS,'coverClasses':NAMES,'places':places,'limitations':['Mixed-vintage datasets are not a contemporaneous condition survey.','Each tile samples a 30m source pixel at its center, rather than aggregating all land cover in its footprint.','Forested wetlands use the forest symbol; scrub and emergent wetlands use marsh. Shore is not necessarily sand; other open land is not necessarily meadow.','Developed cells are land-cover classes, not individual buildings or residents.','Elevation, salinity, source boundary conditions, tree ages, events and intervention effects are game assumptions.']}
(OUT/'playable-places.json').write_text(json.dumps(result,separators=(',',':')))
print('Saved',OUT/'playable-places.json')
