# Builds models/R05/keys.js from the plain key STLs, with recessed dots on top: A has 1, B has 2, C has 3.
# The dots are the same as on the tested connectors. Needs numpy and manifold3d.
# python tools/keys.py [folder with numpy and manifold3d]
import sys,struct,json,base64
sys.path[:0]=sys.argv[1:2]
from pathlib import Path
import numpy as np, manifold3d as m
root=Path(__file__).resolve().parents[1]/'models'/'R05'
def read(p):
 t=np.frombuffer(p.read_bytes(),dtype=np.dtype([('n','3f'),('p','(3,3)f'),('a','u2')]),offset=84)['p']
 v,f=np.unique(t.reshape(-1,3),axis=0,return_inverse=True)
 return m.Manifold(m.Mesh(v.copy(),f.reshape(-1,3).astype('uint32')))
def dotted(p,count):
 a=read(p);before=a.volume()
 for y in (3.5,5.9,-3.5)[:count]:a-=m.Manifold.cylinder(.8,.69,quality=24).translate((0,y,1.4))
 assert a.status()==m.Error.NoError and len(a.decompose())==1 and .58<(before-a.volume())/count<.61,p
 mesh=a.to_mesh();v=mesh.vert_properties[:,:3]
 out=struct.pack('<80sI',b'R05 key',len(mesh.tri_verts))
 for t in v[mesh.tri_verts]:
  n=np.cross(t[1]-t[0],t[2]-t[0]).astype(float);out+=struct.pack('<12fH',*(n/np.linalg.norm(n)),*t.flatten(),0)
 return base64.b64encode(out).decode()
keys={k:[dotted(f,i+1) for i,f in enumerate(sorted(root.glob(k+'-*.stl')))] for k in ('R04','TPU')}
assert all(len(items)==3 for items in keys.values())
(root/'keys.js').write_text('globalThis.R05keys='+json.dumps(keys)+';\n',newline='\n')
