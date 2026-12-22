const fs=require('node:fs');
global.fflate=require('../vendor/index.js');
require('../models/R05/profiles.js');require('../models/R05/keys.js');require('../models.js');
(async()=>{
 for(let w=1;w<=6;w++)for(let d=1;d<=w;d++){
 require('../models/R05/'+w+'x'+d+'.js');
 for(let part=0;part<3;part++) {
  const m=await R05.tile(w,d,part);R05.stl(m);
 }
 }
 const assert=require('node:assert/strict');
 assert(require('./stamp.cjs').current(),'index.html has old versions. Run: node tools/stamp.cjs');
 assert.equal(R05.capacity(6,5),1);
 assert.equal(R05.capacity(5,6,true),9);
 assert.equal(R05.capacity(6,6,true),1);
 assert.equal(R05.capacity(5,4),10);
 assert.equal(R05.keyLimit('PETG'),134);
 await assert.rejects(R05.stack(6,5,10));
 const center=fflate.unzipSync(await R05.stack(6,5,9));
 const cfg=JSON.parse(fflate.strFromU8(center['Metadata/project_settings.config']));
 assert.equal(cfg.bottom_shell_layers,'205');
 assert.equal(cfg.top_shell_layers,'205');
 assert.deepEqual(cfg.filament_tower_interface_pre_extrusion_dist,['1','1','1']);
 const meta=fflate.strFromU8(center['Metadata/model_settings.config']);
 assert.equal(meta.match(/PETG separator/g).length,8);
 assert.equal(meta.match(/PLA tile/g).length,9);
 // Corner anchors: one more part, closed, inside the tile's footprint, and none on a single tile.
 const part=async(...a)=>fflate.strFromU8(fflate.unzipSync(await R05.stack(...a))['Metadata/model_settings.config']).match(/Corner anchors/g);
 assert.equal((await part(5,4,3,true)).length,1);
 assert.equal(await part(5,4,3),null);
 assert.equal(await part(5,4,1,true),null);
 const mesh=R05.anchorMesh(4,5,3), edges=new Map();
 for(let i=0;i<mesh.f.length;i+=3)for(let j=0;j<3;j++){const a=mesh.f[i+j],b=mesh.f[i+(j+1)%3];edges.set(a+'/'+b,(edges.get(a+'/'+b)||0)+1);}
 for(const [e,n] of edges){assert.equal(n,1);assert.equal(edges.get(e.split('/').reverse().join('/')),1);}
 for(let i=0;i<mesh.v.length;i+=3)assert(Math.abs(mesh.v[i])<84&&Math.abs(mesh.v[i+1])<105&&mesh.v[i+2]>=0&&mesh.v[i+2]<=9.8+1e-9);
 const plates=[5,4,4].flatMap((d,i)=>Array.from({length:5},(_,j)=>({w:5,d,x:j*5,y:[0,5,9][i],n:i*5+j+1,printed:i===0})));
 const l=R05.layout(plates);
 assert.equal(l.qty,80);assert.equal(l.seams.length,22);
 const kit=fflate.unzipSync(await R05.kit(l,3,'PETG',1));
 const guide=fflate.strFromU8(kit['START HERE.txt']);
 assert.match(guide,/3 x R05-5x4-SOLID-3up/);
 assert.match(guide,/1 x R05-5x5-SOLID-2up/);
 const left=fflate.unzipSync(await R05.kit(l,3,'PETG',1,true,10));
 assert(!Object.keys(left).some(k=>k.includes('5x5')));
 assert(Object.keys(left).some(k=>k.includes('70pcs')));
 console.log(Object.keys(kit));
 if(process.argv[2]){
 for(const [name,data] of Object.entries(kit))if(name.endsWith('.3mf'))fs.writeFileSync(process.argv[2]+'/'+name.slice(4),data);
 for(const [w,d,n] of [[2,2,3],[5,4,3],[5,5,3],[6,6,1],[6,4,2],[1,1,1]]) fs.writeFileSync(process.argv[2]+'/'+w+'x'+d+'.3mf',await R05.stack(w,d,n));
 for(const mat of Object.keys(R05.fit))fs.writeFileSync(process.argv[2]+'/'+mat+'.3mf',R05.keys(mat,[0,1,2]));
 }
})()
