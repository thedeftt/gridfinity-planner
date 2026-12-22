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
 for(const [mesh,X,Y] of [[R05.insideAnchorMesh(4,5,3),84,105],[R05.anchorMesh(4,5,3),80.01,110.01]]){
 const edges=new Map();
 for(let i=0;i<mesh.f.length;i+=3)for(let j=0;j<3;j++){const a=mesh.f[i+j],b=mesh.f[i+(j+1)%3];edges.set(a+'/'+b,(edges.get(a+'/'+b)||0)+1);}
 for(const [e,n] of edges){assert.equal(n,1);assert.equal(edges.get(e.split('/').reverse().join('/')),1);}
 for(let i=0;i<mesh.v.length;i+=3)assert(Math.abs(mesh.v[i])<X&&Math.abs(mesh.v[i+1])<Y&&mesh.v[i+2]>=0&&mesh.v[i+2]<=9.8+1e-9);
 }
  // Default anchors: tested posts on the 5x4 pair (4 x 4 x 5.2 mm, 1 mm off the edge, tabs 4.6 to 5.2 mm), on the bed for every size.
 {const m=R05.anchorMesh(4,5,2),p=[];for(let i=0;i<m.v.length;i+=3)p.push(m.v.slice(i,i+3).map(n=>+n.toFixed(3)).join());
 for(const c of ['76,106,0','80,110,5.2','77.65,104.7,4.6','78.35,105.3,5.2','77,105.08,4.6','79,106.5,5.2'])assert(p.includes(c),c);}
 for(let w=1;w<=6;w++)for(let d=w;d<=6;d++){if(R05.capacity(w,d,true)<2)continue;
  const m=R05.anchorMesh(w,d,2),x0=w*d===30?128:w===5?137:108,y0=w*d===30?128:w===5&&d===5?109:128,tower=w*d===30||w===5?999:217;
  for(let i=0;i<m.v.length;i+=3){const x=m.v[i]+x0,y=m.v[i+1]+y0;assert(x>=1&&x<=255&&x<tower&&y>=1&&y<=255,[w,d,x,y].join());}}
 // Connectors: Fit B is the exact mesh that was printed and tested (two dots). Update the hash only for a newly tested key.
 {const {v,f}=(a=>{const dv=new DataView(a.buffer,a.byteOffset),v=[],f=[];for(let k=84;k<a.length;k+=50)for(let j=0;j<9;j++){if(j%3===0)f.push(v.length/3);v.push(dv.getFloat32(k+12+4*j,true));}return {v,f};})(R05.key('PETG',1));
 const tri=[];for(let i=0;i<f.length;i+=3){const p=[0,1,2].map(j=>v.slice(3*f[i+j],3*f[i+j]+3).map(n=>(Math.round(n*1e4)/1e4+0).toFixed(4)).join(' ')),s=p.indexOf([...p].sort()[0]);tri.push([p[s],p[(s+1)%3],p[(s+2)%3]].join('|'));}
 assert.equal(require('node:crypto').createHash('sha1').update(tri.sort().join()).digest('hex'),'89d24096c7b207c48a8e4fce623ee929aa36ace3');
 assert.equal(fflate.strFromU8(fflate.unzipSync(R05.keys('PETG',[1]))['3D/3dmodel.model']).match(/transform="([^"]*)"/)[1].split(' ').slice(0,9).join(),'1,0,0,0,1,0,0,0,1');}
 // Spacers: strips plus tiles fill the drawer with 0.5 mm of play, and every strip fits the bed.
 require('../spacers.js');
 for(const [w,d] of [[1057.3,555.6],[500.1,555],[495.3,391.2],[1057.3,546.6],[251.9,293.9]])for(const corner of [false,true]){
  const cols=Math.floor(w/42),rows=Math.floor(d/42),lx=w-cols*42,ly=d-rows*42;
  const G={g:42,cols,rows,lx,ly,ox:corner?0:lx/2,oy:corner?0:ly/2}, sp=Spacers.layout(G,w,d,corner,250);
  const sum=side=>sp.strips.filter(s=>s.side===side), thick=side=>sum(side)[0]?.thick||0;
  if(corner)assert(!sum('left').length&&!sum('back').length);
  if(sum('right').length)assert(Math.abs(cols*42+thick('left')+thick('right')+.5-w)<.02);
  if(sum('front').length){
   assert(Math.abs(rows*42+thick('front')+thick('back')+.5-d)<.02);
   assert(Math.abs(sum('front').reduce((a,s)=>a+s.len,0)+1-w)<.05);
  }
  assert(sp.strips.every(s=>s.len<=250&&s.thick>=1.2));
  for(const bed of Spacers.beds(sp.strips,250))bed.forEach(({s,y},i)=>{assert(Math.abs(y)+s.thick/2<=125.01);if(i)assert(y-s.thick/2-(bed[i-1].y+bed[i-1].s.thick/2)>4.9);});
  assert.equal(Spacers.beds(sp.strips,250).flat().length,sp.strips.length);
 }
 const strip=Spacers.box(200,7), sides=new Set();
 let volume=0;
 for(let i=0;i<strip.f.length;i+=3){
  const [a,b,c]=[0,1,2].map(j=>strip.v.slice(3*strip.f[i+j],3*strip.f[i+j]+3));
  volume+=(a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
  for(let j=0;j<3;j++)sides.add(strip.f[i+j]+'/'+strip.f[i+(j+1)%3]);
 }
 assert(Math.abs(volume-200*7*4.2)<1e-6);
 assert.equal(sides.size,36);for(const e of sides)assert(sides.has(e.split('/').reverse().join('/')));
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
 // Kit with spacers: every strip listed, printed drawers skipped in a remaining-only kit, same names kept apart.
 const G={g:42,cols:25,rows:13,lx:7.3,ly:9.6,ox:0,oy:0}, strips=Spacers.layout(G,1057.3,555.6,true,250).strips;
 const row={name:'Top',file:'Spacers-Top',corner:true,strips,printed:false}, extra=Spacers.kit([row,{...row}],250,false);
 assert.equal(extra.qty,16);assert.deepEqual(extra.prints,['Spacers-Top.3mf','Spacers-Top-2.3mf']);
 assert.equal(Spacers.kit([{...row,printed:true}],250,true).qty,0);
 const full=fflate.unzipSync(await R05.kit(l,3,'PETG',1,false,0,false,false,Spacers.kit([row],250,false)));
 const text=fflate.strFromU8(full['START HERE.txt']);
 assert(full['X2D/Spacers-Top.3mf']&&full['STL/Spacer-211.26x9.1.stl']);
 assert.match(text,/1 x Spacers-Top.3mf/);assert.match(text,/5 x front: Spacer-211.26x9.1/);
 assert.equal(Object.keys(full).length,Object.keys(kit).length+3);
 console.log(Object.keys(kit));
 if(process.argv[2]){
 for(const [name,data] of Object.entries(kit))if(name.endsWith('.3mf'))fs.writeFileSync(process.argv[2]+'/'+name.slice(4),data);
 for(const [w,d,n] of [[2,2,3],[5,4,3],[5,5,3],[6,6,1],[6,4,2],[1,1,1]]) fs.writeFileSync(process.argv[2]+'/'+w+'x'+d+'.3mf',await R05.stack(w,d,n));
 for(const mat of Object.keys(R05.fit))fs.writeFileSync(process.argv[2]+'/'+mat+'.3mf',R05.keys(mat,[0,1,2]));
 }
})()
