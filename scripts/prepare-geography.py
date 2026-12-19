"""Extract a bounded, simplified Census TIGER/Line water map using Python stdlib.
Raw ZIP archives are retained locally. No invented shoreline or water geometry.
"""
import json,struct,zipfile,pathlib,math
ROOT=pathlib.Path(__file__).resolve().parents[1]
BBOX=[-90.48,29.35,-89.80,30.06]
FOCUS=[-90.245,29.705,-90.035,29.875]

def records(dbf):
 count=struct.unpack_from('<I',dbf,4)[0];header,length=struct.unpack_from('<HH',dbf,8);fields=[];p=32
 while dbf[p]!=13:
  name=dbf[p:p+11].split(b'\0')[0].decode();size=dbf[p+16];fields.append((name,size));p+=32
 for n in range(count):
  row=dbf[header+n*length:header+(n+1)*length];pos=1;obj={}
  for name,size in fields:obj[name]=row[pos:pos+size].decode('utf-8','replace').strip();pos+=size
  yield obj

def polys(shp):
 pos=100
 while pos<len(shp):
  length=struct.unpack_from('>i',shp,pos+4)[0]*2;body=shp[pos+8:pos+8+length];pos+=8+length
  if len(body)<44 or struct.unpack_from('<i',body)[0]!=5:yield None;continue
  bounds=list(struct.unpack_from('<4d',body,4));parts,n=struct.unpack_from('<2i',body,36)
  starts=list(struct.unpack_from('<'+'i'*parts,body,44))+[n];offset=44+4*parts
  points=[list(struct.unpack_from('<2d',body,offset+j*16)) for j in range(n)]
  yield bounds,[points[starts[j]:starts[j+1]] for j in range(parts)]

def intersects(a,b):return a[0]<=b[2] and a[2]>=b[0] and a[1]<=b[3] and a[3]>=b[1]

def simplify(points,eps):
 if len(points)<5:return points
 # Radial thinning keeps smaller channels while bounding payload size.
 out=[points[0]]
 for p in points[1:-1]:
  if (p[0]-out[-1][0])**2+(p[1]-out[-1][1])**2>eps**2:out.append(p)
 out.append(points[-1]);return out if len(out)>=4 else points
features=[]
for archive in sorted((ROOT/'data-source').glob('water-*.zip')):
 with zipfile.ZipFile(archive) as z:
  shp=z.read(next(n for n in z.namelist() if n.endswith('.shp')));dbf=z.read(next(n for n in z.namelist() if n.endswith('.dbf')))
  for geo,props in zip(polys(shp),records(dbf)):
   if geo is None:continue
   bbox,rings=geo
   if not intersects(bbox,BBOX):continue
   close=intersects(bbox,FOCUS)
   rings=[[[round(x,6),round(y,6)] for x,y in simplify(r,0.000025 if close else 0.00012)] for r in rings]
   features.append({'type':'Feature','properties':{'name':props.get('FULLNAME',''),'id':props.get('HYDROID',''),'parish':archive.stem.split('-')[-1]},'geometry':{'type':'Polygon','coordinates':rings},'bbox':bbox})
collection={'type':'FeatureCollection','bbox':BBOX,'focus':FOCUS,'source':'U.S. Census Bureau, 2025 TIGER/Line AREAWATER, parishes 22051 / 22057 / 22075 / 22089; NAD83 coordinates displayed as geographic longitude/latitude at prototype scale.','features':features}
(ROOT/'dist/data/barataria-water.geojson').write_text(json.dumps(collection,separators=(',',':')))
print('Water polygons:',len(features),'bytes:',(ROOT/'dist/data/barataria-water.geojson').stat().st_size)
for f in features:
 if intersects(f['bbox'],FOCUS) and f['properties']['name']:print(f['properties']['name'],[round(v,5) for v in f['bbox']])
# Rasterize only water geometry. Non-water habitat and salinity remain explicit game assumptions.
FOCUS=[-90.28,29.715,-90.015,29.895]
W,H=96,76
collection['focus']=FOCUS
(ROOT/'dist/data/barataria-water.geojson').write_text(json.dumps(collection,separators=(',',':')))
def cell(p):
 x=min(W-1,max(0,int((p[0]-FOCUS[0])/(FOCUS[2]-FOCUS[0])*W)))
 y=min(H-1,max(0,int((FOCUS[3]-p[1])/(FOCUS[3]-FOCUS[1])*H)))
 return y*W+x

