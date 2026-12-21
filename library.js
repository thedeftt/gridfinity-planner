/* Model downloads do not change the plan. Counts only change on explicit user input. */
globalThis.modelLibrary = function({modal,esc,dr,settings,plates,selected,track,drawerMode}) {
  const M=R05, L=M.layout(plates);
  const valid=dr && !dr.placeholder && !dr.fromSpec && settings.grid===42 && plates.length && L.groups.every(g=>Math.max(g.w,g.d)<=M.limit);
  const opts=(arr)=>arr.map((s,i)=>'<option value="'+(i+1)+'">'+s+'</option>').join('');
  const sizes=opts([1,2,3,4,5,6]);
  const buttons=(what)=>'<button type="button" class="btn" data-file="'+what+'-stl">STL</button><button type="button" class="btn primary" data-file="'+what+'-3mf">X2D 3MF</button>';
  const reason=!dr?'Open a measured drawer to build its kit.':dr.fromSpec||dr.placeholder?'Enter measured dimensions before building a drawer kit.':settings.grid!==42?'R05 uses 42 mm cells. Check your grid settings.':'Choose a max tile size of 6 or less in Edit size.';
  const body=`
    <div class="lib-head"><div><b>R05 · Interlocking grid</b><p>42 mm pitch · 4.2 mm thick · underside keys</p></div><span>Solid stacks</span></div>
    <div class="seg lib-tabs"><button data-page="tile">Baseplates</button><button data-page="key">Connectors</button><button data-page="drawer">Drawer kit</button></div>
    <section data-pane="tile">
      <div class="lib-grid">
        <div id="tile-view"></div>
        <div><div class="grid2"><label class="field">Width<select id="tw">${sizes}</select></label><label class="field">Depth<select id="td">${sizes}</select></label></div>
        <label class="field">Tiles per 3MF<select id="tn">${opts(['One tile · PLA','Two tiles · PLA + PETG','Three tiles · PLA + PETG'])}</select></label>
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
      ${valid?`<h3>${esc(dr.name)}</h3><div id="kit-list"></div>
      <div class="grid2"><label class="field">Keys<select id="dm"><option>PETG</option><option>PLA</option><option value="TPU">TPU 95A</option></select></label><label class="field">Fit per side<select id="df"></select></label></div>
      <div class="grid2"><label class="field">Max tiles per plate<select id="dn">${opts(['1 · PLA only','2 · PETG separators','3 · PETG separators'])}</select></label><label class="field">Include<select id="scope"><option value="all">Entire grid</option><option value="left">Remaining only</option></select></label></div>
      <p id="kit-note" class="lib-note"></p><div class="lib-row"><b>Baseplates + keys</b><button class="btn primary" data-file="kit">Download drawer ZIP</button></div>
      <p class="small muted">Includes full-size STLs, reusable X2D projects and a quantity list. Bins and imported parts are separate. Downloads never mark parts printed.</p>`:`<p class="lib-note">${reason}</p>`}
    </section>
    <p class="lib-foot">3MF projects · Bambu Lab X2D, 0.4 mm, textured PEI. Open as a project and slice. Check for zero sparse infill, especially layers 44 and 47 in a triple stack. Use STL for other printers.</p>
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
    function update(){
      const w=num('tw'),d=num('td'),single=!M.canStack(w,d);
      if(single)$('#tn').value='1';
      for(const opt of $('#tn').options)opt.disabled=single && opt.value!=='1';
      const n=num('tn');
      $('#tile-size').textContent=w*42+' × '+d*42+' × '+(n*4.6-.4).toFixed(1)+' mm';
      const rects=Array.from({length:w*d},(_,i)=>'<rect x="'+(i%w*42+1.9)+'" y="'+(Math.floor(i/w)*42+1.9)+'" width="38.2" height="38.2" rx="3.5" fill="var(--surface-2)"/>').join('');
      $('#tile-view').innerHTML='<svg viewBox="0 0 '+w*42+' '+d*42+'" aria-label="'+w+' by '+d+' grid"><rect width="100%" height="100%" fill="currentColor" rx="4"/>'+rects+'</svg>';
      $('#tile-note').textContent=(single?'Single tile only. No verified prime tower layout for this size. ':n===1?'Flat on the bed. No brim or supports. ':'PLA on main, PETG on auxiliary. Solid shells through all layers. ')+(Math.min(w,d)===1?'One-cell edges have no connector pocket. ':'')+(w*42>settings.bedX-settings.bedClear||d*42>settings.bedY-settings.bedClear?'Check your configured bed dimensions.':'');
      const qty=$('#kq');
      if(num('kf')===3 && !qty.dataset.previous){qty.dataset.previous=qty.value||'1';qty.value=3;}
      if(num('kf')!==3 && qty.dataset.previous){qty.value=qty.dataset.previous;delete qty.dataset.previous;}
      qty.disabled=num('kf')===3;
      $('#key-note').textContent=val('km')==='TPU'?'Main nozzle, external feed. Try A first for the lightest interference.':'Main nozzle. Try C first for the most clearance. B is the middle fit.';
      if(!valid)return;
      const remaining=val('scope')==='left';
      const keys=L.qty-(remaining?track.done:0);
      $('#kit-list').innerHTML=L.groups.map(g=>'<div class="lib-row"><b>'+g.w+' × '+g.d+' tile</b><span>'+(remaining?g.left:g.total)+' pcs</span><button class="btn small" data-size="'+g.w+'x'+g.d+'">View</button></div>').join('')+'<div class="lib-row"><b>Connectors</b>'+keys+' pcs</div>';
      const loose=L.seams.filter(s=>!s.qty).length;
      $('#kit-note').textContent='One key per shared interior intersection.'+(loose?' '+loose+' one-cell seams have no socket.':'')+(L.groups.some(g=>!M.canStack(g.w,g.d))?' Oversize stacks use single tiles.':'');
      $('[data-file="kit"]').disabled=remaining&&!keys&&!L.groups.some(g=>g.left);
    }
    function select(w,d){$('#tw').value=w;$('#td').value=d;update();page('tile');}
    fits('k');if(valid)fits('d');
    const initial=selected|| (valid&&L.groups[0]) || {w:2,d:2};
    select(Math.min(6,initial.w),Math.min(6,initial.d));
    if(drawerMode)page('drawer');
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
        if(file==='tile-3mf'){name='R05-'+w+'x'+d+'-SOLID-'+n+'up-X2D.3mf';data=await M.stack(w,d,n);}
        if(file==='key-stl'){
          name='R05-'+mat+'-'+('ABC'[i]||'ABC')+(i===3?'.zip':'.stl');
          data=i===3?M.zip(Object.fromEntries([0,1,2].map(k=>[mat+'-'+'ABC'[k]+'.stl',M.key(mat,k)]))):M.key(mat,i);
        }
        if(file==='key-3mf'){
          const q=i===3?3:num('kq');
          if(!Number.isInteger(q)||q<1||q>100)throw Error('Enter 1 to 100 whole keys.');
          name='R05-'+mat+'-'+('ABC'[i]||'ABC')+'-'+q+'pcs-X2D.3mf';
          data=M.keys(mat,i===3?[0,1,2]:Array(q).fill(i));
        }
        if(file==='kit'&&valid){
          name='R05-'+dr.name.replace(/[^a-z0-9]+/gi,'-')+'-grid.zip';
          data=await M.kit(L,num('dn'),val('dm'),num('df'),val('scope')==='left',track.done);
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
