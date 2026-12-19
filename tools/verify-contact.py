"""Measure the default pair's skinned surfaces, using the Blender BVH.
Run node tools/verify-game.cjs --measure, then run this file in Blender.
The signed distances screen for suspect frames. A negative value can also
come from concave geometry or open edges. They are not ground truth.
"""
import numpy as np, gzip, json
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
work=Path(__file__).resolve().parent.parent/".taptap-dev/contact"
frames=json.loads((work/'poses.json').read_text(encoding='utf-8'))
raw=gzip.decompress((work.parent.parent/'catcity-3d/cat.bin').read_bytes())
n,ne=map(int,np.frombuffer(raw,dtype='<u4',count=2))
verts=np.frombuffer(raw,dtype='<i2',offset=8,count=n*12).reshape((-1,12))[:,:3].astype(float)/60000
geo=np.ones((n,4));geo[:,:3]=verts
dat=np.frombuffer(raw,dtype='u1',offset=8,count=n*24).reshape((-1,24))
joint=dat[:,14:18]
weights=dat[:,18:22].astype(float)/255
tri=np.frombuffer(raw,dtype='<u2',offset=8+n*24,count=ne).reshape((-1,3)).tolist()
# Paw pads, chest, abdomen, snout
keys=[7,10,13,16,1,0,3]
data=[]
for j in keys:
 test=(joint[:,0]==j)
 if j in (7,10,13,16):test&=verts[:,1]<.04
 if j==3:test&=(verts[:,2]>.225)
 data.append(np.where(test)[0][::max(1,test.sum()//28)])
def evalmesh(f,m):
 mat=np.array(m).reshape((24,4,4))
 dst=np.einsum('ijk,ij->ik',(mat[joint,:,:3]*weights[:,:,None,None]).sum(axis=1),geo)
 return f[:3]+f[3]*dst
result=[]
for k,r in enumerate(frames):
 if r['k']<18 or r['k']>96:continue
 row={j:y for j,y in r.items() if j not in ['m','f']}
 P=[evalmesh(np.array(f),m) for f,m in zip(r['f'],r['m'])]
 for i in [0,1]:
  other=P[1-i]
  Q=BVHTree.FromPolygons(other.tolist(),tri,all_triangles=True)
  def gap(p):
   xyz,norm,idx,d=Q.find_nearest(Vector(p))
   if (Vector(p)-xyz).dot(norm)<0:return -d
   return d
  gaps=[]
  for sel in data:
   pts=P[i][sel]
   ds=np.array([gap(q) for q in pts])
   _,_,poly,dist=Q.find_nearest(Vector(pts.mean(axis=0)))
   hit=int(joint[tri[poly][0],0])
   gaps.append([round(1000*x,1) for x in [gap(pts.mean(axis=0)),ds.min(),np.percentile(ds,15),ds.max()]]+[hit])
  row[str(i)]=gaps
 result.append(row)
(work/'distances.json').write_text(json.dumps(result),encoding='utf-8')
# Thresholds are game-world millimetres, tuned to a paw pad on this model.
near=[]
suspect=[]
for row in result:
 count=0
 for c in ['0','1']:
  for j,values in enumerate(row[c][:2]):
   center,deep,p15,high,other=values
   if abs(center)<46 or abs(p15)<24:count+=1
   if -88<center<-13 and p15<-26:
    suspect.append([row['style'],row['sign'],row['win'],row['k'],int(c),j,other])
 near.append(count)
report={'frames':len(result),'frontPads':4*len(result),'atLeastOne':sum(c>0 for c in near),
 'atLeastTwo':sum(c>=2 for c in near),'reviewPads':len(suspect)}
print('CONTACT QA',report)
(work/'summary.json').write_text(json.dumps({**report,'review':suspect},indent=2),encoding='utf-8')
assert len(result)==948 and report['atLeastOne']==len(result) and report['reviewPads']<100