def inside(p,rings):
 result=False
 for ring in rings:
  j=len(ring)-1
  for i in range(len(ring)):
   a,b=ring[j],ring[i]
   if (a[1]>p[1])!=(b[1]>p[1]) and p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]:result=not result
   j=i
 return result
mask=[0]*(W*H)
focusFeatures=[f for f in features if intersects(f['bbox'],FOCUS)]
featureCells={}
for f in focusFeatures:
 bbox=f['bbox'];rings=f['geometry']['coordinates'];ids=set()
 a=cell([bbox[0],bbox[3]]);b=cell([bbox[2],bbox[1]])
 for y in range(a//W,b//W+1):
  for x in range(a%W,b%W+1):
   p=[FOCUS[0]+(x+.5)/W*(FOCUS[2]-FOCUS[0]),FOCUS[3]-(y+.5)/H*(FOCUS[3]-FOCUS[1])]
   if inside(p,rings):ids.add(y*W+x)
 # Preserve narrow mapped channels/shorelines intersecting cells via source vertices.
 for ring in rings:
  for p in ring:
   if FOCUS[0]<=p[0]<=FOCUS[2] and FOCUS[1]<=p[1]<=FOCUS[3]:ids.add(cell(p))
 for i in ids:mask[i]=1
 featureCells[f['properties']['id']]=ids
specs=[
 ('A','Twelve Acre Canal','110469043541','Twelve Acre Cnl',[-90.1135,29.8645],'fill'),
 ('B','Millaudon north','', 'Millaudon Cnl',[-90.117,29.869],'gap'),
 ('C','Millaudon south','', 'Millaudon Cnl',[-90.115,29.856],'fill'),
 ('D','Waggaman north','', 'Waggaman Cnl',[-90.205,29.874],'gap'),
 ('E','Waggaman south','', 'Waggaman Cnl',[-90.18,29.849],'fill'),
 ('F','California Company Canal','', 'California Co Cnl',[-90.105,29.735],'gap'),
 ('G','Pipeline Canal','', 'Pipeline Cnl',[-90.052,29.756],'fill'),
 ('H','Hero Canal','', 'Hero Cnl',[-90.046,29.794],'gap')]
sites=[]
for key,name,hydroid,match,p,kind in specs:
 candidates=[f for f in focusFeatures if f['properties']['name']==match]
 f=min(candidates,key=lambda f:min((q[0]-p[0])**2+(q[1]-p[1])**2 for r in f['geometry']['coordinates'] for q in r))
 point=min((q for r in f['geometry']['coordinates'] for q in r),key=lambda q:(q[0]-p[0])**2+(q[1]-p[1])**2)
 center=cell(point);cx,cy=center%W,center//W
 ids=sorted(featureCells[f['properties']['id']],key=lambda i:(i%W-cx)**2+(i//W-cy)**2)
 cells=[i for i in ids if (i%W-cx)**2+(i//W-cy)**2<=20][:10]
 # Work bank segments are assumed barriers on lateral water/land interfaces.
 edges=[]
 for i in cells:
  x,y=i%W,i//W
  for j in [i-1 if x else -1,i+1 if x<W-1 else -1,i-W if y else -1,i+W if y<H-1 else -1]:
   if j>=0 and not mask[j]:edges.append([i,j])
 sites.append({'id':key,'name':name,'kind':kind,'point':point,'cell':center,'cells':cells,'edges':edges,'hydroid':f['properties']['id'],'mappedName':f['properties']['name'],'cost':2 if kind=='fill' else 1,'status':'Hypothetical intervention on a mapped waterway; spoil-bank position, condition and work eligibility unverified.'})
 print('Site',key,name,kind,'cells',len(cells),'bank edges',len(edges))
(ROOT/'dist/data/barataria-grid.json').write_text(json.dumps({'width':W,'height':H,'bbox':FOCUS,'water':mask,'sites':sites,'assumptions':'Water cells are rasterized Census geometry, including thin features retained at one-cell width. Every non-water cell is assumed wetland for this counterfactual experiment; this is not mapped vegetation. Source boundaries, salinity and bank edges are uncalibrated scenarios. Work sites are not verified existing structures.'},separators=(',',':')))
