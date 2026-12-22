// The CAD and profile tables are versioned together. No plan data enters a 3MF.
globalThis.R05data = {};
globalThis.R05 = (() => {
  const rev = 'R05', pitch = 42, limit = 6, thickness = 4.2;
  const fit = { PLA:[0,.05,.10], PETG:[0,.05,.10], TPU:[.05,.10,.15] };
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const text = s => fflate.strToU8(s);
  const zip = files => fflate.zipSync(files, { level: 4 });
  const requests = new Map();
  function load(id) {
    if (R05data[id]) return Promise.resolve();
    if (!requests.has(id)) requests.set(id, new Promise((resolve,reject) => {
      const el = document.createElement('script');
      el.src = 'models/'+rev+'/'+id+'.js?v='+(document.querySelector('meta[name=version]')?.content||'');
      el.onload = () => resolve();
      el.onerror = () => { requests.delete(id); reject(Error('Could not load the '+id+' model. Check your connection and retry.')); };
      document.head.append(el);
    }));
    return requests.get(id);
  }
  function check(w,d) {
    if (![w,d].every(n => Number.isInteger(n) && n>=1 && n<=limit)) throw Error('Choose 1–6 cells per side for R05.');
  }
  async function tile(w,d,part=0) {
    check(w,d);
    const id = Math.max(w,d)+'x'+Math.min(w,d);
    await load(id);
    const raw = fflate.unzlibSync(bytes(R05data[id][part]));
    const n = new DataView(raw.buffer,raw.byteOffset).getUint32(0,true);
    const v = new Float32Array(raw.buffer,raw.byteOffset+4,n*3);
    const f = new Uint32Array(raw.buffer,raw.byteOffset+4+n*12,(raw.length-4-n*12)/4);
    if (w<d) for(let i=0;i<v.length;i+=3) [v[i],v[i+1]]=[-v[i+1],v[i]];
    return {v,f};
  }
  function stl({v,f}) {
    const buf = new Uint8Array(84+50*f.length/3), dv = new DataView(buf.buffer);
    dv.setUint32(80,f.length/3,true);
    const sub = (a,b) => [0,1,2].map(i => v[3*a+i]-v[3*b+i]);
    for(let i=0,k=84;i<f.length;i+=3,k+=50) {
      const a=sub(f[i+1],f[i]), b=sub(f[i+2],f[i]);
      const n=[0,1,2].map(j=>a[(j+1)%3]*b[(j+2)%3]-a[(j+2)%3]*b[(j+1)%3]);
      const len=Math.hypot(...n);
      if(!len) throw Error('Invalid mesh triangle');
      for(let j=0;j<3;j++) dv.setFloat32(k+j*4,n[j]/len,true);
      for(let j=0;j<9;j++) dv.setFloat32(k+12+j*4,v[3*f[i+Math.floor(j/3)]+j%3],true);
    }
    return buf;
  }
  function key(mat,i) {
    if(!fit[mat] || ![0,1,2].includes(i)) throw Error('Unknown key');
    return bytes(R05keys[mat==='TPU'?'TPU':'R04'][i]);
  }
  function keyMesh(mat,index) {
    const a=key(mat,index), dv=new DataView(a.buffer), ids=new Map(),v=[],f=[];
    for(let k=84;k<a.length;k+=50) for(let j=0;j<3;j++){
      const p=[0,1,2].map(l=>dv.getFloat32(k+12+j*12+l*4,true));
      const tag=p.join(',');
      if(!ids.has(tag)){ids.set(tag,v.length/3);v.push(...p);}
      f.push(ids.get(tag));
    }
    return {v,f};
  }
  // Match one half-pocket per interior cell intersection on a shared edge.
  function layout(plates) {
    const edges = new Map(), groups = new Map(), seams=[];
    for(const p of plates) {
      const id=p.w+'x'+p.d;
      if(!groups.has(id)) groups.set(id,{w:p.w,d:p.d,total:0,left:0});
      const g=groups.get(id);g.total++;if(!p.printed)g.left++;
      function edge(axis,x,y,len) {
        const tag=[axis,x,y,len].join('/');
        if(edges.has(tag)) seams.push({a:edges.get(tag),b:p.n,qty:len-1});
        else edges.set(tag,p.n);
      }
      edge('x',p.x,p.y,p.w);edge('x',p.x,p.y+p.d,p.w);
      edge('y',p.x,p.y,p.d);edge('y',p.x+p.w,p.y,p.d);
    }
    return {groups:[...groups.values()],seams,qty:seams.reduce((a,s)=>a+s.qty,0)};
  }
  function project(objects,mat,stack,tx=185,center=false) {
    const profile=R05profiles[mat==='TPU'?'Mo-TPU':'Solid'];
    const s=structuredClone(profile.settings);
    const fil=mat==='TPU'?1:mat==='PETG'?2:3;
    if(mat==='PETG') s.filament_map[1]='1';
    Object.assign(s,{enable_prime_tower:stack?'1':'0',wipe_tower_x:[String(tx)],wipe_tower_y:[tx===140?'222':'145'],
      prime_tower_width:'30',prime_tower_brim_width:'2',interface_shells:'1',
      bottom_shell_layers:'67',top_shell_layers:'67',enable_support:'0',brim_type:'no_brim'});
    const shells=Math.max(67,23*Math.ceil(objects[0].parts.length/2)-2);
    s.bottom_shell_layers=s.top_shell_layers=String(shells);
    const lead='filament_tower_interface_pre_extrusion_dist';
    if(center){
      Object.assign(s,{brim_width:'5',independent_support_layer_height:'0',initial_layer_infill_speed:Array(6).fill('105'),initial_layer_speed:Array(6).fill('50'),interface_shells:'0',overhang_fan_speed:['30','30','100'],prime_tower_brim_width:'0',wipe_tower_x:['111.95'],wipe_tower_y:['90.49'],wall_generator:'classic',[lead]:Array(3).fill('1')});
      s.different_settings_to_system[0]+=';prime_tower_brim_width;prime_tower_width;enable_prime_tower';
      for(const i of [1,2,3])s.different_settings_to_system[i]=[s.different_settings_to_system[i],lead].filter(Boolean).join(';');
    }
    if(mat!=='tile'&&mat!=='PETG') s.elefant_foot_compensation='0'; // PETG keys keep the setting they were tested with
    const meta=(k,v)=>'<metadata key="'+k+'" value="'+v+'"/>';
    let model='<model xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" unit="millimeter" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021"><metadata name="Application">BambuStudio-02.09.02.65</metadata><metadata name="BambuStudio:3mfVersion">1</metadata><resources>';
    let cfg='<config>',build='<build>',plate='<plate>'+meta('plater_id',1)+meta('filament_map_mode','Manual')+meta('filament_maps',s.filament_map.join(' '))+meta('filament_volume_maps',s.filament_map.map(()=>0).join(' '));
    let id=0;
    objects.forEach(({label,x,y,parts},i)=>{
      const h=1000+i;
      let comp='';
      cfg+='<object id="'+h+'">'+meta('name',label)+meta('extruder',fil)+meta('bottom_shell_layers',shells)+meta('top_shell_layers',shells);
      for(const {mesh:{v,f},z=0,sign=1,name,tool=fil} of parts) {
        id++;
        const lines=['<object id="'+id+'" type="model"><mesh><vertices>'];
        for(let j=0;j<v.length;j+=3) lines.push('<vertex x="'+v[j]+'" y="'+sign*v[j+1]+'" z="'+Math.round((z+sign*v[j+2])*1e6)/1e6+'"/>');
        lines.push('</vertices><triangles>');
        for(let j=0;j<f.length;j+=3)lines.push('<triangle v1="'+f[j]+'" v2="'+f[j+1]+'" v3="'+f[j+2]+'"/>');
        model+=lines.join('')+'</triangles></mesh></object>';
        comp+='<component objectid="'+id+'"/>';
        cfg+='<part id="'+id+'" subtype="normal_part">'+meta('name',name)+meta('extruder',tool)+'<mesh_stat face_count="'+f.length/3+'" edges_fixed="0" degenerate_facets="0" facets_removed="0" facets_reversed="0" backwards_edges="0"/></part>';
      }
      cfg+='</object>';
      model+='<object id="'+h+'" type="model"><components>'+comp+'</components></object>';
      build+='<item objectid="'+h+'" transform="1 0 0 0 1 0 0 0 1 '+x+' '+y+' 0" printable="1"/>';
      plate+='<model_instance>'+meta('object_id',h)+meta('instance_id',0)+meta('identify_id',h+1000)+'</model_instance>';
    });
    const files={
      '[Content_Types].xml':text('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
      '_rels/.rels':text('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
      '3D/3dmodel.model':text(model+'</resources>'+build+'</build></model>'),
      'Metadata/model_settings.config':text(cfg+plate+'</plate></config>'),
      'Metadata/project_settings.config':text(JSON.stringify(s))
    };
    for(const [k,v] of Object.entries(profile.extra))files[k]=text(v);
    if(center){
      const k='Metadata/filament_settings_1.config';
      files[k]=text(JSON.stringify({...JSON.parse(profile.extra[k]),[lead]:['1']}));
    }
    return zip(files);
  }
  // Four snap-off posts beside the stack, 1 mm off the tile, 6 mm in from the corners. Each has a tab into the
  // first three layers (0.6 mm) of every tile above the first. Same shape as the tested 5x4 two-high stack.
  // They stand past the short edges, or past the long ones when the bed has no room there.
  function anchorMesh(w,d,count) {
    const v=[],f=[], ends=d<=5&&w<5;
    const along=(ends?w:d)*pitch/2-6, edge=(ends?d:w)*pitch/2;
    // Box around the post's center line: half width, distance range from the tile edge, height range.
    function box(sa,sb,half,from,to,z0,z1) {
      const o=v.length/3;
      const pts=[[-half,from],[half,from],[half,to],[-half,to]].map(([p,q])=>{
        const s=sa*along+p, t=sb*(edge+q);
        return ends?[s,t]:[t,s];
      });
      const area=pts.reduce((a,[x,y],i)=>{const [p,q]=pts[(i+1)%4];return a+x*q-p*y;},0);
      if(area<0) pts.reverse();
      for(const z of [z0,z1]) for(const [x,y] of pts) v.push(x,y,z);
      f.push(o,o+2,o+1,o,o+3,o+2,o+4,o+5,o+6,o+4,o+6,o+7);
      for(let i=0;i<4;i++){const j=(i+1)%4;f.push(o+i,o+j,o+4+j,o+i,o+4+j,o+4+i);}
    }
    for(const sa of [-1,1]) for(const sb of [-1,1]) {
      box(sa,sb,2,1,5,0,(count-1)*4.6+.6);
      for(let i=1;i<count;i++) {
        box(sa,sb,1,.08,1.5,i*4.6,i*4.6+.6);
        box(sa,sb,.35,-.3,.3,i*4.6,i*4.6+.6);
      }
    }
    return {v,f};
  }
  // Not tested yet: the same idea with the posts inside the corner cells. Snap-off posts that hold down the corners of every stacked tile. They stand inside the corner cells, so they
  // need no room around the tile. One post per corner runs up from the bed, with a tab into the first three layers
  // of each tile above the first.
  function insideAnchorMesh(w,d,count) {
    const v=[],f=[];
    const wall=3.35, size=4, foot=9; // post and foot start 1.2 mm off the straight inner walls
    const nose=wall*Math.SQRT2;
    function prism(pts,z0,z1) {
      const area=pts.reduce((a,[x,y],i)=>{const [p,q]=pts[(i+1)%pts.length];return a+x*q-p*y;},0);
      if(area<0) pts=[...pts].reverse();
      const n=pts.length, o=v.length/3;
      for(const z of [z0,z1]) for(const [x,y] of pts) v.push(x,y,z);
      for(let i=1;i<n-1;i++) f.push(o,o+i+1,o+i, o+n,o+n+i,o+n+i+1);
      for(let i=0;i<n;i++){const j=(i+1)%n;f.push(o+i,o+j,o+n+j, o+i,o+n+j,o+n+i);}
    }
    for(const sx of [-1,1]) for(const sy of [-1,1]) {
      // Distances from the tile's two edges, inward.
      const at=(a,b)=>[sx*(w*pitch/2-a),sy*(d*pitch/2-b)];
      const box=(a,b,z0,z1)=>prism([at(a,a),at(b,a),at(b,b),at(a,b)],z0,z1);
      box(wall,wall+foot,0,.4);
      box(wall,wall+size,0,(count-1)*4.6+.6);
      for(let i=1;i<count;i++) {
        // Along the diagonal: upright tiles start with their wide bottom, flipped ones with their narrow rim.
        const face=i%2?2.23:3.72;
        const p=(along,across)=>at((along-across)/Math.SQRT2,(along+across)/Math.SQRT2);
        prism([p(face-.4,-.25),p(face,-.25),p(nose+1,-.9),p(nose+1,.9),p(face,.25),p(face-.4,.25)],i*4.6,i*4.6+.6);
      }
    }
    return {v,f};
  }
  // anchors: '' or false = none, 'inside' = posts in the corner cells, anything else = the tested posts beside the tile
  const anchorTag=a=>!a?'':a==='inside'?'-ANCHORS-INSIDE':'-ANCHORS';
  async function stack(w,d,count,anchors=false) {
    check(w,d);
    if(!Number.isInteger(count)||count<1||count>capacity(w,d,true))throw Error('Unsupported stack height for this tile.');
    if(count>1 && w>d) [w,d]=[d,w];
    const center=count>1 && internal(w,d);
    const base=await tile(w,d),parts=[];
    const rim=count>1 && await tile(w,d,1),foot=count>2 && await tile(w,d,2);
    for(let i=0;i<count;i++){
      const z=i*4.6;
      if(i)parts.push({mesh:i%2?rim:foot,z:z-.4,tool:2,name:'PETG separator '+i});
      parts.push({mesh:base,z:z+(i%2?4.2:0),sign:i%2?-1:1,name:'PLA tile '+(i+1)});
    }
    if(anchors&&count>1)parts.push({mesh:(anchors==='inside'?insideAnchorMesh:anchorMesh)(w,d,count),name:'Corner anchors'});
    return project([{label:rev+' '+w+'x'+d+' solid x'+count+(center?' CENTER experimental':''),x:count===1||center?128:w===5?137:108,y:count>1&&w===5&&d===5?109:128,parts}],'tile',count>1,w===5?140:219,center);
  }
  function keys(mat,list){
    if(!list.length||list.length>keyLimit(mat)) throw Error('Too many keys for this plate.');
    const dense=list.length>100, spacing=dense?19.6:23, cols=Math.min(dense?12:10,list.length), rows=Math.ceil(list.length/cols);
    return project(list.map((k,i)=>{
      const label=mat+' '+('ABC'[k])+' '+fit[mat][k].toFixed(2)+' mm';
      return {label,x:128+(i%cols-(cols-1)/2)*spacing,y:128+(Math.floor(i/cols)-(rows-1)/2)*spacing,parts:[{name:label,mesh:keyMesh(mat,k)}]};
    }),mat,false);
  }
  const tested=(mat,i)=>mat==='PETG'&&i===1;
  // Rough filament and time for one print of n tiles or keys, scaled from sliced X2D references.
  // Tiles: [seconds, g PLA, g PETG]. TPU key time is unknown.
  const tileEstimate=(w,d,n)=>[w*d*n*430,w*d*n*1.425,w*d*(Math.ceil((n-1)/2)*.052+Math.floor((n-1)/2)*.154)];
  const keyEstimate=(mat,n)=>({grams:n*.146,seconds:mat==='TPU'?0:120+n*51.5});
  const internal=(w,d)=>w*d===30;
  const keyLimit=mat=>mat==='PETG'?134:100;
  const capacity=(w,d,allow=false)=>internal(w,d)&&allow?9:canStack(w,d)?10:1;
  function combine(drawers){
    const groups=new Map();
    let qty=0,done=0;
    for(const row of drawers){
      qty+=row.layout.qty;done+=row.done;
      for(const g of row.layout.groups){
        const w=Math.max(g.w,g.d),d=Math.min(g.w,g.d),id=w+'x'+d;
        if(!groups.has(id))groups.set(id,{w,d,total:0,left:0});
        const item=groups.get(id);item.total+=g.total;item.left+=g.left;
      }
    }
    return {groups:[...groups.values()],qty,done,seams:[],drawers};
  }
  function canStack(w,d){return Math.min(w,d)<=4 || (w===5 && d===5);}
  async function kit(layout,max,mat,index,left=false,done=0,allow=false,anchors=false,spacers=null) {
    const files={}, counts=new Map(), letter='ABC'[index];
    const lines=['R05   /   Baseplate and connector kit','42 mm pitch. Tile height 4.2 mm. Print at 100% scale.',
      'Open each 3MF as a project in Bambu Studio for X2D 0.4 mm and slice it.',
      'Use the STL files instead for other printers. Each STL is one part.',
      'Stack: PLA main, PETG auxiliary. Two 0.2 mm PETG layers per separator.',
      'Check Preview for zero sparse infill. Check solid PLA at layers 21/24, then every 23 layers at each joint.',
      ...(anchors?[anchors==='inside'?'Stacks have a snap-off post inside each corner cell (not tested yet). Break the posts off before you separate the tiles, and trim what is left in the corners.':'Stacks have four snap-off PLA posts beside the tile. Cut the tabs with snippers before you separate the tiles.']:[]),
      'Two-high 5x4 stacks are physically tested. Taller stacks and other sizes are not, so try a short one first.',
      'Allow to cool, peel separators, then install keys from underneath.',
      'Flat key face toward drawer floor. Flared arms go across the seam.',
      'Keys: '+mat+' '+letter+' / '+fit[mat][index].toFixed(2)+' mm '+(mat==='TPU'?'interference per side. Experimental. Use external 95A feed.':'clearance per side.')+(tested(mat,index)?' Recommended, physically tested.':''),
      'Dots on the key show the fit: 1 = A, 2 = B, 3 = C. Do not scale keys to change the fit.',
      '',left?'REMAINING ONLY':'FULL GRID'];
    if(!Number.isInteger(max)||max<1||max>10)throw Error('Invalid stack count');
    for(const {w,d,total,left:remaining} of layout.groups){
      let qty=left?remaining:total;
      if(!qty)continue;
      const name=rev+'-'+w+'x'+d;
      lines.push(qty+' x '+name);
      files['STL/'+name+'.stl']=stl(await tile(w,d));
      const cap=Math.min(max,capacity(w,d,allow));
      if(internal(w,d)&&cap>1&&qty>1)lines.push('Experimental internal prime tower. Check clearance in Preview. Test separation before a long run.');
      while(qty>0){
        const size=Math.min(qty,cap), path=name+(internal(w,d)&&size>1?'-CENTER-EXPERIMENTAL':'')+'-SOLID-'+size+'up'+(size>1?anchorTag(anchors):'')+'.3mf';
        if(!counts.has(path))files['X2D/'+path]=await stack(w,d,size,anchors);
        counts.set(path,1+(counts.get(path)||0));qty-=size;
      }
    }
    let qty=layout.qty-(left?done:0);
    if(qty){
      const name=rev+'-'+mat+'-'+letter;
      lines.push(qty+' x '+name);
      files['STL/'+name+'.stl']=key(mat,index);
      while(qty>0){
        const size=Math.min(qty,keyLimit(mat)), path=name+'-'+size+'pcs.3mf';
        if(!counts.has(path))files['X2D/'+path]=keys(mat,Array(size).fill(index));
        counts.set(path,1+(counts.get(path)||0));qty-=size;
      }
    }
    if(spacers?.qty){
      lines.push(...spacers.sizes);
      Object.assign(files,spacers.files);
      for(const path of spacers.prints)counts.set(path,1);
    }
    lines.push('','PRINT EACH X2D PROJECT THIS MANY TIMES');
    for(const [path,amount] of counts)lines.push(amount+' x '+path);
    if(layout.drawers)for(const row of layout.drawers){
      lines.push('',row.name,...row.layout.groups.map(g=>(left?g.left:g.total)+' x '+g.w+'x'+g.d), (row.layout.qty-(left?row.done:0))+' keys');
      for(const e of row.layout.seams)lines.push('P'+e.a+' to P'+e.b+'   '+e.qty+' keys');
    }
    else lines.push('','SEAM MAP / full grid, P numbers match planner');
    for(const s of layout.seams)lines.push('P'+s.a+' to P'+s.b+'   '+(s.qty?s.qty+' keys':'no pocket on one-cell edge'));
    if(spacers?.qty)lines.push('','SPACERS / loose strips, no keys. Test one for fit before printing the rest',...spacers.lines.slice(1));
    files['START HERE.txt']=text(lines.join('\r\n'));
    return zip(files);
  }
  const solids=objects=>project(objects,'tile',false); // plain PLA parts on one bed
  return {insideAnchorMesh,anchorTag,tested,tileEstimate,keyEstimate,solids,anchorMesh,internal,keyLimit,capacity,combine,canStack,kit,tile,stl,stack,keys,key,layout,rev,fit,limit,pitch,thickness,zip,text};
})();
