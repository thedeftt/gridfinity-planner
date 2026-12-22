/* Model downloads do not change the plan. Counts only change on explicit user input. */
globalThis.modelLibrary = function({startPage,modal,esc,dr,settings,plates,selected,measured=[],track,drawerMode,spacers=null,bedDepth=250}) {
  const M=R05, L=M.layout(plates);
  const valid=dr && !dr.placeholder && !dr.fromSpec && settings.grid===42 && plates.length && L.groups.every(g=>Math.max(g.w,g.d)<=M.limit);
  const opts=(arr)=>arr.map((s,i)=>'<option value="'+(i+1)+'">'+s+'</option>').join('');
  const heights=opts(Array.from({length:10},(_,i)=>i? (i+1)+' · PLA + PETG':'1 · PLA only'));
  const batch=M.combine(measured);
  const warning='Experimental 6×5 · prime tower inside a cell, 1 mm lead-in. Check clearance and test a short stack first.';
  const sizes=opts([1,2,3,4,5,6]);
  const buttons=(what)=>'<button type="button" class="btn" data-file="'+what+'-stl">STL</button><button type="button" class="btn primary" data-file="'+what+'-3mf">X2D 3MF</button>';
  const reason=!dr?'Open a measured drawer to build its kit.':dr.fromSpec||dr.placeholder?'Enter measured dimensions before building a drawer kit.':settings.grid!==42?'R05 uses 42 mm cells. Check your grid settings.':'Choose a max tile size of 6 or less in Edit size.';
  const body=`
    <div class="lib-head"><div><b>R05 · Interlocking grid</b><p>42 mm pitch · 4.2 mm thick · underside keys</p></div><span>Solid stacks</span></div>
    <div class="seg lib-tabs"><button data-page="tile">Baseplates</button><button data-page="key">Connectors</button><button data-page="drawer">Kits & batches</button></div>
    <section data-pane="tile">
      <div class="lib-grid">
        <div id="tile-view"></div>
        <div><div class="grid2"><label class="field">Width<select id="tw">${sizes}</select></label><label class="field">Depth<select id="td">${sizes}</select></label></div>
        <label class="field">Tiles per 3MF<select id="tn">${heights}</select></label>
        <label class="check small-check" id="anchor-label"><input type="checkbox" id="ta"> Experimental corner anchors: snap-off posts that keep the corners flat</label>
        <p id="tile-size"></p></div>
      </div>
      <p class="lib-note" id="tile-note"></p>
      <div class="lib-row"><b>Download tile</b>${buttons('tile')}</div>
      <p class="small muted">STL contains one tile at actual size. Stacks alternate orientation with two 0.2 mm PETG separator layers at each joint.</p>
    </section>
    <section data-pane="key">
      <div class="lib-grid">
       <div id="key-view"><svg viewBox="-11 -11 22 22" aria-label="R05 key"><path fill="currentColor" d="M1.38 7.85V1H3.6L5.35 1.62H6.85V-1.62H5.35L3.6 -1H1.38V-7.85H-1.38V-1H-3.6L-5.35 -1.62H-6.85V1.62H-5.35L-3.6 1H-1.38V7.85Z"/></svg></div>
       <div><label class="field">Material<select id="km"><option>PETG</option><option>PLA</option><option value="TPU">TPU 95A</option></select></label>
       <label class="field">Fit per side<select id="kf"></select></label>
       <label class="field">Quantity per 3MF<input id="kq" type="number" value="1" min="1" max="100"></label></div>
      </div>
      <p class="lib-note" id="key-note"></p>
      <div class="lib-row"><b>Download keys</b>${buttons('key')}</div>
      <p class="small muted">13.7 × 15.7 × 1.8 mm. STL contains one key per fit. A/B/C test sets print left to right. Press the flared ends across the seam from underneath.</p>
    </section>
    <section data-pane="drawer">
      ${valid||measured.length?`<label class="field">Build kit for<select id="target">${valid?'<option value="drawer">'+esc(dr.name)+'</option>':''}${measured.length?'<option value="batch">All measured drawers ('+measured.length+')</option>':''}</select></label><div id="kit-list"></div>
      <div class="grid2"><label class="field">Keys<select id="dm"><option>PETG</option><option>PLA</option><option value="TPU">TPU 95A</option></select></label><label class="field">Fit per side<select id="df"></select></label></div>
      <div class="grid2"><label class="field">Max tiles per plate<select id="dn">${heights}</select></label><label class="field">Include<select id="scope"><option value="all">Entire grid</option><option value="left">Remaining only</option></select></label></div>
      <label id="center-label"><input type="checkbox" id="dc"> Experimental 6×5 center tower · up to 9</label><label class="check small-check" id="kit-anchor-label"><input type="checkbox" id="da"> Experimental corner anchors on stacks: snap-off posts that keep the corners flat</label><div><label class="check small-check" id="spacer-label"><input type="checkbox" id="ds" checked> Include spacers</label></div><p id="kit-note" class="lib-note"></p><div class="lib-row"><b id="kit-title"></b><button class="btn primary" data-file="kit">Download ZIP</button></div>
      <p class="small muted">Includes full-size STLs, reusable X2D projects and a quantity list. Bins and imported parts are separate. Downloads never mark parts printed.</p>`:`<p class="lib-note">${reason}</p>`}
    </section>
    <p class="lib-foot">3MF projects · Bambu Lab X2D, 0.4 mm, textured PEI. Open as a project and slice. Check for zero sparse infill, at each joint (21/24, then every 23 layers). Use STL for other printers.</p>
    <div role="status" id="lib-status"></div>`;
  modal('Print files',body,[{label:'Close'}],dlg=>{
    const $=q=>dlg.querySelector(q), all=q=>[...dlg.querySelectorAll(q)], val=id=>$('#'+id).value, num=id=>Number(val(id));
    const status=$('#lib-status');
    function page(p){
      all('[data-pane]').forEach(el=>el.hidden=el.dataset.pane!==p);
      all('[data-page]').forEach(el=>el.classList.toggle('on',el.dataset.page===p));
      status.textContent='';
    }
    function fits(prefix){
      const mat=val(prefix+'m');
      $('#'+prefix+'f').innerHTML=M.fit[mat].map((n,i)=>'<option value="'+i+'">'+'ABC'[i]+' · '+n.toFixed(2)+' mm '+(mat==='TPU'?'press fit':'clearance')+'</option>').join('')+(prefix==='k'?'<option value="3">A/B/C test set</option>':'');
      $('#'+prefix+'f').value=prefix==='k'?'3':'1';
    }
    function kitSpacers(){
      if(!$('#ds').checked)return null;
      const rows=val('target')==='batch'?measured.map(r=>r.spacers):[spacers];
      return Spacers.kit(rows.filter(Boolean),bedDepth,val('scope')==='left');
    }
    function update(){
      const w=num('tw'),d=num('td'),cap=M.capacity(w,d,true),single=cap===1;
      if(num('tn')>cap)$('#tn').value=cap;
      for(const opt of $('#tn').options)opt.disabled=Number(opt.value)>cap;
      const n=num('tn');
      $('#anchor-label').hidden=n===1;
      $('#tile-size').textContent=w*42+' × '+d*42+' × '+(n*4.6-.4).toFixed(1)+' mm';
      const rects=Array.from({length:w*d},(_,i)=>'<rect x="'+(i%w*42+1.9)+'" y="'+(Math.floor(i/w)*42+1.9)+'" width="38.2" height="38.2" rx="3.5" fill="var(--surface-2)"/>').join('');
      $('#tile-view').innerHTML='<svg viewBox="0 0 '+w*42+' '+d*42+'" aria-label="'+w+' by '+d+' grid"><rect width="100%" height="100%" fill="currentColor" rx="4"/>'+rects+'</svg>';
      $('#tile-note').textContent=(single?'Single tile only. No verified prime tower layout for this size. ':n===1?'Flat on the bed. No brim or supports. ':'PLA on main, PETG on auxiliary. Solid shells through all layers. ')+(Math.min(w,d)===1?'One-cell edges have no connector pocket. ':'')+(w*42>settings.bedX-settings.bedClear||d*42>settings.bedY-settings.bedClear?'Check your configured bed dimensions.':'');
      if(M.internal(w,d)&&n>1){
        $('#tile-note').textContent+=' '+warning;
        $('#tile-view svg').insertAdjacentHTML('beforeend','<rect x="111" y="111" width="30" height="30" rx="2" fill="#e69730"/>');
      }
      const qty=$('#kq');qty.max=M.keyLimit(val('km'));
      if(num('kf')===3 && !qty.dataset.previous){qty.dataset.previous=qty.value||'1';qty.value=3;}
      if(num('kf')!==3 && qty.dataset.previous){qty.value=qty.dataset.previous;delete qty.dataset.previous;}
      qty.disabled=num('kf')===3;
      $('#key-note').textContent=val('km')==='TPU'?'Main nozzle, external feed. Try A first for the lightest interference.':'Main nozzle. Try C first for the most clearance. B is the middle fit.';
      if(!$('#target'))return;
      const pooled=val('target')==='batch', list=pooled?batch:L;
      const left=val('scope')==='left', allow=$('#dc').checked;
      const count=list.qty-(left?(pooled?batch.done:track.done):0);
      // Reference X2D slices, indexed by tile size or key type and plate quantity.
      const samples={"5x4-10": [87441,287.23,19.53],"PETG B keys-134": [7003,0.0,19.42],"6x5-1": [11919,40.9,0.0],"5x5-3": [31843,105.65,5.46],"5x4-4": [34311,113.69,5.82],"6x4-4": [40847,135.79,6.8],"6x4-10": [104050,342.49,22.85],"5x5-10": [108325,356.86,23.71],"6x5-9": [116268,383.63,26.11],"6x5-3": [37965,126.56,6.45]};
      let jobs=0,seconds=0,pla=0,petg=0,complete=true;
      const row=(name,q,limit,g)=>{
        jobs+=Math.ceil(q/limit);
        const id=g?Math.max(g.w,g.d)+'x'+Math.min(g.w,g.d):val('dm')+' '+'ABC'[num('df')]+' keys';
        for(let i=q;i>0;i-=limit){
          const data=samples[id+'-'+Math.min(limit,i)];
          if(!data){complete=false;break;}
          seconds+=data[0];pla+=data[1];petg+=data[2];
        }
        const packs=[Math.floor(q/limit)?Math.floor(q/limit)+' × '+limit:'',q%limit?'1 × '+q%limit:''].filter(Boolean);
        return '<div class="lib-row"><b>'+name+' · '+q+'</b><span>'+(packs.join(' + ')||'Done')+'</span>'+(g?'<button class="btn small" data-size="'+g.w+'x'+g.d+'">View</button>':'')+'</div>';
      };
      $('#kit-list').innerHTML=list.groups.map(g=>row(g.w+'×'+g.d,left?g.left:g.total,Math.min(num('dn'),M.capacity(g.w,g.d,allow)),g)).join('')+row('Keys',count,M.keyLimit(val('dm')));
      const strips=kitSpacers(), some=(pooled?measured.map(r=>r.spacers):[spacers]).some(r=>r?.strips.length);
      $('#spacer-label').hidden=!some;
      $('#kit-title').textContent='Baseplates + keys'+(some&&strips?' + spacers':'');
      if(some&&strips){
        jobs+=strips.prints.length;
        $('#kit-list').insertAdjacentHTML('beforeend','<div class="lib-row"><b>Spacers · '+strips.qty+'</b><span>'+(strips.qty?strips.prints.length+(strips.prints.length===1?' print':' prints')+(pooled?'':spacers.corner?' · 2 sides':' · all around'):'Done')+'</span></div>');
      }
      const invalid=list.groups.some(g=>g.w>M.limit||g.d>M.limit);
      const center=list.groups.some(g=>M.internal(g.w,g.d))&&num('dn')>1;
      $('#center-label').hidden=!center;
      $('#kit-anchor-label').hidden=num('dn')===1;
      $('#kit-note').textContent=invalid?'Reduce the maximum tile size to 6.':jobs+' print jobs. '+(pooled?'Rotated sizes pooled. Per-drawer quantities in ZIP. ':'')+(center?(allow?warning:'6×5 prints singly unless enabled above. '):'')+(list.groups.some(g=>g.w*g.d===36)?' 6×6 prints singly.':'')+(list.seams.some(e=>!e.qty)?' One-cell seams have no socket.':'');
      if(jobs&&!invalid)$('#kit-note').textContent+=complete?' Estimated '+Math.floor(seconds/3600)+'h '+Math.floor(seconds/60%60)+'m, '+Math.round(pla)+' g PLA + '+Math.round(petg)+' g PETG.':' Slice for time and filament estimates.';
      if(strips?.qty&&!invalid)$('#kit-note').textContent+=' Spacers are extra: about '+Math.round(strips.grams)+' g PLA.';
      $('[data-file="kit"]').disabled=invalid||!jobs;
    }
    function select(w,d){$('#tw').value=w;$('#td').value=d;update();page('tile');}
    fits('k');if($('#target')){fits('d');$('#dn').value='10';$('#scope').value='left';}
    const initial=selected|| (valid&&L.groups[0]) || {w:2,d:2};
    select(Math.min(6,initial.w),Math.min(6,initial.d));
    if(drawerMode)page('drawer');else if(startPage)page(startPage);
    dlg.addEventListener('change',ev=>{
      if(['km','dm'].includes(ev.target.id))fits(ev.target.id[0]);
      update();
    });
    dlg.addEventListener('click',async ev=>{
      const el=ev.target.closest('button');
      if(!el)return;
      const {size,page:p,file}=el.dataset;
      if(size)return select(...size.split('x').map(Number));
      if(p)return page(p);
      if(!file||dlg.dataset.busy)return;
      dlg.dataset.busy='yes';
      status.textContent='Building print files…';
      const controls=all('select,input,button[data-file]');
      controls.forEach(c=>c.disabled=true);
      try{
        const w=num('tw'),d=num('td'),n=num('tn'),mat=val('km'),i=num('kf');
        let name,data;
        if(file==='tile-stl'){name='R05-'+w+'x'+d+'.stl';data=M.stl(await M.tile(w,d));}
        if(file==='tile-3mf'){name='R05-'+w+'x'+d+(M.internal(w,d)&&n>1?'-CENTER-EXPERIMENTAL':'')+'-SOLID-'+n+'up'+(n>1&&$('#ta').checked?'-ANCHORS':'')+'-X2D.3mf';data=await M.stack(w,d,n,$('#ta').checked);}
        if(file==='key-stl'){
          name='R05-'+mat+'-'+('ABC'[i]||'ABC')+(i===3?'.zip':'.stl');
          data=i===3?M.zip(Object.fromEntries([0,1,2].map(k=>[mat+'-'+'ABC'[k]+'.stl',M.key(mat,k)]))):M.key(mat,i);
        }
        if(file==='key-3mf'){
          const q=i===3?3:num('kq');
          if(!Number.isInteger(q)||q<1||q>M.keyLimit(mat))throw Error('Enter 1 to '+M.keyLimit(mat)+' whole keys.');
          name='R05-'+mat+'-'+('ABC'[i]||'ABC')+'-'+q+'pcs-X2D.3mf';
          data=M.keys(mat,i===3?[0,1,2]:Array(q).fill(i));
        }
        if(file==='kit'&&val('target')==='batch'){
          name='R05-measured-drawers.zip';
          data=await M.kit(batch,num('dn'),val('dm'),num('df'),val('scope')==='left',batch.done,$('#dc').checked,$('#da').checked,kitSpacers());
        }else if(file==='kit'&&valid){
          name='R05-'+dr.name.replace(/[^a-z0-9]+/gi,'-')+'-grid.zip';
          data=await M.kit(L,num('dn'),val('dm'),num('df'),val('scope')==='left',track.done,$('#dc').checked,$('#da').checked,kitSpacers());
        }
        const a=document.createElement('a');
        a.download=name;a.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));
        a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
        status.textContent='Prepared '+name;
      }catch(err){status.textContent='Download failed. '+err.message;}
      finally{delete dlg.dataset.busy;controls.forEach(c=>c.disabled=false);update();}
    });
  });
};
