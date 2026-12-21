from pathlib import Path
import numpy as np, manifold3d as m, zlib,base64
root=Path(__file__).resolve().parents[1]/'models'/'R05'
def read(p):
 t=np.frombuffer(p.read_bytes(),dtype=np.dtype([('n','3f'),('p','(3,3)f'),('a','u2')]),offset=84)['p']
 v,f=np.unique(t.reshape(-1,3),axis=0,return_inverse=True)
 return m.Manifold(m.Mesh(v.copy(),f.reshape(-1,3).astype('uint32')))
def repeat(b,axis,n):
 if n==2:return b
 a=[0,0,0];a[axis]=1
 right,rest=b.split_by_plane(a,21)
 mid,left=rest.split_by_plane(a,-21)
 shift=lambda obj,k:obj.translate([k*j for j in a])
 return m.Manifold.batch_boolean([shift(left,-21*(n-2)),shift(right,21*(n-2))]+[shift(mid,42*i-21*(n-2)) for i in range(n-1)],m.OpType.Add).simplify(0.00001)
def pack(b,w,d):
 assert b.status()==m.Error.NoError and len(b.decompose())==1,(b.status(),w,d,len(b.decompose()))
 mesh=b.to_mesh()
 v=mesh.vert_properties[:,:3].astype('<f4');f=mesh.tri_verts.astype('<u4')
 assert np.array_equal(np.ptp(v,axis=0)[:2],[42*w,42*d])
 assert len(np.unique(v,axis=0))==len(v),(w,d,'duplicate')
 assert np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1).min()>0
 data=np.array([len(v)],dtype='<u4').tobytes()+v.tobytes()+f.tobytes()
 return base64.b64encode(zlib.compress(data,7)).decode()
catalog={}
for name in ('Base-2x2','PETG-rim','PETG-foot'):
 base=read(root/(name+'.stl'))
 for w in range(1,7):
  wide=repeat(base,0,w)
  for d in range(1,w+1):
   b=repeat(wide,1,d)
   print(name,w,d,b.num_tri(),flush=True)
   catalog.setdefault(f'{w}x{d}',[]).append(pack(b,w,d))
import json
for size,parts in catalog.items():
 (root/(size+'.js')).write_text('globalThis.R05data["'+size+'"]='+json.dumps(parts)+';\n')


keys={k:[base64.b64encode(f.read_bytes()).decode() for f in sorted(root.glob(k+'-*.stl'))] for k in ('R04','TPU')}
assert all(len(items)==3 for items in keys.values())
(root/'keys.js').write_text('globalThis.R05keys='+json.dumps(keys)+';\n')
