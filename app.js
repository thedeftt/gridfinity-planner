/* Gridfinity Drawer Planner — plain JS, no build step. */
(function () {
  'use strict';

  const STORE = 'gfp.plan.v1';
  const UI_STORE = 'gfp.ui.v1';
  const BACKUP = 'gfp.backup.v1';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r1 = v => Math.round(v * 10) / 10;

  const COLORS = ['#4f8ff0', '#e8873f', '#3fae74', '#cf5f9e', '#d6b23c', '#7b8494', '#3fb6c6', '#9b6ee0'];
  const TB_COLORS = ['#1f2226', '#5b6169', '#b3262e', '#2a5db0', '#c2531a', '#2f7d4f'];
  const PRESETS = [[1, 1], [2, 1], [3, 1], [4, 1], [2, 2], [3, 2], [4, 2], [3, 3], [4, 3], [4, 4], [5, 1], [6, 1]];

  /* ============================== MODEL ============================== */
  function defaultSettings() {
    return { grid: 42, unitH: 7, bedX: 256, bedY: 256, bedClear: 2, plateThk: 5, lip: 4.4 };
  }
  function newDrawer(name, w, d, h, placeholder = true) {
    return { id: uid(), name, w, d, h, placeholder, plateMax: null, align: 'center', sameRow: false, platePrinted: {}, spacersPrinted: {}, bins: [] };
  }
  function newToolbox(name, n) {
    const drawers = [newDrawer('Top drawer (extra wide)', 1000, 450, 75)];
    for (let i = 2; i <= (n || 4); i++) drawers.push(newDrawer('Drawer ' + i, 1000, 450, 75));
    return { id: uid(), name, outer: null, color: TB_COLORS[0], drawers };
  }
  const IN = v => Math.round(v * 25.4 * 10) / 10;
  /* Cabinet presets. Husky drawer sizes are from the product page; Yukon only lists the outside size,
     so its drawers start as estimates (flagged "size?") until measured. */
  const PRESETS_TB = {
    husky46deep: {
      // Husky Standard Duty 46 in. W x 24.5 in. D 9-drawer (H46MWC9V2 family, likely discontinued).
      // Inner drawer sizes from Husky's listing for the same cabinet (HOTC4609B15M); top drawer measured by hand.
      label: 'Husky 46 in. 9-drawer, 24.5 in. deep (H46MWC9V2)', color: '#1f2226',
      outer: { w: IN(46), d: IN(24.5), h: IN(36.8) }, style: { top: 'wood', casters: true, handle: true },
      spec: true,
      // [name, w, d, h, sameRow, measured]
      drawers: [['Top drawer (extra wide)', 41.625, 21.875, 3.75, false, true],
        ['Left 1', 19.69, 21.85, 2.79, false], ['Right 1', 19.69, 21.85, 2.79, true],
        ['Left 2', 19.69, 21.85, 2.79, false], ['Right 2', 19.69, 21.85, 2.79, true],
        ['Left 3', 19.69, 21.85, 3.85, false], ['Right 3', 19.69, 21.85, 3.85, true],
        ['Left bottom (deep)', 19.69, 21.85, 9.17, false], ['Right bottom (deep)', 19.69, 21.85, 9.17, true]]
    },
    husky46: {
      label: 'Husky 46 in. 9-drawer, 18 in. deep (H46X18MWC9BLK)', color: '#1f2226',
      outer: { w: IN(46), d: IN(18.1), h: IN(37.1) }, style: { top: 'wood', casters: true, handle: true },
      spec: true,
      drawers: [['Top drawer (extra wide)', 41.6, 15.4, 3.9, false],
        ['Left 1', 19.5, 15.4, 3.1, false], ['Right 1', 19.5, 15.4, 3.1, true],
        ['Left 2', 19.5, 15.4, 3.1, false], ['Right 2', 19.5, 15.4, 3.1, true],
        ['Left 3', 19.5, 15.4, 3.6, false], ['Right 3', 19.5, 15.4, 3.6, true],
        ['Left bottom (deep)', 19.5, 15.4, 9.4, false], ['Right bottom (deep)', 19.5, 15.4, 9.4, true]]
    },
    yukon46: {
      label: 'Yukon 46 in. 9-drawer mobile storage cabinet (74081)', color: '#5b6169',
      outer: { w: IN(46.25), d: IN(18.25), h: IN(37.125) }, style: { top: 'wood', casters: true, handle: true },
      spec: false,
      drawers: [['Top drawer (extra wide)', 41.6, 15.4, 3.9, false],
        ['Left 1', 19.5, 15.4, 3.1, false], ['Right 1', 19.5, 15.4, 3.1, true],
        ['Left 2', 19.5, 15.4, 3.1, false], ['Right 2', 19.5, 15.4, 3.1, true],
        ['Left 3', 19.5, 15.4, 3.6, false], ['Right 3', 19.5, 15.4, 3.6, true],
        ['Left bottom (deep)', 19.5, 15.4, 9.4, false], ['Right bottom (deep)', 19.5, 15.4, 9.4, true]]
    }
  };
  function presetDrawers(key) {
    const pr = PRESETS_TB[key];
    return pr.drawers.map(([name, w, d, h, sameRow, measured]) => Object.assign(newDrawer(name, IN(w), IN(d), IN(h), !pr.spec && !measured), { sameRow: !!sameRow, fromSpec: pr.spec && !measured }));
  }
  function presetToolbox(key, name) {
    const pr = PRESETS_TB[key];
    return { id: uid(), name, preset: key, outer: Object.assign({}, pr.outer), color: pr.color, style: Object.assign({}, pr.style), drawers: presetDrawers(key) };
  }
  function defaultPlan() {
    return {
      app: 'gridfinity-drawer-planner', version: 1,
      name: 'My toolboxes',
      settings: defaultSettings(),
      toolboxes: [presetToolbox('husky46deep', 'Husky (deep)'), presetToolbox('husky46', 'Husky (18 in.)'), presetToolbox('yukon46', 'Yukon')],
      parts: []
    };
  }
  function normalizePlan(p) {
    if (!p || typeof p !== 'object' || !Array.isArray(p.toolboxes)) throw new Error('This file is not a Gridfinity planner file');
    p.app = 'gridfinity-drawer-planner'; p.version = 1;
    p.settings = Object.assign(defaultSettings(), p.settings || {});
    p.parts = Array.isArray(p.parts) ? p.parts : [];
    p.parts.forEach(pt => { pt.id = pt.id || uid(); pt.w = Math.max(1, pt.w | 0); pt.d = Math.max(1, pt.d | 0); pt.hu = Math.max(1, pt.hu | 0); pt.color = pt.color || COLORS[1]; });
    p.toolboxes.forEach(tb => {
      tb.id = tb.id || uid(); tb.name = tb.name || 'Toolbox';
      tb.outer = tb.outer && tb.outer.w > 0 && tb.outer.d > 0 && tb.outer.h > 0 ? tb.outer : null;
      tb.color = tb.color || TB_COLORS[0];
      tb.style = Object.assign({ top: 'steel', casters: false, handle: false }, tb.style || {});
      tb.drawers = Array.isArray(tb.drawers) ? tb.drawers : [];
      tb.drawers.forEach(dr => {
        Object.assign(dr, Object.assign(newDrawer('Drawer', 400, 400, 75, false), dr));
        dr.bins = (dr.bins || []).filter(b => b && isFinite(b.x) && isFinite(b.y));
        dr.bins.forEach(b => { b.id = b.id || uid(); b.hu = Math.max(1, b.hu | 0); b.label = b.label || ''; b.printed = !!b.printed; });
      });
    });
    return p;
  }

  let plan;
  try { plan = normalizePlan(JSON.parse(localStorage.getItem(STORE))); } catch (e) { plan = defaultPlan(); }
  const ui = Object.assign({ tbId: null, drId: null, view: 'toolbox', tool: null, sel: null, showPlates: true, rightTab: 'parts', listScope: 'drawer', presetHu: 3, collapsed: {}, cam: { yaw: -24, pitch: -16, zoom: 0 } },
    (() => { try { return JSON.parse(localStorage.getItem(UI_STORE)) || {}; } catch (e) { return {}; } })());
  ui.tool = null; ui.sel = null;
  if (!Array.isArray(ui.open)) ui.open = [];

  const S = () => plan.settings;
  const tbById = id => plan.toolboxes.find(t => t.id === id);
  const partById = id => plan.parts.find(p => p.id === id);
  function curTb() { return tbById(ui.tbId) || plan.toolboxes[0] || null; }
  function curDr() { const tb = curTb(); return tb ? (tb.drawers.find(d => d.id === ui.drId) || null) : null; }
  function ensureNav() {
    const tb = curTb();
    ui.tbId = tb ? tb.id : null;
    if (ui.view === 'drawer') {
      if (!tb || !tb.drawers.length) { ui.view = 'toolbox'; ui.drId = null; }
      else if (!curDr()) ui.drId = tb.drawers[0].id;
    }
  }

  /* --- geometry --- */
  function gridOf(dr) {
    const g = S().grid;
    const cols = Math.max(0, Math.floor((dr.w + 0.001) / g)), rows = Math.max(0, Math.floor((dr.d + 0.001) / g));
    const lx = dr.w - cols * g, ly = dr.d - rows * g;
    const ox = dr.align === 'corner' ? 0 : lx / 2, oy = dr.align === 'corner' ? 0 : ly / 2;
    return { g, cols, rows, lx, ly, ox, oy };
  }
  function bedMax() {
    const s = S();
    return { x: Math.max(1, Math.floor((s.bedX - s.bedClear) / s.grid)), y: Math.max(1, Math.floor((s.bedY - s.bedClear) / s.grid)) };
  }
  function splitEven(n, max) {
    if (n <= 0) return [];
    const k = Math.ceil(n / max), base = Math.floor(n / k), rem = n % k, out = [];
    for (let i = 0; i < k; i++) out.push(base + (i < rem ? 1 : 0));
    return out;
  }
  function platesOf(dr) {
    const { cols, rows } = gridOf(dr);
    const bm = bedMax();
    const m = Math.max(1, Math.min(dr.plateMax || 99, Math.min(bm.x, bm.y)));
    const xs = splitEven(cols, m), ys = splitEven(rows, m);
    const out = [];
    let y = 0, n = 1;
    ys.forEach(h => {
      let x = 0;
      xs.forEach(w => {
        const key = x + ',' + y + ':' + w + 'x' + h;
        out.push({ key, x, y, w, d: h, n: n++, printed: !!dr.platePrinted[key] });
        x += w;
      });
      y += h;
    });
    return out;
  }
  function spacersOf(dr) { // strips for the gap around the tiles; follows the drawer's grid position
    const s = S(), G = gridOf(dr);
    const sp = window.Spacers.layout(G, dr.w, dr.d, dr.align === 'corner', Math.min(s.bedX, s.bedY) - 6);
    sp.printed = !!(dr.spacersPrinted || {})[sp.id];
    return sp;
  }
  function maxHu(dr) {
    const s = S();
    return Math.max(0, Math.floor((dr.h - s.plateThk - s.lip + 0.001) / s.unitH));
  }
  function fp(b) { // footprint of a bin
    const p = b.partId ? partById(b.partId) : null;
    const w = p ? p.w : b.w, d = p ? p.d : b.d;
    return b.rot ? [d, w] : [w, d];
  }
  function binName(b) {
    const p = b.partId ? partById(b.partId) : null;
    const [w, d] = fp(b);
    return p ? p.name : 'Bin ' + w + '×' + d;
  }
  function modelViews(b) {
    const p = b.partId ? partById(b.partId) : null;
    return p && p.hasModel && window.GFViews ? window.GFViews.get(p.id) : null;
  }
  function binColor(b) {
    if (b.color) return b.color;
    const p = b.partId ? partById(b.partId) : null;
    return p ? p.color : COLORS[0];
  }
  function fits(dr, x, y, w, d, ignoreId) {
    const { cols, rows } = gridOf(dr);
    if (x < 0 || y < 0 || x + w > cols || y + d > rows) return false;
    for (const b of dr.bins) {
      if (b.id === ignoreId) continue;
      const [bw, bd] = fp(b);
      if (x < b.x + bw && b.x < x + w && y < b.y + bd && b.y < y + d) return false;
    }
    return true;
  }

  /* --- 3D toolbox layout (mm) --- */
  const SHELL = { wall: 16, topT: 28, base: 55, frontT: 18, gap: 5 };
  function shellOf(tb) {
    const st = tb.style || {};
    return Object.assign({}, SHELL, { topT: st.top === 'wood' ? 32 : 28, base: st.casters ? 30 : 55, casterH: st.casters ? 140 : 0 });
  }
  function rowsOf(tb) {
    const rows = [];
    tb.drawers.forEach((dr, i) => { if (i > 0 && dr.sameRow && rows.length) rows[rows.length - 1].push(dr); else rows.push([dr]); });
    return rows;
  }
  function autoOuter(tb) {
    const rows = rowsOf(tb);
    const { wall, topT, base, gap, casterH } = shellOf(tb);
    const w = Math.max(300, ...rows.map(r => r.reduce((a, d) => a + d.w + 24, 0))) + 2 * wall;
    const d = Math.max(200, ...tb.drawers.map(x => x.d)) + 45;
    const h = rows.reduce((a, r) => a + Math.max(...r.map(x => x.h)) + 22, 0) + topT + base + casterH + gap * (rows.length + 1);
    return { w: Math.round(w), d: Math.round(d), h: Math.round(h) };
  }
  function outerOf(tb) { return tb.outer || autoOuter(tb); }
  function binModel3d(b, kx, kz) {
    const mv = modelViews(b);
    if (!mv) return null;
    const k = Math.min(kx, kz);
    const [w, d] = fp(b), g = S().grid;
    const fit = Math.min(1, (b.rot ? d : w) * g / mv.size[0], (b.rot ? w : d) * g / mv.size[1]);
    return { urls: mv.urls, sx: mv.size[0] * k * fit, sy: mv.size[1] * k * fit, sz: mv.size[2] * fit, rot: !!b.rot };
  }
  function printedShapes(dr) { // printed tiles and spacers for the small and 3D views, in drawer mm
    const G = gridOf(dr);
    let s = platesOf(dr).filter(p => p.printed).map(p => '<path d="' + webPath(G.ox + p.x * G.g, G.oy + p.y * G.g, p.w, p.d, G.g) + '"/>').join('');
    const sp = r05ok() ? spacersOf(dr) : null;
    if (sp && sp.printed) s += sp.strips.map(p => '<rect x="' + p.x + '" y="' + p.y + '" width="' + p.w + '" height="' + p.d + '"/>').join('');
    return s && '<g class="printed-shapes">' + s + '</g>';
  }
  function printedFloor(dr) {
    const s = printedShapes(dr);
    return s && '<svg class="printed3" viewBox="0 0 ' + dr.w + ' ' + dr.d + '" preserveAspectRatio="none">' + s + '</svg>';
  }
  function sceneModel(tb) {
    const o = outerOf(tb), { wall, topT, base, frontT, gap, casterH } = shellOf(tb);
    const rows = rowsOf(tb);
    const weights = rows.map(r => Math.max(...r.map(x => x.h)) + 22);
    const avail = Math.max(40, o.h - topT - base - casterH - gap * (rows.length + 1));
    const sumW = weights.reduce((a, b) => a + b, 0) || 1;
    const drawers = [];
    let y = topT + gap;
    rows.forEach((r, ri) => {
      const fh = weights[ri] / sumW * avail;
      const fw = (o.w - 2 * wall - gap * (r.length + 1)) / r.length;
      r.forEach((dr, ci) => {
        const x = wall + gap + ci * (fw + gap);
        const tw = Math.max(20, Math.min(dr.w, fw - 10)), td = Math.max(20, Math.min(dr.d, o.d - wall - frontT - 6)), th = Math.min(dr.h, fh - 8);
        const kx = tw / dr.w, kz = td / dr.d;
        const G = gridOf(dr), mh = maxHu(dr);
        const c = drawerCount(dr);
        drawers.push({
          id: dr.id, name: dr.name, placeholder: dr.placeholder,
          sub: dr.placeholder ? 'size?' : (c.total ? (c.left ? c.left + ' to print' : 'all printed ✓') : G.cols + '×' + G.rows + ' grid'),
          x, y, w: fw, h: fh,
          tray: { x0: (fw - tw) / 2, w: tw, h: th, d: td },
          grid: { ox: G.ox * kx, oz: G.oy * kz, g: G.g * kx, gz: G.g * kz, cols: G.cols, rows: G.rows },
          floor: printedFloor(dr), done: c.total ? c.done / c.total : null,
          bins: dr.bins.map(b => {
            const [w, d] = fp(b);
            return { x: (G.ox + b.x * G.g) * kx, z: (G.oy + b.y * G.g) * kz, w: w * G.g * kx, d: d * G.g * kz, h: Math.min(b.hu * S().unitH + 4, th + 30), color: binColor(b), label: b.label || binName(b), printed: b.printed, tall: b.hu > mh, model: binModel3d(b, kx, kz) };
          })
        });
      });
      y += fh + gap;
    });
    return { W: o.w, D: o.d, H: o.h, wall, topT, base, frontT, casterH, style: tb.style || {}, color: tb.color, drawers };
  }

  /* --- print tracking --- */
  function itemsOf(dr) {
    const items = [];
    // placeholder drawers have no real grid yet — don't count their baseplates as work
    if (!dr.placeholder) platesOf(dr).forEach(p => items.push({
      kind: 'plate', key: p.key, printed: p.printed,
      group: 'plate:' + Math.max(p.w, p.d) + 'x' + Math.min(p.w, p.d),
      groupName: 'Baseplate ' + Math.max(p.w, p.d) + '×' + Math.min(p.w, p.d), label: 'P' + p.n
    }));
    dr.bins.forEach(b => {
      const [w, d] = fp(b);
      const p = b.partId ? partById(b.partId) : null;
      items.push({
        kind: 'bin', id: b.id, printed: b.printed, label: b.label,
        group: p ? 'part:' + p.id + ':' + b.hu : 'bin:' + Math.max(w, d) + 'x' + Math.min(w, d) + ':' + b.hu,
        groupName: (p ? p.name : 'Bin ' + Math.max(w, d) + '×' + Math.min(w, d)) + ' · ' + b.hu + 'u',
        custom: !!p
      });
    });
    return items;
  }
  function countOf(items) { const done = items.filter(i => i.printed).length; return { done, total: items.length, left: items.length - done }; }
  function drawerCount(dr) { return countOf(itemsOf(dr)); }
  function tbCount(tb) { return countOf(tb.drawers.flatMap(itemsOf)); }
  function planCount() { return countOf(plan.toolboxes.flatMap(tb => tb.drawers.flatMap(itemsOf))); }

  /* ============================== HISTORY / SAVE ============================== */
  const undoStack = [], redoStack = [];
  let lastCoalesce = null, lastCoalesceAt = 0, saveTimer = null;
  function snapshot() { return JSON.stringify(plan); }
  function change(fn, coalesceKey) {
    const now = Date.now();
    if (!(coalesceKey && coalesceKey === lastCoalesce && now - lastCoalesceAt < 1500)) {
      undoStack.push(snapshot());
      if (undoStack.length > 100) undoStack.shift();
      redoStack.length = 0;
    }
    lastCoalesce = coalesceKey || null; lastCoalesceAt = now;
    fn();
    persist();
    render();
  }
  function undo() {
    if (!undoStack.length) return toast('Nothing to undo');
    redoStack.push(snapshot()); plan = normalizePlan(JSON.parse(undoStack.pop())); lastCoalesce = null;
    ui.sel = null; persist(); render();
  }
  function redo() {
    if (!redoStack.length) return toast('Nothing to redo');
    undoStack.push(snapshot()); plan = normalizePlan(JSON.parse(redoStack.pop())); lastCoalesce = null;
    ui.sel = null; persist(); render();
  }
  function persist() {
    clearTimeout(saveTimer);
    $('#saved').textContent = 'Saving…';
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE, snapshot()); $('#saved').textContent = 'Saved'; }
      catch (e) { $('#saved').textContent = 'Not saved!'; toast('Could not save to this browser: ' + e.message); }
    }, 250);
  }
  function persistUi() {
    const { tbId, drId, view, showPlates, rightTab, listScope, presetHu, collapsed, cam, open } = ui;
    try { localStorage.setItem(UI_STORE, JSON.stringify({ tbId, drId, view, showPlates, rightTab, listScope, presetHu, collapsed, cam, open })); } catch (e) { /* ignore */ }
  }

  /* ============================== RENDER ============================== */
  function render() {
    ensureNav();
    const ae = document.activeElement;
    const focusKey = ae && ae.dataset ? ae.dataset.fk : null;
    const selStart = ae && 'selectionStart' in ae ? ae.selectionStart : null;
    renderTop(); renderLeft(); renderMain(); renderRight();
    if (focusKey) {
      const el = document.querySelector('[data-fk="' + focusKey + '"]');
      if (el) { el.focus(); try { if (selStart != null) el.setSelectionRange(selStart, selStart); } catch (e) { /* not text */ } }
    }
    persistUi();
  }

  function progress(c, cls = '') {
    const pct = c.total ? Math.round(c.done / c.total * 100) : 0;
    return '<span class="prog ' + cls + '" title="' + c.done + ' of ' + c.total + ' printed"><span class="bar"><i style="width:' + pct + '%"></i></span>' +
      (c.total ? (c.left ? '<b>' + c.left + '</b> left' : '<b class="ok">✓ all printed</b>') : '<span class="muted">empty</span>') + '</span>';
  }

  function renderTop() {
    const c = planCount();
    $('#totals').innerHTML = c.total ? '<b>' + c.done + '</b> of ' + c.total + ' parts printed · <b>' + c.left + '</b> to go' : '';
  }

  function renderLeft() {
    let h = '<div class="panel-head"><span>Toolboxes</span><button class="btn small" data-act="add-toolbox">+ Toolbox</button></div><nav class="tree">';
    plan.toolboxes.forEach(tb => {
      const open = !ui.collapsed[tb.id];
      const c = tbCount(tb);
      const tbActive = ui.view === 'toolbox' && tb.id === ui.tbId;
      h += '<div class="tb' + (tb.id === ui.tbId ? ' cur' : '') + '">' +
        '<div class="tb-row' + (tbActive ? ' active' : '') + '"><button class="twisty" data-act="twisty" data-tb="' + tb.id + '" aria-label="Expand">' + (open ? '▾' : '▸') + '</button>' +
        '<button class="tb-name" data-act="open-tb" data-tb="' + tb.id + '">' + esc(tb.name) + '</button>' + progress(c, 'mini') + '</div>';
      if (open) {
        h += '<ul>';
        tb.drawers.forEach(dr => {
          const dc = drawerCount(dr);
          const active = ui.view === 'drawer' && dr.id === ui.drId && tb.id === ui.tbId;
          h += '<li><button class="dr-row' + (active ? ' active' : '') + '" data-act="open-dr" data-tb="' + tb.id + '" data-dr="' + dr.id + '">' +
            '<span class="dr-name">' + esc(dr.name) + sizeBadge(dr) + '</span>' +
            progress(dc, 'mini') + '</button></li>';
        });
        h += '<li><button class="add-dr" data-act="add-drawer" data-tb="' + tb.id + '">+ Add drawer</button></li></ul>';
      }
      h += '</div>';
    });
    h += '</nav>';
    $('#left').innerHTML = h;
  }

  function renderMain() {
    const tb = curTb();
    if (!tb) { $('#main').innerHTML = '<div class="empty-main"><p>No toolboxes yet.</p><button class="btn primary" data-act="add-toolbox">+ Add a toolbox</button></div>'; return; }
    if (ui.view === 'toolbox') return renderToolbox(tb);
    renderDrawer(tb, curDr());
  }

  function miniMap(dr) {
    const G = gridOf(dr);
    let s = '<svg class="mini" viewBox="-4 -4 ' + (dr.w + 8) + ' ' + (dr.d + 8) + '" preserveAspectRatio="xMidYMid meet">';
    s += '<rect x="0" y="0" width="' + dr.w + '" height="' + dr.d + '" rx="6" class="m-drawer"/>';
    s += '<rect x="' + G.ox + '" y="' + G.oy + '" width="' + G.cols * G.g + '" height="' + G.rows * G.g + '" class="m-grid"/>' + printedShapes(dr);
    dr.bins.forEach(b => {
      const [w, d] = fp(b);
      s += '<rect x="' + (G.ox + b.x * G.g + 2) + '" y="' + (G.oy + b.y * G.g + 2) + '" width="' + (w * G.g - 4) + '" height="' + (d * G.g - 4) + '" rx="5" fill="' + binColor(b) + '" opacity="' + (b.printed ? 1 : 0.45) + '"/>';
    });
    return s + '</svg>';
  }

  function renderToolbox(tb) {
    const c = tbCount(tb);
    const o = outerOf(tb);
    let h = '<div class="view-head"><div><h1>' + esc(tb.name) + '</h1><div class="sub">' +
      (tb.outer ? fmtMm(o.w) + ' × ' + fmtMm(o.d) + ' × ' + fmtMm(o.h) + ' mm outside' : '<span class="badge warn" title="Box size is worked out from the drawers until you enter it">outside size: auto</span>') +
      ' · ' + tb.drawers.length + ' drawer' + (tb.drawers.length === 1 ? '' : 's') + ' · ' + progress(c) + '</div></div>' +
      '<div class="actions"><button class="btn primary" data-act="tb-settings" data-tb="' + tb.id + '">Toolbox size &amp; colour</button>' +
      '<button class="btn" data-act="add-drawer" data-tb="' + tb.id + '">+ Add drawer</button>' +
      '<button class="btn danger" data-act="delete-tb" data-tb="' + tb.id + '">Delete</button></div></div>';
    h += '<div class="stage" id="stage"></div>';
    h += '<div class="strip">';
    tb.drawers.forEach((dr, i) => {
      const dc = drawerCount(dr);
      h += '<div class="chip"><button class="chip-open" data-act="dive" data-tb="' + tb.id + '" data-dr="' + dr.id + '">' + miniMap(dr) +
        '<span class="chip-name">' + esc(dr.name) + sizeBadge(dr) + '</span>' + progress(dc, 'mini') + '</button>' +
        '<span class="chip-btns"><button class="icon" title="Move up" data-act="dr-up" data-tb="' + tb.id + '" data-dr="' + dr.id + '"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button class="icon" title="Move down" data-act="dr-down" data-tb="' + tb.id + '" data-dr="' + dr.id + '"' + (i === tb.drawers.length - 1 ? ' disabled' : '') + '>↓</button>' +
        '<button class="icon" title="Edit drawer" data-act="edit-drawer" data-tb="' + tb.id + '" data-dr="' + dr.id + '">✎</button></span></div>';
    });
    h += '<button class="chip add" data-act="add-drawer" data-tb="' + tb.id + '">+ Add drawer</button></div>';
    $('#main').innerHTML = h;
    mountScene(tb);
  }

  let scene = null, diving = false, camT = 0;
  function mountScene(tb) {
    const stage = $('#stage');
    scene = null;
    if (!stage || !window.GF3D) return;
    if (!tb.drawers.length) { stage.innerHTML = '<div class="stage-empty">Add a drawer to see the toolbox.</div>'; return; }
    scene = window.GF3D.mount(stage, sceneModel(tb), {
      cam: ui.cam,
      open: ui.open,
      overlay: '<div class="stage-hint">Click a drawer face: open/close · click inside: fly in and edit · drag: turn · right-drag: pan · scroll: zoom · ' +
        '<button class="link" data-act="close-drawers">close all</button> · <button class="link" data-act="reset-cam">reset view</button></div>',
      onDrawer: id => diveInto(tb, id),
      onToggle: (id, open) => { ui.open = ui.open.filter(x => x !== id); if (open) ui.open.push(id); persistUi(); },
      onCam: () => { clearTimeout(camT); camT = setTimeout(persistUi, 400); }
    });
    const ret = ui.returning; ui.returning = null;
    if (ret && tb.drawers.some(d => d.id === ret)) scene.surface(ret, () => persistUi());
    else scene.home(false);
  }
  function diveInto(tb, drId) {
    if (diving) return;
    if (!(ui.view === 'toolbox' && ui.tbId === tb.id && scene)) { ui.tbId = tb.id; ui.drId = drId; ui.view = 'drawer'; ui.sel = null; return render(); }
    diving = true;
    if (!ui.open.includes(drId)) ui.open.push(drId);
    scene.dive(drId, () => { diving = false; ui.tbId = tb.id; ui.drId = drId; ui.view = 'drawer'; ui.sel = null; ui.arrive = true; render(); });
  }
  function surfaceTo(tb) {
    const dr = curDr();
    if (ui.view === 'drawer' && dr && tb.drawers.includes(dr)) { ui.returning = dr.id; if (!ui.open.includes(dr.id)) ui.open.push(dr.id); }
    ui.tbId = tb.id; ui.view = 'toolbox'; ui.sel = null; ui.tool = null; ui.collapsed[tb.id] = false;
    render();
  }

  function presetOptions(sel) {
    return '<option value="">Custom</option>' + Object.keys(PRESETS_TB).map(k => '<option value="' + k + '"' + (sel === k ? ' selected' : '') + '>' + esc(PRESETS_TB[k].label) + '</option>').join('');
  }
  function newToolboxDialog() {
    modal('New toolbox', '<label class="field">Name<input id="n-name" value="Toolbox ' + (plan.toolboxes.length + 1) + '"></label>' +
      '<label class="field">Cabinet<select id="n-preset">' + presetOptions('husky46deep') + '</select></label>' +
      '<p class="muted small">A preset sets the outside size and the drawer layout. Pick Custom to start with one drawer and enter your own sizes.</p>',
      [{ label: 'Cancel' }, {
        label: 'Add toolbox', cls: 'primary', primary: true, onClick: dlg => {
          const name = $('#n-name', dlg).value.trim() || 'Toolbox';
          const key = $('#n-preset', dlg).value;
          change(() => {
            const t = key ? presetToolbox(key, name) : { id: uid(), name, outer: null, color: TB_COLORS[0], style: { top: 'steel', casters: false, handle: false }, drawers: [newDrawer('Top drawer', 1000, 450, 75)] };
            plan.toolboxes.push(t); ui.tbId = t.id; ui.view = 'toolbox';
          });
        }
      }]);
  }

  function toolboxDialog(tb) {
    const o = outerOf(tb);
    let unit = ui.lenUnit || 'in';
    const st = tb.style || {};
    const show = v => unit === 'in' ? String(Math.round(v / 25.4 * 100) / 100) : fmtMm(v);
    const nBins = tb.drawers.reduce((a, d) => a + d.bins.length, 0);
    const body = '<label class="field">Name<input id="t-name" value="' + esc(tb.name) + '"></label>' +
      '<label class="field">Cabinet<select id="t-preset">' + presetOptions(tb.preset || '') + '</select></label>' +
      '<label class="check" id="t-relayout-row" hidden><input type="checkbox" id="t-relayout"> Also replace the drawers with this cabinet\'s 9-drawer layout' + (nBins ? ' <span class="badge bad">removes ' + nBins + ' placed bins</span>' : '') + '</label>' +
      '<div class="seg small-seg" id="t-unit"><button data-u="mm" class="' + (unit === 'mm' ? 'on' : '') + '">mm</button><button data-u="in" class="' + (unit === 'in' ? 'on' : '') + '">inches</button></div>' +
      '<label class="check"><input type="checkbox" id="t-auto"' + (tb.outer ? '' : ' checked') + '> Work the outside size out from the drawers</label>' +
      '<div class="grid3" id="t-dims"><label class="field">Width<input id="t-w" inputmode="decimal" value="' + show(o.w) + '"></label>' +
      '<label class="field">Depth<input id="t-d" inputmode="decimal" value="' + show(o.d) + '"></label>' +
      '<label class="field">Height<input id="t-h" inputmode="decimal" value="' + show(o.h) + '"></label></div>' +
      '<p class="muted small">Overall outside size, as on the spec sheet (height includes casters and top). Only used for the 3D view — the drawer insides set the grid.</p>' +
      '<div class="row btns"><label class="check"><input type="checkbox" id="t-wood"' + (st.top === 'wood' ? ' checked' : '') + '> Wood top</label>' +
      '<label class="check"><input type="checkbox" id="t-cast"' + (st.casters ? ' checked' : '') + '> Casters</label>' +
      '<label class="check"><input type="checkbox" id="t-hand"' + (st.handle ? ' checked' : '') + '> Side handle</label></div>' +
      '<div class="field">Colour<div class="swatches big" id="t-col">' + TB_COLORS.map(c => '<button type="button" class="swatch' + (tb.color === c ? ' on' : '') + '" data-c="' + c + '" style="background:' + c + '"></button>').join('') + '</div></div>';
    modal('Toolbox', body, [{ label: 'Cancel' }, {
      label: 'Save', cls: 'primary', primary: true, onClick: dlg => {
        const auto = $('#t-auto', dlg).checked;
        const v = { w: parseLen($('#t-w', dlg).value, unit), d: parseLen($('#t-d', dlg).value, unit), h: parseLen($('#t-h', dlg).value, unit) };
        if (!auto && !(v.w > 0 && v.d > 0 && v.h > 0)) return false;
        ui.lenUnit = unit;
        const key = $('#t-preset', dlg).value;
        const relayout = key && $('#t-relayout', dlg).checked;
        change(() => {
          tb.name = $('#t-name', dlg).value.trim() || tb.name;
          tb.preset = key || null;
          tb.outer = auto ? null : { w: r1(v.w), d: r1(v.d), h: r1(v.h) };
          tb.style = { top: $('#t-wood', dlg).checked ? 'wood' : 'steel', casters: $('#t-cast', dlg).checked, handle: $('#t-hand', dlg).checked };
          const on = $('#t-col .swatch.on', dlg);
          if (on) tb.color = on.dataset.c;
          if (relayout) { tb.drawers = presetDrawers(key); ui.sel = null; }
        });
      }
    }], dlg => {
      const sync = () => $$('#t-dims input', dlg).forEach(i => { i.disabled = $('#t-auto', dlg).checked; });
      $('#t-auto', dlg).onchange = sync; sync();
      const pickCol = c => $$('#t-col .swatch', dlg).forEach(x => x.classList.toggle('on', x.dataset.c === c));
      $$('#t-col .swatch', dlg).forEach(b => b.onclick = () => pickCol(b.dataset.c));
      $('#t-preset', dlg).onchange = () => {
        const key = $('#t-preset', dlg).value;
        $('#t-relayout-row', dlg).hidden = !key;
        if (!key) return;
        const pr = PRESETS_TB[key];
        $('#t-auto', dlg).checked = false; sync();
        $('#t-w', dlg).value = show(pr.outer.w); $('#t-d', dlg).value = show(pr.outer.d); $('#t-h', dlg).value = show(pr.outer.h);
        $('#t-wood', dlg).checked = pr.style.top === 'wood'; $('#t-cast', dlg).checked = pr.style.casters; $('#t-hand', dlg).checked = pr.style.handle;
        pickCol(pr.color);
      };
      $$('#t-unit button', dlg).forEach(b => b.onclick = () => {
        const v = { w: parseLen($('#t-w', dlg).value, unit), d: parseLen($('#t-d', dlg).value, unit), h: parseLen($('#t-h', dlg).value, unit) };
        unit = b.dataset.u;
        $$('#t-unit button', dlg).forEach(x => x.classList.toggle('on', x === b));
        ['w', 'd', 'h'].forEach(k => { if (v[k] > 0) $('#t-' + k, dlg).value = show(v[k]); });
      });
    });
  }

  function fmtMm(v) { return String(r1(v)); }
  function sizeBadge(dr, long) {
    if (dr.placeholder) return ' <span class="badge warn" title="Estimated size — measure the inside of this drawer">' + (long ? 'estimated size' : 'size?') + '</span>';
    if (dr.fromSpec) return ' <span class="badge info" title="Size from the product listing — measure to confirm before printing">' + (long ? 'size from spec sheet' : 'spec') + '</span>';
    return '';
  }

  function renderDrawer(tb, dr) {
    const G = gridOf(dr);
    const mh = maxHu(dr);
    const plates = platesOf(dr);
    const dc = drawerCount(dr);
    let h = '<div class="view-head"><div><div class="crumb"><button class="link" data-act="open-tb" data-tb="' + tb.id + '">' + esc(tb.name) + '</button> ›</div>' +
      '<h1>' + esc(dr.name) + sizeBadge(dr, true) + '</h1>' +
      '<div class="sub">' + fmtMm(dr.w) + ' × ' + fmtMm(dr.d) + ' × ' + fmtMm(dr.h) + ' mm inside · <b>' + G.cols + ' × ' + G.rows + '</b> grid' +
      (G.lx > 0.5 || G.ly > 0.5 ? ' · spare ' + fmtMm(G.lx) + ' × ' + fmtMm(G.ly) + ' mm' : '') +
      ' · bins up to <b>' + mh + 'u</b> tall · ' + plates.length + ' baseplate' + (plates.length === 1 ? '' : 's') + '</div></div>' +
      '<div class="actions">' +
      '<button class="btn" data-act="open-tb" data-tb="' + tb.id + '" title="Close the drawer and go back to the 3D toolbox">‹ Toolbox</button>' +
      '<button class="btn primary" data-act="edit-drawer" data-tb="' + tb.id + '" data-dr="' + dr.id + '">' + (dr.placeholder ? 'Enter measurements' : 'Edit size') + '</button>' +
      '<label class="toggle"><input type="checkbox" data-act="toggle-plates"' + (ui.showPlates ? ' checked' : '') + '> Baseplates</label>' +
      '<button class="btn" data-act="fill" title="Fill every empty spot with the selected bin">Fill gaps</button>' +
      '<button class="btn" data-act="clear-drawer">Clear</button></div></div>';
    if (dr.placeholder) h += '<div class="notice">Estimated size — measure the inside of this drawer (width × depth × height) and hit <b>Enter measurements</b>. Inches are fine.</div>';
    else if (dr.fromSpec) h += '<div class="notice info">Size is from the product listing (' + (Math.round(dr.w / 25.4 * 10) / 10) + ' × ' + (Math.round(dr.d / 25.4 * 10) / 10) + ' × ' + (Math.round(dr.h / 25.4 * 10) / 10) + ' in). Measure the inside before printing baseplates — listings are often outside sizes.</div>';
    const arrive = ui.arrive; ui.arrive = false;
    h += plateBar(dr);
    h += '<div class="editor-wrap' + (arrive ? ' arrive' : '') + '"><div class="editor" id="editor">' + editorSvg(dr) + '</div>' + inspector(dr) +
      '<div class="hint" id="hint">' + editorHint(dr) + '</div></div>';
    h += '<div class="legend"><span><i class="sw printed"></i>Printed</span><span><i class="sw todo"></i>Not printed yet</span><span><i class="sw plate"></i>Baseplate split (fits the ' + S().bedX + '×' + S().bedY + ' bed)</span><span><i class="sw spare"></i>Spare space</span>' +
      '<span class="kbd-help">R rotate · Del remove · P printed · Esc cancel</span></div>';
    $('#main').innerHTML = h;
    bindEditor(dr);
  }

  function editorHint(dr) {
    const G = gridOf(dr);
    if (!G.cols || !G.rows) return 'This drawer is smaller than one 42 mm cell — check the size.';
    if (ui.tool) {
      const t = toolSize();
      return 'Placing <b>' + esc(toolName()) + '</b> (' + t[0] + '×' + t[1] + ') — click to drop, <b>R</b> to rotate, <b>Esc</b> or right-click to stop.';
    }
    if (!dr.bins.length) return 'Pick a bin size or one of your parts on the right, then click in the grid to place it.';
    return 'Click a bin to select it, drag to move it. Double-click to rename.';
  }

  function webPath(x, y, w, d, g) { // a tile's solid part: the outline with every cell opening cut out
    const i = 3, r = 4, s = g - 2 * i - 2 * r, a = 'a' + r + ' ' + r + ' 0 0 1 ';
    let p = 'M' + x + ' ' + y + 'h' + w * g + 'v' + d * g + 'h' + -w * g + 'z';
    for (let c = 0; c < w; c++) for (let q = 0; q < d; q++) p += 'M' + (x + c * g + i + r) + ' ' + (y + q * g + i) + 'h' + s + a + r + ' ' + r + 'v' + s + a + -r + ' ' + r + 'h' + -s + a + -r + ' ' + -r + 'v' + -s + a + r + ' ' + -r + 'z';
    return p;
  }

  function editorSvg(dr) {
    const G = gridOf(dr), g = G.g, pad = 14;
    const vw = dr.w + pad * 2, vh = dr.d + pad * 2 + 16;
    let s = '<svg id="esvg" viewBox="' + (-pad) + ' ' + (-pad) + ' ' + vw + ' ' + vh + '" preserveAspectRatio="xMidYMid meet">';
    s += '<defs><pattern id="cells" width="' + g + '" height="' + g + '" patternUnits="userSpaceOnUse" x="' + G.ox + '" y="' + G.oy + '">' +
      '<rect x="1.5" y="1.5" width="' + (g - 3) + '" height="' + (g - 3) + '" rx="4" class="cell"/></pattern>' +
      '<pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" class="hatch-bg"/><line x1="0" y1="0" x2="0" y2="8" class="hatch-line"/></pattern>' +
      '<pattern id="stripes" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#fff" stroke-opacity=".35" stroke-width="2.4"/></pattern></defs>';
    s += '<rect x="0" y="0" width="' + dr.w + '" height="' + dr.d + '" rx="6" class="drawer" fill="url(#hatch)"/>';
    s += '<rect x="' + G.ox + '" y="' + G.oy + '" width="' + G.cols * g + '" height="' + G.rows * g + '" class="gridbg"/>';
    s += '<rect x="' + G.ox + '" y="' + G.oy + '" width="' + G.cols * g + '" height="' + G.rows * g + '" fill="url(#cells)"/>';
    if (ui.showPlates) {
      platesOf(dr).sort((a, b) => a.printed - b.printed).forEach(p => { // printed ones on top, so their green edge is not covered
        const sel = ui.sel && ui.sel.type === 'plate' && ui.sel.key === p.key;
        s += '<g class="plate' + (p.printed ? ' done' : '') + (sel ? ' sel' : '') + '" data-plate="' + esc(p.key) + '" data-size="' + sizeKey(p.w, p.d) + '"><rect x="' + (G.ox + p.x * g) + '" y="' + (G.oy + p.y * g) + '" width="' + p.w * g + '" height="' + p.d * g + '"/>' +
          (p.printed ? '<path class="web" d="' + webPath(G.ox + p.x * g, G.oy + p.y * g, p.w, p.d, g) + '"/>' : '') +
          '<text x="' + (G.ox + p.x * g + (p.printed ? 7 : 4)) + '" y="' + (G.oy + (p.y + p.d) * g - (p.printed ? 8 : 4)) + '">P' + p.n + ' ' + p.w + '×' + p.d + (p.printed ? ' ✓' : '') + '</text></g>';
      });
    }
    if (ui.showPlates && r05ok()) {
      const sp = spacersOf(dr), sel = ui.sel && ui.sel.type === 'spacer';
      if (sp.strips.length) s += '<g class="spc' + (sp.printed ? ' done' : '') + (sel ? ' sel' : '') + '" data-spacer="1"><title>Spacers' + (sp.printed ? ' · printed' : '') + '</title>' +
        sp.strips.map(p => '<rect x="' + p.x + '" y="' + p.y + '" width="' + p.w + '" height="' + p.d + '"/>').join('') + '</g>';
    }
    const mh = maxHu(dr);
    const tints = new Set();
    dr.bins.forEach(b => {
      const [w, d] = fp(b);
      const x = G.ox + b.x * g + 2, y = G.oy + b.y * g + 2, bw = w * g - 4, bd = d * g - 4;
      const mv = modelViews(b);
      if (mv) { // real top view of the imported model
        const col = binColor(b), tid = 'tint-' + col.replace(/[^a-z0-9]/gi, '');
        tints.add(col);
        const sel = ui.sel && ui.sel.type === 'bin' && ui.sel.id === b.id;
        const tall = b.hu > mh;
        const label = b.label || binName(b);
        const fit = Math.min(1, (b.rot ? bd : bw) / mv.size[0], (b.rot ? bw : bd) / mv.size[1]); // never spill past the bin
        const sx = mv.size[0] * fit, sy = mv.size[1] * fit;
        const cx = G.ox + (b.x + w / 2) * g, cy = G.oy + (b.y + d / 2) * g;
        const fs = clamp(Math.min(bw / 7, bd / 4), 5.5, 12);
        const maxChars = Math.max(3, Math.floor(bw / (fs * 0.56)));
        const shown = label.length > maxChars ? label.slice(0, maxChars - 1) + '…' : label;
        s += '<g class="bin model' + (b.printed ? ' done' : ' todo') + (sel ? ' sel' : '') + (tall ? ' tall' : '') + '" data-bin="' + b.id + '">' +
          '<title>' + esc(label) + ' — ' + w + '×' + d + ' · ' + b.hu + 'u' + (b.printed ? ' · printed' : ' · not printed') + (tall ? ' · TOO TALL for this drawer' : '') + '</title>' +
          '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + bd + '" rx="5" fill="' + col + '" class="mbody"/>' +
          '<image href="' + mv.urls.top + '" x="' + (cx - sx / 2) + '" y="' + (cy - sy / 2) + '" width="' + sx + '" height="' + sy + '" preserveAspectRatio="none" filter="url(#' + tid + ')"' +
          (b.rot ? ' transform="rotate(90 ' + cx + ' ' + cy + ')"' : '') + ' class="mimg"/>' +
          (b.printed ? '' : '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + bd + '" rx="5" fill="url(#stripes)" pointer-events="none" opacity=".7"/>') +
          '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + bd + '" rx="5" class="outline"/>' +
          '<text x="' + (x + 4) + '" y="' + (y + bd - 4) + '" font-size="' + fs + '" class="lbl mlbl">' + esc(shown) + (b.printed ? ' ✓' : '') + (tall ? ' ⚠' : '') + '</text></g>';
        return;
      }
      const sel = ui.sel && ui.sel.type === 'bin' && ui.sel.id === b.id;
      const tall = b.hu > mh;
      const col = binColor(b);
      const label = b.label || binName(b);
      const fs = clamp(Math.min(bw / 6, bd / 3.4), 6, 16);
      const maxChars = Math.max(3, Math.floor(bw / (fs * 0.56)));
      const shown = label.length > maxChars ? label.slice(0, maxChars - 1) + '…' : label;
      s += '<g class="bin' + (b.printed ? ' done' : ' todo') + (sel ? ' sel' : '') + (tall ? ' tall' : '') + '" data-bin="' + b.id + '">' +
        '<title>' + esc(label) + ' — ' + w + '×' + d + ' · ' + b.hu + 'u' + (b.printed ? ' · printed' : ' · not printed') + (tall ? ' · TOO TALL for this drawer' : '') + '</title>' +
        '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + bd + '" rx="5" fill="' + col + '" class="body"/>' +
        (b.printed ? '' : '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + bd + '" rx="5" fill="url(#stripes)" pointer-events="none"/>') +
        '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + bd + '" rx="5" class="outline"/>' +
        '<text x="' + (x + bw / 2) + '" y="' + (y + bd / 2) + '" font-size="' + fs + '" class="lbl">' + esc(shown) + '</text>' +
        '<text x="' + (x + bw / 2) + '" y="' + (y + bd / 2 + fs * 1.15) + '" font-size="' + (fs * 0.72) + '" class="lbl2">' + w + '×' + d + ' · ' + b.hu + 'u' + (b.printed ? ' ✓' : '') + (tall ? ' ⚠' : '') + '</text></g>';
    });
    if (tints.size) s += '<defs>' + Array.from(tints).map(c => '<filter id="tint-' + c.replace(/[^a-z0-9]/gi, '') + '" color-interpolation-filters="sRGB"><feFlood flood-color="' + c + '" result="f"/><feComposite in="f" in2="SourceGraphic" operator="in" result="c"/><feBlend in="c" in2="SourceGraphic" mode="multiply"/></filter>').join('') + '</defs>';
    s += '<rect id="ghost" class="ghost" x="0" y="0" width="0" height="0" rx="5" visibility="hidden"/>';
    s += '<text x="' + dr.w / 2 + '" y="' + (dr.d + 11) + '" class="front">FRONT</text>';
    return s + '</svg>';
  }

  function inspector(dr) {
    if (!ui.sel) return '';
    if (ui.sel.type === 'spacer') return spacerInspector(dr);
    if (ui.sel.type === 'plate') {
      const p = platesOf(dr).find(x => x.key === ui.sel.key);
      if (!p) return '';
      return plateInspector(dr, p);
    }
    const b = dr.bins.find(x => x.id === ui.sel.id);
    if (!b) return '';
    const [w, d] = fp(b);
    const p = b.partId ? partById(b.partId) : null;
    const mh = maxHu(dr);
    let h = '<div class="inspector"><div class="ins-head"><b>' + esc(binName(b)) + '</b><button class="icon" data-act="deselect" title="Close">✕</button></div>' +
      '<div class="ins-sub">' + w + '×' + d + ' units' + (p && p.file ? ' · from ' + esc(p.file) : '') + '</div>' +
      '<label class="field">Label<input type="text" data-fk="label" data-act="bin-label" value="' + esc(b.label) + '" placeholder="e.g. 10 mm sockets" maxlength="60"></label>' +
      '<div class="row"><label class="field">Height<span class="stepper"><button class="icon" data-act="bin-hu" data-d="-1">−</button><b>' + b.hu + 'u</b><button class="icon" data-act="bin-hu" data-d="1">+</button></span></label>' +
      '<span class="muted small">' + (b.hu * S().unitH) + ' mm' + (b.hu > mh ? ' <span class="badge bad">too tall (max ' + mh + 'u)</span>' : '') + '</span></div>' +
      '<label class="check big"><input type="checkbox" data-act="bin-printed"' + (b.printed ? ' checked' : '') + '> Printed</label>' +
      '<div class="swatches">' + COLORS.map(c => '<button class="swatch' + (binColor(b) === c ? ' on' : '') + '" style="background:' + c + '" data-act="bin-color" data-c="' + c + '" title="Colour"></button>').join('') + '</div>' +
      '<div class="row btns"><button class="btn small" data-act="bin-rot">Rotate (R)</button><button class="btn small" data-act="bin-dup">Duplicate</button><button class="btn small danger" data-act="bin-del">Remove</button></div></div>';
    return h;
  }

  function renderRight() {
    const tabs = '<div class="tabs"><button class="tab' + (ui.rightTab === 'parts' ? ' on' : '') + '" data-act="tab" data-t="parts">Add bins</button>' +
      '<button class="tab' + (ui.rightTab === 'list' ? ' on' : '') + '" data-act="tab" data-t="list">Print list</button></div>';
    $('#right').innerHTML = tabs + '<div class="tab-body">' + (ui.rightTab === 'parts' ? partsPanel() : listPanel()) + '</div>';
  }

  function toolSize() {
    const t = ui.tool;
    if (!t) return [0, 0];
    if (t.type === 'part') { const p = partById(t.partId); if (!p) return [1, 1]; return t.rot ? [p.d, p.w] : [p.w, p.d]; }
    return t.rot ? [t.d, t.w] : [t.w, t.d];
  }
  function toolName() {
    const t = ui.tool;
    if (!t) return '';
    if (t.type === 'part') { const p = partById(t.partId); return p ? p.name : 'part'; }
    return 'Bin ' + t.w + '×' + t.d + ' · ' + t.hu + 'u';
  }

  function partsPanel() {
    const dr = curDr();
    const mh = dr ? maxHu(dr) : 99;
    const t = ui.tool;
    let h = '<section><h3>Standard bins</h3><div class="hu-row"><span>Height</span><span class="stepper"><button class="icon" data-act="preset-hu" data-d="-1">−</button><b>' + ui.presetHu + 'u</b><button class="icon" data-act="preset-hu" data-d="1">+</button></span>' +
      '<span class="muted small">' + ui.presetHu * S().unitH + ' mm' + (dr && ui.presetHu > mh ? ' · <span class="bad-text">too tall here (max ' + mh + 'u)</span>' : '') + '</span></div>';
    h += '<div class="presets">';
    PRESETS.forEach(([w, d]) => {
      const on = t && t.type === 'preset' && ((t.w === w && t.d === d) || (t.w === d && t.d === w));
      h += '<button class="preset' + (on ? ' on' : '') + '" data-act="pick-preset" data-w="' + w + '" data-d="' + d + '" title="' + w + '×' + d + ' bin">' + presetIcon(w, d) + '<span>' + w + '×' + d + '</span></button>';
    });
    h += '</div><div class="custom-size"><span>Other size</span><input type="number" min="1" max="20" value="' + (t && t.type === 'preset' ? t.w : 2) + '" id="cw" aria-label="Width units"> × <input type="number" min="1" max="20" value="' + (t && t.type === 'preset' ? t.d : 3) + '" id="cd" aria-label="Depth units"><button class="btn small" data-act="pick-custom-size">Use</button></div></section>';

    h += '<section><div class="sec-head"><h3>My parts</h3><button class="btn small" data-act="import-model">Import STL / 3MF</button></div>';
    if (!plan.parts.length) {
      h += '<p class="muted small">Import your own bin designs — the footprint is read from the file. Or drop files anywhere on this window. <button class="link" data-act="new-part">Add one by size</button></p>';
    } else {
      h += '<ul class="parts">';
      plan.parts.forEach(p => {
        const on = t && t.type === 'part' && t.partId === p.id;
        const used = plan.toolboxes.reduce((n, tb) => n + tb.drawers.reduce((m, d2) => m + d2.bins.filter(b => b.partId === p.id).length, 0), 0);
        h += '<li class="part' + (on ? ' on' : '') + '"><button class="part-main" data-act="pick-part" data-id="' + p.id + '">' + (p.hasModel && window.GFViews && window.GFViews.get(p.id) ? '<i class="pthumb" style="--c:' + p.color + ';--img:url(' + window.GFViews.get(p.id).urls.top + ')"></i>' : '<i class="dot" style="background:' + p.color + '"></i>') +
          '<span class="pn">' + esc(p.name) + '</span><span class="muted small">' + p.w + '×' + p.d + ' · ' + p.hu + 'u' + (used ? ' · used ' + used + '×' : '') + '</span></button>' +
          '<button class="icon" data-act="edit-part" data-id="' + p.id + '" title="Edit part">✎</button></li>';
      });
      h += '</ul><button class="link small" data-act="new-part">+ Add a part by size</button>';
    }
    h += '</section>';
    if (t) h += '<div class="tool-bar">Placing: <b>' + esc(toolName()) + '</b><button class="btn small" data-act="cancel-tool">Done</button></div>';
    return h;
  }

  function presetIcon(w, d) {
    const u = 9, W = w * u, D = d * u;
    let s = '<svg viewBox="0 0 ' + (W + 2) + ' ' + (D + 2) + '" width="' + Math.min(54, W + 2) + '" height="' + Math.min(36, D + 2) + '" preserveAspectRatio="xMidYMid meet"><rect x="1" y="1" width="' + W + '" height="' + D + '" rx="2" class="pi"/>';
    for (let i = 1; i < w; i++) s += '<line x1="' + (1 + i * u) + '" y1="1" x2="' + (1 + i * u) + '" y2="' + (D + 1) + '" class="pl"/>';
    for (let j = 1; j < d; j++) s += '<line x1="1" y1="' + (1 + j * u) + '" x2="' + (W + 1) + '" y2="' + (1 + j * u) + '" class="pl"/>';
    return s + '</svg>';
  }

  /* ============================== BASEPLATE PRINTING (R05) ============================== */
  const sizeKey = (w, d) => Math.max(w, d) + 'x' + Math.min(w, d);
  const r05ok = () => window.R05 && S().grid === 42;
  function sizeGroups(dr) { // this drawer's tiles grouped by size (rotations pooled)
    const m = new Map();
    platesOf(dr).forEach(p => {
      const k = sizeKey(p.w, p.d);
      if (!m.has(k)) m.set(k, { key: k, w: Math.max(p.w, p.d), d: Math.min(p.w, p.d), plates: [] });
      m.get(k).plates.push(p);
    });
    return Array.from(m.values()).map(g => Object.assign(g, { total: g.plates.length, done: g.plates.filter(p => p.printed).length }))
      .sort((a, b) => b.w * b.d - a.w * a.d);
  }
  function stackMax(w, d) { // how many of this size fit in one print
    if (!r05ok()) return 1;
    return Math.max(1, window.R05.capacity(w, d, !!ui.centerTower));
  }
  const anchorMode = () => ui.anchors == null ? 'outside' : ui.anchors;
  function stackInfo(n) { return n === 1 ? 'one tile, flat on the bed · PLA only' : n + ' tiles stacked in one print · ' + (n * 4.6 - 0.4).toFixed(1) + ' mm tall · needs PETG in the 2nd nozzle, peel apart after'; }
  function plateInspector(dr, p) {
    const g = S().grid, k = sizeKey(p.w, p.d);
    const grp = sizeGroups(dr).find(x => x.key === k);
    const left = grp.total - grp.done;
    const cap = stackMax(p.w, p.d);
    const want = clamp(ui.stackN || 1, 1, cap);
    let h = '<div class="inspector plate-ins"><div class="ins-head"><b>Baseplate P' + p.n + ' · ' + p.w + '×' + p.d + '</b><button class="icon" data-act="deselect" title="Close">✕</button></div>' +
      '<div class="ins-sub">' + p.w * g + ' × ' + p.d * g + ' mm · R05 interlocking tile</div>' +
      '<label class="check big done-toggle"><input type="checkbox" data-act="plate-printed" data-key="' + esc(p.key) + '"' + (p.printed ? ' checked' : '') + '> ' + (p.printed ? 'Printed ✓' : 'Mark this tile printed') + '</label>' +
      '<div class="size-count">This drawer needs <b>' + grp.total + '</b> of this size · <b>' + grp.done + '</b> printed' + (left ? ' · <b>' + left + '</b> to go' : ' ✓') + '</div>';
    if (!r05ok()) return h + '<p class="small muted">Tile files need the 42 mm grid.</p></div>';
    if (dr.placeholder || dr.fromSpec) h += '<div class="warn-box">Measure this drawer first: its size is ' + (dr.placeholder ? 'a guess' : 'from the spec sheet') + '. <button class="link" data-act="edit-drawer" data-tb="' + curTb().id + '" data-dr="' + dr.id + '">Enter measurements</button></div>';
    h += '<div class="ins-label">Tiles in one print</div><div class="stack-pick">';
    for (let n = 1; n <= Math.min(cap, 10); n++) h += '<button class="' + (n === want ? 'on' : '') + (n > Math.max(left, 1) ? ' extra' : '') + '" data-act="stack-n" data-n="' + n + '">' + n + '</button>';
    h += '</div><div class="small muted stack-info">' + stackInfo(want) + (want > 2 || (want === 2 && k !== '5x4') ? '<br>Not tested yet: only the 2-high 5×4 stack has been printed. Watch the first one.' : want === 2 ? '<br><b>Physically tested.</b>' : '') + (want > left ? '<br><b>' + (want - left) + ' more than this drawer needs</b> — use them in other drawers with this size.' : '') + '</div>';
    const markN = Math.min(want, left);
    if (window.R05.internal(p.w, p.d)) h += '<label class="check small-check"><input type="checkbox" data-act="center-tower"' + (ui.centerTower ? ' checked' : '') + '> Experimental: stack 6×5 with the tower inside a cell</label>';
    if (want > 1) h += '<label class="field" title="Cut the tabs with snippers before you separate the tiles">Snap-off corner anchors<select data-act="stack-anchors">' +
      [['outside', 'Beside the tile · tested'], ['inside', 'Inside the corner cells · not tested yet'], ['', 'None']].map(([v, l]) => '<option value="' + v + '"' + (anchorMode() === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>';
    h += '<button class="btn primary wide" data-act="plate-dl" data-w="' + p.w + '" data-d="' + p.d + '" data-n="' + want + '">⬇ Download for X2D (' + (want === 1 ? '1 tile' : want + '-tile stack') + ')</button>' +
      '<div class="row btns"><button class="btn small" data-act="plate-stl" data-w="' + p.w + '" data-d="' + p.d + '" title="One tile, for other slicers or printers">STL</button>' +
      (left ? '<button class="btn small" data-act="plate-mark" data-key="' + esc(p.key) + '" data-n="' + markN + '">Finished printing → mark ' + markN + ' done</button>' : '') + '</div>' +
      '<button class="link small" data-act="drawer-kit">Keys + whole-drawer kit…</button></div>';
    return h;
  }
  function plateBar(dr) {
    if (!r05ok() || !platesOf(dr).length) return '';
    const groups = sizeGroups(dr);
    const total = groups.reduce((a, g) => a + g.total, 0), done = groups.reduce((a, g) => a + g.done, 0);
    const kp = keyProgress(dr, platesOf(dr));
    let h = '<div class="pbar"><div class="pbar-head"><b>Baseplates to print</b><span class="muted">' + done + ' of ' + total + ' done</span>' +
      '<span class="spacer"></span><button class="btn small" data-act="drawer-kit" title="ZIP with every tile, the keys, the spacers and a printing guide">Whole drawer kit…</button></div><div class="pbar-rows">';
    groups.forEach(g => {
      const left = g.total - g.done, first = g.plates.find(p => !p.printed) || g.plates[0];
      const pct = Math.round(g.done / g.total * 100);
      h += '<div class="pbar-row' + (left ? '' : ' done') + '" data-hl="' + g.key + '"><span class="pbar-size">' + g.w + '×' + g.d + '</span>' +
        '<span class="pbar-cnt"><b>' + g.done + '</b>/' + g.total + (left ? '' : ' ✓') + '</span><span class="pbar-meter"><i style="width:' + pct + '%"></i></span>' +
        (left ? '<button class="btn small primary" data-act="plate-open" data-key="' + esc(first.key) + '">Print…</button><button class="btn small" data-act="plate-plus" data-size="' + g.key + '" title="Mark one more of this size printed">+1 done</button>' : '<span class="muted small">all printed</span>') + '</div>';
    });
    if (kp.qty) h += '<div class="pbar-row keys"><span class="pbar-size" title="Connectors, PETG Fit B (0.05 mm per side)">Keys</span><span class="pbar-cnt"><b>' + kp.done + '</b>/' + kp.qty + (kp.done >= kp.qty ? ' ✓' : '') + '</span><span class="pbar-meter"><i style="width:' + Math.round(kp.done / kp.qty * 100) + '%"></i></span>' +
      '<button class="btn small" data-act="models" data-page="key" title="Connector key files">Get keys…</button><button class="btn small" data-act="key-plus"' + (kp.done >= kp.qty ? ' disabled' : '') + '>+1 done</button></div>';
    h += spacerRow(dr);
    return h + '</div><div class="small muted pbar-tip">Click a size\'s <b>Print…</b> (or any P tile in the grid) to download it, alone or as a stack.</div></div>';
  }
  /* --- spacers --- */
  function spacerSwitch(dr) {
    const corner = dr.align === 'corner';
    return '<span class="seg spc-switch"><button class="' + (corner ? '' : 'on') + '" data-act="spacer-mode" data-m="center" title="Tiles centered, spacers on all 4 sides">All around</button>' +
      '<button class="' + (corner ? 'on' : '') + '" data-act="spacer-mode" data-m="corner" title="Tiles pushed to the back-left corner, spacers on the right and front">2 sides</button></span>';
  }
  function spacerRow(dr) {
    const sp = spacersOf(dr), n = sp.strips.length;
    if (!n && !sp.skipped.length) return '';
    return '<div class="pbar-row spacers' + (sp.printed ? ' done' : '') + '" data-hl="spacers"><span class="pbar-size">Spacers</span>' +
      '<span class="pbar-cnt">' + (n ? '<b>' + (sp.printed ? n : 0) + '</b>/' + n + (sp.printed ? ' ✓' : '') : '—') + '</span>' + spacerSwitch(dr) +
      (n ? '<button class="btn small' + (sp.printed ? '' : ' primary') + '" data-act="spacer-open">' + (sp.printed ? 'View' : 'Print…') + '</button><button class="btn small" data-act="spacer-mark">' + (sp.printed ? 'Undo done' : 'Mark done') + '</button>'
        : '<span class="muted small">gap too thin to fill</span>') + '</div>';
  }
  function spacerInspector(dr) {
    const sp = spacersOf(dr), n = sp.strips.length, corner = dr.align === 'corner';
    let h = '<div class="inspector plate-ins"><div class="ins-head"><b>Spacers</b><button class="icon" data-act="deselect" title="Close">✕</button></div>' + spacerSwitch(dr) +
      '<div class="ins-sub">' + (corner ? 'Tiles sit in the back-left corner. Strips go on the right and front.' : 'Tiles sit in the middle. Strips go on all 4 sides.') + '</div>';
    if (dr.placeholder || dr.fromSpec) h += '<div class="warn-box">Measure this drawer first: its size is ' + (dr.placeholder ? 'a guess' : 'from the spec sheet') + '. <button class="link" data-act="edit-drawer" data-tb="' + curTb().id + '" data-dr="' + dr.id + '">Enter measurements</button></div>';
    if (n) h += '<ul class="spc-list">' + sp.sizes.map(z => '<li><b>' + z.qty + '×</b> ' + fmtMm(z.len) + ' × ' + z.thick + ' mm <span class="muted">' + z.sides.join(' + ') + '</span></li>').join('') + '</ul>' +
      '<div class="small muted">' + window.Spacers.height + ' mm tall, level with the tiles. Loose strips with 0.5 mm of play, so they drop in.</div>';
    sp.skipped.forEach(k => { h += '<div class="small muted">No ' + k.side + ' strip: that gap is only ' + k.gap + ' mm.</div>'; });
    if (!n) return h + '</div>';
    const beds = window.Spacers.beds(sp.strips, bedDepth()).length;
    return h + '<label class="check big done-toggle"><input type="checkbox" data-act="spacer-printed"' + (sp.printed ? ' checked' : '') + '> ' + (sp.printed ? 'Printed ✓' : 'Mark spacers printed') + '</label>' +
      '<button class="btn primary wide" data-act="spacer-dl">⬇ Download for X2D (' + (beds === 1 ? 'all ' + n + ' in one print' : n + ' strips, ' + beds + ' prints') + ')</button>' +
      '<div class="row btns"><button class="btn small" data-act="spacer-stl" title="For other slicers or printers">STL</button></div></div>';
  }
  const bedDepth = () => Math.min(S().bedX, S().bedY) - 6;
  function markSpacers(dr, on) {
    const id = spacersOf(dr).id;
    change(() => { dr.spacersPrinted = Object.assign({}, dr.spacersPrinted, { [id]: on }); });
  }
  const spacerFile = (dr, prefix) => 'Spacers-' + (((prefix || '') + dr.name).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'drawer') + (dr.align === 'corner' ? '-2-sides' : '-all-around');
  function spacerKitRow(dr, box) { // what the drawer kit needs to know about this drawer's spacers
    const sp = spacersOf(dr);
    return { name: (box ? box.name + ' / ' : '') + dr.name, file: spacerFile(dr, box ? box.name + ' ' : ''), corner: dr.align === 'corner', strips: sp.strips, printed: sp.printed };
  }
  function spacerDownload(dr, stl) {
    try {
      const sp = spacersOf(dr), ext = stl ? '.stl' : '-X2D.3mf';
      const base = spacerFile(dr);
      const out = window.Spacers.files(sp.strips, bedDepth(), stl);
      const one = out.length === 1;
      saveBytes(one ? base + ext : base + '.zip', one ? out[0] : window.R05.zip(Object.fromEntries(out.map((b, i) => [base + '-' + (i + 1) + ext, b]))));
    } catch (e) { toast('Could not build the file: ' + e.message, 6000); }
  }
  function saveBytes(name, data) {
    const a = document.createElement('a');
    a.download = name; a.href = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }));
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    toast('Saved ' + name, 5000);
  }
  function markPlates(dr, startKey, n) { // mark the chosen tile, then the next unprinted ones of the same size
    const ref = platesOf(dr).find(p => p.key === startKey);
    if (!ref) return;
    const k = sizeKey(ref.w, ref.d);
    const order = [ref].concat(platesOf(dr).filter(p => p.key !== ref.key && sizeKey(p.w, p.d) === k));
    const todo = order.filter(p => !p.printed).slice(0, n);
    if (!todo.length) return;
    change(() => { todo.forEach(p => { dr.platePrinted[p.key] = true; }); });
    toast(todo.map(p => 'P' + p.n).join(', ') + ' marked printed');
  }
  async function plateDownload(w, d, n, stl) {
    const M = window.R05;
    toast('Building the file…', 9000);
    try {
      let name, data;
      if (stl) { name = 'R05-' + w + 'x' + d + '.stl'; data = M.stl(await M.tile(w, d)); }
      else { name = 'R05-' + w + 'x' + d + (M.internal(w, d) && n > 1 ? '-CENTER-EXPERIMENTAL' : '') + '-SOLID-' + n + 'up' + (n > 1 ? M.anchorTag(anchorMode()) : '') + '-X2D.3mf'; data = await M.stack(w, d, n, anchorMode()); }
      const a = document.createElement('a');
      a.download = name; a.href = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }));
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      toast('Saved ' + name + (stl ? '' : ' — open it in Bambu Studio and slice. When the print is done, hit "mark done".'), 7000);
    } catch (e) { toast('Could not build the file: ' + e.message, 6000); }
  }

  function keyProgress(dr, plates) {
    const id = R05.rev + '-' + plates.map(p=>p.key).join('|');
    const qty = R05.layout(plates).qty;
    return {id,qty,done:Math.min(qty,Math.max(0,parseInt(dr.keyCounts?.[id],10)||0))};
  }
  function printTools(dr){
    if(dr.placeholder || dr.fromSpec || S().grid!==42) return '<p class="small muted">Use measured dimensions and a 42 mm grid for drawer kits.</p>';
    const {qty,done}=keyProgress(dr,platesOf(dr));
    return '<div class="kit-box"><button class="btn primary" data-act="drawer-kit">Drawer kit · R05</button>' +
      (qty?'<div class="lib-row"><span>Keys · '+done+' / '+qty+'</span><button class="btn small" data-act="key-minus"'+(!done?' disabled':'')+'>−1</button><button class="btn small" data-act="key-plus"'+(done>=qty?' disabled':'')+'>+1 printed</button></div>':'')+
      '<small>Connectors are counted separately from the parts above.</small></div>';
  }
  function listPanel() {
    const tb = curTb(), dr = curDr();
    const scope = ui.listScope === 'drawer' && !(ui.view === 'drawer' && dr) ? 'toolbox' : ui.listScope;
    const scopes = [['drawer', 'This drawer'], ['toolbox', 'This toolbox'], ['all', 'Everything']];
    let h = '<div class="seg">' + scopes.map(([k, l]) => '<button class="' + (scope === k ? 'on' : '') + '" data-act="scope" data-s="' + k + '"' + (k === 'drawer' && !(ui.view === 'drawer' && dr) ? ' disabled' : '') + '>' + l + '</button>').join('') + '</div>';
    let drawers = [];
    if (scope === 'drawer' && dr) drawers = [[tb, dr]];
    else if (scope === 'toolbox' && tb) drawers = tb.drawers.map(d2 => [tb, d2]);
    else plan.toolboxes.forEach(t2 => t2.drawers.forEach(d2 => drawers.push([t2, d2])));
    const all = drawers.flatMap(([, d2]) => itemsOf(d2));
    const c = countOf(all);
    const kc = S().grid === 42 ? drawers.filter(([, d2]) => !d2.placeholder).reduce((a, [, d2]) => { const k = keyProgress(d2, platesOf(d2)); return { qty: a.qty + k.qty, done: a.done + k.done }; }, { qty: 0, done: 0 }) : { qty: 0, done: 0 };
    h += '<div class="list-total">' + (c.total ? (c.left ? '<span class="big-num">' + c.left + '</span> left to print <span class="muted">of ' + c.total + '</span>' : '<span class="big-num ok">✓</span> Everything here is printed') : '<span class="muted">Nothing planned here yet.</span>') + '</div>';
    if (c.total) h += progress(c, 'wide');
    if(scope==='drawer' && dr) h += printTools(dr);
    if (kc.qty) {
      const left = kc.qty - kc.done;
      h += '<div class="key-line' + (left ? '' : ' done') + '"><div><b>Connectors · PETG Fit B</b> <span class="badge ok">Tested</span><br><span class="muted small">' + (left ? '<b>' + left + '</b> of ' + kc.qty + ' to print · about ' + window.R05.keyEstimate('PETG', left).grams.toFixed(1) + ' g PETG' : '✓ all ' + kc.qty + ' printed') + '</span></div>' +
        '<button class="btn small" data-act="models" data-page="key">Get…</button></div>';
    }
    // Groups: what to print, summed across scope
    const groups = new Map();
    drawers.forEach(([t2, d2]) => itemsOf(d2).forEach(it => {
      if (!groups.has(it.group)) groups.set(it.group, { name: it.groupName, kind: it.kind, items: [] });
      groups.get(it.group).items.push(Object.assign({ tb: t2, dr: d2 }, it));
    }));
    const arr = Array.from(groups.entries()).sort((a, b) => (a[1].kind === 'plate' ? 0 : 1) - (b[1].kind === 'plate' ? 0 : 1) || a[1].name.localeCompare(b[1].name, undefined, { numeric: true }));
    if (arr.length) {
      h += '<label class="check small-check"><input type="checkbox" data-act="hide-done"' + (ui.hideDone ? ' checked' : '') + '> Hide printed</label><ul class="groups">';
      arr.forEach(([key, gr]) => {
        const gc = countOf(gr.items);
        if (ui.hideDone && !gc.left) return;
        const open = ui.openGroup === key;
        h += '<li class="group' + (gc.left ? '' : ' done') + '"><div class="g-row"><button class="g-name" data-act="open-group" data-g="' + esc(key) + '">' + (open ? '▾ ' : '▸ ') + esc(gr.name) + '</button>' +
          '<span class="g-count">' + (gc.left ? '<b>' + gc.left + '</b> to print' : '✓') + ' <span class="muted">/ ' + gc.total + '</span></span>' +
          (gc.left ? '<button class="btn small" data-act="group-plus" data-g="' + esc(key) + '" title="Mark one more as printed">+1 printed</button>' : '') + '</div>';
        if (open) {
          if (gr.kind==='plate' && S().grid===42) h+='<button class="btn small" data-act="models" data-size="'+esc(key.slice(6))+'">Tile files</button>';
          h += '<ul class="g-items">';
          gr.items.forEach(it => {
            const where = (scope === 'drawer' ? '' : (scope === 'all' ? it.tb.name + ' › ' : '') + it.dr.name);
            h += '<li><label class="check"><input type="checkbox" data-act="item-printed" data-tb="' + it.tb.id + '" data-dr="' + it.dr.id + '" data-kind="' + it.kind + '" data-ref="' + esc(it.kind === 'plate' ? it.key : it.id) + '"' + (it.printed ? ' checked' : '') + '> ' +
              '<span class="it-txt">' + esc(it.label || (it.kind === 'plate' ? '' : 'unlabeled')) + (where ? '<span class="muted small">' + esc(where) + '</span>' : '') + '</span></label></li>';
          });
          h += '</ul>';
        }
        h += '</li>';
      });
      h += '</ul>';
    }
    if (scope !== 'drawer') {
      h += '<h3 class="mt">By drawer</h3><ul class="by-drawer">';
      drawers.forEach(([t2, d2]) => {
        h += '<li><button class="link" data-act="open-dr" data-tb="' + t2.id + '" data-dr="' + d2.id + '">' + (scope === 'all' ? esc(t2.name) + ' › ' : '') + esc(d2.name) + '</button>' + progress(drawerCount(d2), 'mini') + '</li>';
      });
      h += '</ul>';
    }
    return h;
  }

  /* ============================== EDITOR INTERACTION ============================== */
  let drag = null, hoverCell = null, lastClick = null;
  function bindEditor(dr) {
    const svg = $('#esvg');
    if (!svg) return;
    const G = gridOf(dr);
    const ghost = $('#ghost');
    function pt(ev) {
      const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY;
      const m = svg.getScreenCTM(); if (!m) return null;
      const q = p.matrixTransform(m.inverse());
      return { x: (q.x - G.ox) / G.g, y: (q.y - G.oy) / G.g };
    }
    function showGhost(x, y, w, d, ok) {
      ghost.setAttribute('x', G.ox + x * G.g + 2); ghost.setAttribute('y', G.oy + y * G.g + 2);
      ghost.setAttribute('width', Math.max(0, w * G.g - 4)); ghost.setAttribute('height', Math.max(0, d * G.g - 4));
      ghost.setAttribute('class', 'ghost ' + (ok ? 'ok' : 'bad'));
      ghost.setAttribute('visibility', 'visible');
    }
    function hide() { ghost.setAttribute('visibility', 'hidden'); }
    function toolOrigin(p) {
      const [w, d] = toolSize();
      return { x: Math.round(p.x - w / 2), y: Math.round(p.y - d / 2), w, d };
    }
    svg.addEventListener('pointermove', ev => {
      const p = pt(ev); if (!p) return;
      hoverCell = p;
      if (drag) {
        const b = dr.bins.find(x => x.id === drag.id); if (!b) return;
        const [w, d] = fp(b);
        const x = Math.round(p.x - drag.gx), y = Math.round(p.y - drag.gy);
        if (Math.abs(p.x - drag.sx) > 0.2 || Math.abs(p.y - drag.sy) > 0.2) drag.moved = true;
        if (drag.moved) { drag.tx = x; drag.ty = y; showGhost(x, y, w, d, fits(dr, x, y, w, d, b.id)); }
        return;
      }
      if (ui.tool) {
        const o = toolOrigin(p);
        if (p.x < -0.5 || p.y < -0.5 || p.x > G.cols + 0.5 || p.y > G.rows + 0.5) return hide();
        showGhost(o.x, o.y, o.w, o.d, fits(dr, o.x, o.y, o.w, o.d));
      } else hide();
    });
    svg.addEventListener('pointerleave', () => { hoverCell = null; if (!drag) hide(); });
    svg.addEventListener('contextmenu', ev => { if (ui.tool) { ev.preventDefault(); ui.tool = null; render(); } });
    svg.addEventListener('pointerdown', ev => {
      if (ev.button !== 0) return;
      const p = pt(ev); if (!p) return;
      if (ui.tool) {
        const o = toolOrigin(p);
        if (!fits(dr, o.x, o.y, o.w, o.d)) { flash(); return; }
        placeTool(dr, o.x, o.y);
        return;
      }
      const binEl = ev.target.closest('[data-bin]');
      if (binEl) {
        const b = dr.bins.find(x => x.id === binEl.dataset.bin);
        if (!b) return;
        ui.sel = { type: 'bin', id: b.id };
        drag = { id: b.id, gx: p.x - b.x, gy: p.y - b.y, sx: p.x, sy: p.y, moved: false };
        svg.setPointerCapture(ev.pointerId);
        $$('.bin', svg).forEach(el => el.classList.toggle('sel', el.dataset.bin === b.id));
        return;
      }
      const plateEl = ev.target.closest('[data-plate]');
      if (plateEl) { ui.sel = { type: 'plate', key: plateEl.dataset.plate }; render(); return; }
      if (ev.target.closest('[data-spacer]')) { ui.sel = { type: 'spacer' }; render(); return; }
      if (ui.sel) { ui.sel = null; render(); }
    });
    svg.addEventListener('pointerup', () => {
      if (!drag) return;
      const dd = drag; drag = null;
      const b = dr.bins.find(x => x.id === dd.id);
      if (b && dd.moved && dd.tx != null) {
        const [w, d] = fp(b);
        if (fits(dr, dd.tx, dd.ty, w, d, b.id) && (dd.tx !== b.x || dd.ty !== b.y)) change(() => { b.x = dd.tx; b.y = dd.ty; });
        else { if (!fits(dr, dd.tx, dd.ty, w, d, b.id)) flash(); render(); }
      } else {
        // a second quick click on the same bin = "rename": jump to its label
        const now = Date.now();
        const dbl = lastClick && lastClick.id === dd.id && now - lastClick.t < 450;
        lastClick = dbl ? null : { id: dd.id, t: now };
        render();
        if (dbl) { const i = $('[data-fk="label"]'); if (i) { i.focus(); i.select(); } }
      }
    });
  }
  function flash() { const e = $('#editor'); if (!e) return; e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); }

  function placeTool(dr, x, y) {
    const t = ui.tool;
    const b = { id: uid(), x, y, label: '', printed: false };
    if (t.type === 'part') { const p = partById(t.partId); if (!p) return; b.partId = p.id; b.rot = !!t.rot; b.hu = p.hu; }
    else { b.w = t.w; b.d = t.d; b.rot = !!t.rot; b.hu = t.hu; }
    change(() => dr.bins.push(b));
  }

  function fillGaps(dr) {
    if (!ui.tool) return toast('Pick a bin size first, then Fill gaps');
    const G = gridOf(dr);
    const [w, d] = toolSize();
    let n = 0;
    change(() => {
      for (let y = 0; y + d <= G.rows; y++) for (let x = 0; x + w <= G.cols; x++) {
        if (fits(dr, x, y, w, d)) {
          const t = ui.tool;
          const b = { id: uid(), x, y, label: '', printed: false, rot: !!t.rot };
          if (t.type === 'part') { b.partId = t.partId; b.hu = partById(t.partId).hu; } else { b.w = t.w; b.d = t.d; b.hu = t.hu; }
          dr.bins.push(b); n++;
        }
      }
    });
    toast(n ? 'Added ' + n + ' × ' + toolName() : 'No room left for ' + w + '×' + d);
  }

  /* ============================== DIALOGS ============================== */
  let closeCurrent = null;
  function modal(title, body, buttons, onOpen) {
    if (closeCurrent) closeCurrent();
    const root = $('#modal-root');
    root.innerHTML = '<div class="scrim"><div class="dialog" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="d-head"><h2>' + esc(title) + '</h2><button class="icon" data-close title="Close">✕</button></div>' +
      '<div class="d-body">' + body + '</div><div class="d-foot">' + buttons.map((b, i) => '<button class="btn ' + (b.cls || '') + '" data-bi="' + i + '">' + esc(b.label) + '</button>').join('') + '</div></div></div>';
    const dlg = $('.dialog', root);
    const close = () => { root.innerHTML = ''; document.removeEventListener('keydown', onKey, true); if (closeCurrent === close) closeCurrent = null; };
    closeCurrent = close;
    const onKey = ev => {
      if (ev.key === 'Escape') { ev.stopPropagation(); close(); }
      if (ev.key === 'Enter' && ev.target.tagName === 'INPUT' && ev.target.type !== 'file') { const prim = buttons.findIndex(b => b.primary); if (prim >= 0) { ev.preventDefault(); ev.stopPropagation(); run(prim); } }
    };
    function run(i) { const r = buttons[i].onClick ? buttons[i].onClick(dlg) : undefined; if (r !== false) close(); }
    document.addEventListener('keydown', onKey, true);
    root.querySelector('[data-close]').onclick = close;
    $('.scrim', root).addEventListener('mousedown', ev => { if (ev.target.classList.contains('scrim')) close(); });
    $$('[data-bi]', root).forEach(btn => btn.onclick = () => run(+btn.dataset.bi));
    if (onOpen) onOpen(dlg);
    const first = $('input,select,textarea', dlg); if (first) { first.focus(); if (first.select) first.select(); }
    return { close, dlg };
  }

  function parseLen(str, unit) {
    str = String(str).trim().replace(',', '.');
    if (!str) return NaN;
    let u = unit;
    if (/(in|"|inch|inches)$/i.test(str)) { u = 'in'; str = str.replace(/(in|"|inch|inches)$/i, '').trim(); }
    else if (/mm$/i.test(str)) { u = 'mm'; str = str.replace(/mm$/i, '').trim(); }
    else if (/cm$/i.test(str)) { u = 'cm'; str = str.replace(/cm$/i, '').trim(); }
    let v;
    const m = /^(\d+(?:\.\d+)?)?\s*(?:(\d+)\s*\/\s*(\d+))?$/.exec(str); // "17 1/2", "3/4", "17.5"
    if (m && (m[1] || m[2])) v = (m[1] ? +m[1] : 0) + (m[2] ? +m[2] / +m[3] : 0);
    else v = parseFloat(str);
    if (!isFinite(v)) return NaN;
    return u === 'in' ? v * 25.4 : u === 'cm' ? v * 10 : v;
  }

  function drawerDialog(tb, dr) {
    const isNew = !dr;
    const d0 = dr || { name: 'Drawer ' + (tb.drawers.length + 1), w: '', d: '', h: '', align: 'center', plateMax: null, placeholder: false };
    const unit = ui.lenUnit || 'mm';
    const show = v => v === '' ? '' : (unit === 'in' ? r1(v / 25.4 * 100) / 100 + '' : fmtMm(v));
    const bm = bedMax();
    const body = '<label class="field">Name<input id="f-name" value="' + esc(d0.name) + '"></label>' +
      '<div class="seg small-seg" id="f-unit"><button data-u="mm" class="' + (unit === 'mm' ? 'on' : '') + '">mm</button><button data-u="in" class="' + (unit === 'in' ? 'on' : '') + '">inches</button></div>' +
      '<p class="muted small">Measure the <b>inside</b> of the drawer. You can type fractions like <code>17 1/2</code> or add a unit: <code>445mm</code>, <code>17.5in</code>.</p>' +
      '<div class="grid3"><label class="field">Width (left–right)<input id="f-w" inputmode="decimal" value="' + show(d0.w) + '"></label>' +
      '<label class="field">Depth (front–back)<input id="f-d" inputmode="decimal" value="' + show(d0.d) + '"></label>' +
      '<label class="field">Height (usable)<input id="f-h" inputmode="decimal" value="' + show(d0.h) + '"></label></div>' +
      '<div class="preview-line" id="f-prev"></div>' +
      ((isNew ? tb.drawers.length : tb.drawers.indexOf(dr)) > 0 ? '<label class="check"><input type="checkbox" id="f-row"' + (d0.sameRow ? ' checked' : '') + '> Sits next to the drawer above (same row)</label>' : '') +
      '<details><summary>Grid options</summary><div class="grid2"><label class="field">Grid position<select id="f-align"><option value="center"' + (d0.align !== 'corner' ? ' selected' : '') + '>Centered (spacers all around)</option><option value="corner"' + (d0.align === 'corner' ? ' selected' : '') + '>Back-left corner (spacers on 2 sides)</option></select></label>' +
      '<label class="field">Max baseplate size<select id="f-pm"><option value="">Auto (' + Math.min(bm.x, bm.y) + '×' + Math.min(bm.x, bm.y) + ', fits bed)</option>' +
      [2, 3, 4, 5, 6].filter(n => n <= Math.min(bm.x, bm.y)).map(n => '<option value="' + n + '"' + (d0.plateMax === n ? ' selected' : '') + '>' + n + '×' + n + ' max</option>').join('') + '</select></label></div></details>';
    let curUnit = unit;
    const read = dlg => ({ w: parseLen($('#f-w', dlg).value, curUnit), d: parseLen($('#f-d', dlg).value, curUnit), h: parseLen($('#f-h', dlg).value, curUnit) });
    const btns = [];
    if (!isNew) btns.push({ label: 'Delete drawer', cls: 'danger left', onClick: () => { confirmDialog('Delete "' + dr.name + '"?', 'Its ' + dr.bins.length + ' placed bins go with it. You can undo this.', 'Delete', () => change(() => { tb.drawers = tb.drawers.filter(x => x.id !== dr.id); ui.view = 'toolbox'; ui.sel = null; })); } });
    if (!isNew) btns.push({ label: 'Duplicate', onClick: () => { change(() => { const c = JSON.parse(JSON.stringify(dr)); c.id = uid(); c.name = dr.name + ' (copy)'; c.bins.forEach(b => b.id = uid()); tb.drawers.splice(tb.drawers.indexOf(dr) + 1, 0, c); ui.drId = c.id; ui.view = 'drawer'; }); } });
    btns.push({ label: 'Cancel' });
    btns.push({
      label: isNew ? 'Add drawer' : 'Save', cls: 'primary', primary: true, onClick: dlg => {
        const v = read(dlg);
        if (!(v.w > 0 && v.d > 0 && v.h > 0)) { $('#f-prev', dlg).innerHTML = '<span class="bad-text">Enter width, depth and height.</span>'; return false; }
        const name = $('#f-name', dlg).value.trim() || 'Drawer';
        const sameRow = !!($('#f-row', dlg) && $('#f-row', dlg).checked);
        const align = $('#f-align', dlg).value, pm = $('#f-pm', dlg).value ? +$('#f-pm', dlg).value : null;
        ui.lenUnit = curUnit;
        change(() => {
          const target = dr || newDrawer(name, v.w, v.d, v.h, false);
          Object.assign(target, { name, w: r1(v.w), d: r1(v.d), h: r1(v.h), align, plateMax: pm, placeholder: false, sameRow, fromSpec: false });
          if (isNew) tb.drawers.push(target);
          // drop bins that no longer fit the grid
          const G = gridOf(target);
          const before = target.bins.length;
          target.bins = target.bins.filter(b => { const [w, d] = fp(b); return b.x + w <= G.cols && b.y + d <= G.rows; });
          if (before !== target.bins.length) setTimeout(() => toast((before - target.bins.length) + ' bin(s) no longer fit and were removed — Undo brings them back'), 50);
          ui.tbId = tb.id; ui.drId = target.id; ui.view = 'drawer';
        });
      }
    });
    modal(isNew ? 'Add a drawer to ' + tb.name : 'Drawer size', body, btns, dlg => {
      const upd = () => {
        const v = read(dlg);
        if (v.w > 0 && v.d > 0) {
          const g = S().grid, c = Math.floor(v.w / g), r = Math.floor(v.d / g);
          const fake = { w: v.w, d: v.d, h: v.h || 0, plateMax: $('#f-pm', dlg).value ? +$('#f-pm', dlg).value : null, align: 'center', platePrinted: {}, bins: [] };
          const pl = platesOf(fake);
          $('#f-prev', dlg).innerHTML = '= ' + fmtMm(v.w) + ' × ' + fmtMm(v.d) + (v.h > 0 ? ' × ' + fmtMm(v.h) : '') + ' mm → <b>' + c + ' × ' + r + '</b> grid, ' + pl.length + ' baseplate' + (pl.length === 1 ? '' : 's') +
            (v.h > 0 ? ', bins up to <b>' + maxHu(fake) + 'u</b>' : '') + ' · spare ' + fmtMm(v.w - c * g) + ' × ' + fmtMm(v.d - r * g) + ' mm';
        } else $('#f-prev', dlg).textContent = '';
      };
      $$('#f-w,#f-d,#f-h,#f-pm', dlg).forEach(i => i.addEventListener('input', upd));
      $$('#f-unit button', dlg).forEach(b => b.onclick = () => {
        const v = read(dlg);
        curUnit = b.dataset.u;
        $$('#f-unit button', dlg).forEach(x => x.classList.toggle('on', x === b));
        ['w', 'd', 'h'].forEach(k => { if (v[k] > 0) $('#f-' + k, dlg).value = curUnit === 'in' ? String(Math.round(v[k] / 25.4 * 100) / 100) : fmtMm(v[k]); });
        upd();
      });
      upd();
    });
  }

  function confirmDialog(title, text, okLabel, onOk) {
    setTimeout(() => modal(title, '<p>' + esc(text) + '</p>', [{ label: 'Cancel' }, { label: okLabel, cls: 'danger', primary: true, onClick: onOk }]), 0);
  }
  function promptDialog(title, label, value, onOk) {
    modal(title, '<label class="field">' + esc(label) + '<input id="p-val" value="' + esc(value) + '"></label>', [{ label: 'Cancel' }, {
      label: 'OK', cls: 'primary', primary: true, onClick: dlg => { const v = $('#p-val', dlg).value.trim(); if (!v) return false; onOk(v); }
    }]);
  }

  function partDialog(part, candidates) {
    // candidates: [{name,size,file}] when importing; or edit an existing part
    const list = part ? [{ name: part.name, size: part.mm ? [part.mm.x, part.mm.y, part.mm.z] : null, file: part.file, w: part.w, d: part.d, hu: part.hu, color: part.color }] : candidates;
    const g = S().grid, uh = S().unitH;
    list.forEach((c, i) => {
      if (c.w == null) {
        const [x, y, z] = c.size;
        c.w = Math.max(1, Math.ceil((x - 1) / g)); c.d = Math.max(1, Math.ceil((y - 1) / g));
        c.hu = Math.max(1, Math.round((z - 2.2) / uh));
        c.color = COLORS[(plan.parts.length + i + 1) % COLORS.length];
      }
    });
    let body = '';
    if (!part) body += '<p class="muted small">Footprint is read from each model\'s bounding box (42 mm grid, 7 mm height units). Tweak it if the model is lying on its side.</p>';
    body += '<div class="imp-list">';
    list.forEach((c, i) => {
      const sizeTxt = c.size ? r1(c.size[0]) + ' × ' + r1(c.size[1]) + ' × ' + r1(c.size[2]) + ' mm' : 'no model file';
      const warn = c.size && (c.size[0] / g > 12 || c.size[1] / g > 12) ? ' <span class="badge bad">huge — wrong units?</span>' : '';
      body += '<div class="imp" data-i="' + i + '">' + (list.length > 1 ? '<label class="check"><input type="checkbox" class="imp-on" checked></label>' : '') +
        '<div class="imp-main"><label class="field">Name<input class="imp-name" value="' + esc(c.name) + '"></label>' +
        '<div class="muted small">' + (c.file ? esc(c.file) + ' · ' : '') + sizeTxt + warn + '</div>' +
        '<div class="imp-nums"><label class="field">Width<input type="number" class="imp-w" min="1" max="20" value="' + c.w + '"></label><span>×</span>' +
        '<label class="field">Depth<input type="number" class="imp-d" min="1" max="20" value="' + c.d + '"></label>' +
        '<label class="field">Height (u)<input type="number" class="imp-hu" min="1" max="30" value="' + c.hu + '"></label></div>' +
        '<div class="swatches">' + COLORS.map(col => '<button type="button" class="swatch' + (c.color === col ? ' on' : '') + '" data-c="' + col + '" style="background:' + col + '"></button>').join('') + '</div></div></div>';
    });
    body += '</div>';
    const btns = [];
    if (part) btns.push({
      label: 'Delete part', cls: 'danger left', onClick: () => {
        const used = plan.toolboxes.reduce((n, tb) => n + tb.drawers.reduce((m, d2) => m + d2.bins.filter(b => b.partId === part.id).length, 0), 0);
        confirmDialog('Delete "' + part.name + '"?', used ? 'It is placed ' + used + ' time(s); those bins will be removed too. You can undo this.' : 'You can undo this.', 'Delete', () => change(() => {
          plan.parts = plan.parts.filter(p => p.id !== part.id);
          if (window.GFViews) window.GFViews.del(part.id);
          plan.toolboxes.forEach(tb => tb.drawers.forEach(d2 => { d2.bins = d2.bins.filter(b => b.partId !== part.id); }));
          if (ui.tool && ui.tool.partId === part.id) ui.tool = null;
        }));
      }
    });
    if (part) btns.push({ label: part.hasModel ? 'Replace model file…' : 'Add model file…', onClick: () => { replaceModelFor = part.id; $('#file-model').value = ''; $('#file-model').click(); } });
    btns.push({ label: 'Cancel' });
    btns.push({
      label: part ? 'Save' : (list.length > 1 ? 'Add parts' : 'Add part'), cls: 'primary', primary: true, onClick: dlg => {
        const rows = $$('.imp', dlg).filter(r => { const c = $('.imp-on', r); return !c || c.checked; });
        const out = rows.map(r => {
          const c = list[+r.dataset.i];
          return {
            name: $('.imp-name', r).value.trim() || c.name, w: clamp(+$('.imp-w', r).value | 0, 1, 20), d: clamp(+$('.imp-d', r).value | 0, 1, 20),
            hu: clamp(+$('.imp-hu', r).value | 0, 1, 30), color: ($('.swatch.on', r) || {}).dataset ? $('.swatch.on', r).dataset.c : c.color, c
          };
        });
        if (!out.length) return;
        change(() => {
          if (part) {
            Object.assign(part, { name: out[0].name, w: out[0].w, d: out[0].d, hu: out[0].hu, color: out[0].color });
            plan.toolboxes.forEach(tb => tb.drawers.forEach(d2 => d2.bins.forEach(b => { if (b.partId === part.id) b.hu = part.hu; })));
            // drop placements that now collide or overflow
            plan.toolboxes.forEach(tb => tb.drawers.forEach(d2 => {
              const keep = [];
              d2.bins.forEach(b => { const save = d2.bins; d2.bins = keep; const [w, d] = fp(b); if (fits(d2, b.x, b.y, w, d)) keep.push(b); d2.bins = save; });
              if (keep.length !== d2.bins.length) { setTimeout(() => toast((d2.bins.length - keep.length) + ' placed copy(ies) no longer fit and were removed'), 50); d2.bins = keep; }
            }));
          } else {
            out.forEach(o => {
              const p = { id: uid(), name: o.name, w: o.w, d: o.d, hu: o.hu, color: o.color, file: o.c.file || null, mm: o.c.size ? { x: r1(o.c.size[0]), y: r1(o.c.size[1]), z: r1(o.c.size[2]) } : null };
              if (o.c.tris) { p.hasModel = true; pendingRenders.push([p.id, o.c.tris]); }
              plan.parts.push(p);
            });
            const last = plan.parts[plan.parts.length - out.length];
            ui.tool = { type: 'part', partId: last.id, rot: false }; ui.sel = null;
            ui.rightTab = 'parts';
          }
        });
        if (!part) { toast('Added — click in a drawer to place it'); renderPending(); }
      }
    });
    modal(part ? 'Edit part' : 'Import parts', body, btns, dlg => {
      $$('.imp', dlg).forEach(r => $$('.swatch', r).forEach(s => s.onclick = () => { $$('.swatch', r).forEach(x => x.classList.toggle('on', x === s)); }));
    });
  }

  let pendingRenders = [], replaceModelFor = null;
  function renderPending() {
    if (!pendingRenders.length || !window.GFViews) return;
    const jobs = pendingRenders; pendingRenders = [];
    toast('Drawing your model' + (jobs.length > 1 ? 's' : '') + '…', 8000);
    setTimeout(async () => {
      for (const [id, tris] of jobs) {
        try { await window.GFViews.put(id, window.GFViews.render(tris)); }
        catch (e) { console.warn(e); toast('Could not draw one of the models: ' + e.message, 5000); }
      }
      render(); toast('Model pictures ready');
    }, 30);
  }
  async function replaceModel(partId, file) {
    const part = partById(partId);
    if (!part) return;
    try {
      const list = await window.GFImport.measureFile(file);
      const m = list[0];
      change(() => { part.file = file.name; part.mm = { x: r1(m.size[0]), y: r1(m.size[1]), z: r1(m.size[2]) }; part.hasModel = true; });
      pendingRenders.push([part.id, m.tris]);
      renderPending();
      const g = S().grid, fw = Math.max(1, Math.ceil((m.size[0] - 1) / g)), fd = Math.max(1, Math.ceil((m.size[1] - 1) / g));
      if (fw !== part.w || fd !== part.d) setTimeout(() => toast('Heads up: this model measures ' + fw + '×' + fd + ' but the part is set to ' + part.w + '×' + part.d + ' — edit the part if that is wrong', 7000), 2600);
    } catch (e) { toast(file.name + ': ' + e.message, 5000); }
  }
  async function importModels(files) {
    files = Array.from(files).filter(f => /\.(stl|3mf)$/i.test(f.name));
    if (!files.length) return toast('Drop .stl or .3mf files');
    if (replaceModelFor) { const id = replaceModelFor; replaceModelFor = null; return replaceModel(id, files[0]); }
    const cands = [], errs = [];
    toast('Reading ' + files.length + ' file' + (files.length > 1 ? 's' : '') + '…');
    for (const f of files) {
      try { (await window.GFImport.measureFile(f)).forEach(r => cands.push({ name: r.name, size: r.size, file: f.name, tris: r.tris })); }
      catch (e) { errs.push(f.name + ': ' + e.message); }
    }
    if (errs.length) toast(errs.join(' · '), 6000);
    if (cands.length) partDialog(null, cands);
  }

  /* --- share / export / import --- */
  function downloadJson() {
    const models = window.GFViews ? window.GFViews.exportAll(plan.parts.filter(p => p.hasModel).map(p => p.id)) : {};
    const blob = new Blob([JSON.stringify(Object.assign({}, plan, { models }), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'gridfinity-plan-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Plan exported');
  }
  function loadPlanObject(obj, how) {
    let p;
    const models = obj && obj.models; if (obj) delete obj.models;
    try { p = normalizePlan(obj); } catch (e) { return toast(e.message, 5000); }
    if (models && window.GFViews) Promise.all(Object.keys(models).map(id => window.GFViews.put(id, models[id]))).then(() => render());
    try { localStorage.setItem(BACKUP, snapshot()); } catch (e) { /* ignore */ }
    change(() => { plan = p; ui.tbId = null; ui.drId = null; ui.sel = null; ui.tool = null; ui.view = 'toolbox'; ui.open = []; });
    toast(how + ' — your previous plan is backed up (Settings › Restore backup)', 5000);
  }
  function importJsonFile(f) {
    const r = new FileReader();
    r.onload = () => { try { const obj = JSON.parse(r.result); confirmDialog('Replace your plan with "' + f.name + '"?', 'Your current plan is backed up first, and you can undo.', 'Replace', () => loadPlanObject(obj, 'Plan imported')); } catch (e) { toast('That file is not valid JSON', 4000); } };
    r.readAsText(f);
  }
  async function encodePlan() {
    const bytes = new TextEncoder().encode(JSON.stringify(plan));
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
    const buf = new Uint8Array(await new Response(stream).arrayBuffer());
    let s = ''; for (let i = 0; i < buf.length; i++) s += String.fromCharCode(buf[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  async function decodePlan(str) {
    const b = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) bytes[i] = b.charCodeAt(i);
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return JSON.parse(await new Response(stream).text());
  }
  async function shareDialog() {
    let link = '';
    try { link = location.href.split('#')[0] + '#plan=' + await encodePlan(); } catch (e) { link = ''; }
    const local = location.protocol === 'file:' || /^(localhost|127\.)/.test(location.hostname);
    modal('Share this plan', '<p>Two ways to hand this plan to someone else:</p>' +
      '<ol class="share-steps"><li><b>Send the file</b> — Export saves a small <code>.json</code>; they open the planner and hit <b>Import</b>.</li>' +
      '<li><b>Send a link</b> — the whole plan is packed into the link itself (nothing is uploaded anywhere).' +
      (local ? ' <span class="badge warn">Only works once the planner is hosted somewhere they can open</span>' : '') + '</li></ol>' +
      (link ? '<label class="field">Link (' + Math.round(link.length / 1024 * 10) / 10 + ' KB)<textarea id="s-link" rows="3" readonly>' + esc(link) + '</textarea></label>' : '') +
      '<p class="muted small">Imported STL/3MF files are not included — just their names and footprints.</p>',
      [{ label: 'Close' }, { label: 'Download .json', onClick: () => { downloadJson(); return false; } }].concat(link ? [{
        label: 'Copy link', cls: 'primary', onClick: () => { navigator.clipboard.writeText(link).then(() => toast('Link copied'), () => { $('#s-link').select(); toast('Press Ctrl+C to copy'); }); return false; }
      }] : []));
  }
  async function checkHashPlan() {
    const m = /#plan=([A-Za-z0-9_-]+)/.exec(location.hash);
    if (!m) return;
    let obj;
    try { obj = await decodePlan(m[1]); } catch (e) { toast('That share link is damaged', 5000); return; }
    history.replaceState(null, '', location.pathname + location.search);
    const n = (obj.toolboxes || []).reduce((a, tb) => a + (tb.drawers || []).reduce((b, d) => b + (d.bins || []).length, 0), 0);
    modal('Open shared plan?', '<p>Someone shared a plan with <b>' + (obj.toolboxes || []).length + ' toolbox(es)</b> and <b>' + n + ' bins</b>.</p><p class="muted small">Opening it replaces what is in this browser. Your current plan is backed up first and you can undo.</p>',
      [{ label: 'Keep mine' }, { label: 'Open shared plan', cls: 'primary', primary: true, onClick: () => loadPlanObject(obj, 'Shared plan opened') }]);
  }

  function settingsDialog() {
    const s = S();
    const hasBackup = !!localStorage.getItem(BACKUP);
    const body = '<label class="field">Plan name<input id="s-name" value="' + esc(plan.name || '') + '"></label>' +
      '<h3>Printer bed</h3><div class="grid3"><label class="field">Bed X (mm)<input id="s-bx" type="number" value="' + s.bedX + '"></label><label class="field">Bed Y (mm)<input id="s-by" type="number" value="' + s.bedY + '"></label><label class="field">Edge clearance (mm)<input id="s-bc" type="number" step="0.5" value="' + s.bedClear + '"></label></div>' +
      '<p class="muted small">Default is the Bambu Lab X2D (256 × 256). Baseplates are split so every piece fits — currently up to <b>' + bedMax().x + '×' + bedMax().y + '</b> cells.</p>' +
      '<h3>Gridfinity</h3><div class="grid3"><label class="field">Grid (mm)<input id="s-g" type="number" step="0.5" value="' + s.grid + '"></label><label class="field">Height unit (mm)<input id="s-u" type="number" step="0.5" value="' + s.unitH + '"></label><label class="field">Baseplate thickness (mm)<input id="s-pt" type="number" step="0.1" value="' + s.plateThk + '"></label></div>' +
      '<div class="grid3"><label class="field">Stacking lip (mm)<input id="s-lip" type="number" step="0.1" value="' + s.lip + '"></label></div>' +
      '<p class="muted small">Max bin height per drawer = (drawer height − baseplate − lip) ÷ height unit.</p>' +
      '<h3>Start over</h3><div class="row btns"><button class="btn danger" id="s-reset">New empty plan…</button>' + (hasBackup ? '<button class="btn" id="s-restore">Restore backup</button>' : '') + '</div>';
    modal('Settings', body, [{ label: 'Cancel' }, {
      label: 'Save', cls: 'primary', primary: true, onClick: dlg => {
        const num = (id, min, max, def) => { const v = parseFloat($(id, dlg).value); return isFinite(v) ? clamp(v, min, max) : def; };
        change(() => {
          plan.name = $('#s-name', dlg).value.trim() || plan.name;
          Object.assign(plan.settings, { bedX: num('#s-bx', 50, 1000, 256), bedY: num('#s-by', 50, 1000, 256), bedClear: num('#s-bc', 0, 40, 2), grid: num('#s-g', 10, 100, 42), unitH: num('#s-u', 1, 50, 7), plateThk: num('#s-pt', 0, 30, 5), lip: num('#s-lip', 0, 20, 4.4) });
        });
      }
    }], dlg => {
      $('#s-reset', dlg).onclick = () => confirmDialog('Start a new plan?', 'Your current plan is backed up first and you can undo.', 'Start over', () => loadPlanObject(defaultPlan(), 'New plan'));
      const rb = $('#s-restore', dlg);
      if (rb) rb.onclick = () => { try { const obj = JSON.parse(localStorage.getItem(BACKUP)); confirmDialog('Restore the backup?', 'It replaces the current plan (which becomes the new backup).', 'Restore', () => loadPlanObject(obj, 'Backup restored')); } catch (e) { toast('Backup unreadable'); } };
    });
  }

  /* --- feedback: opens a pre-filled GitHub issue on the repo this page is served from --- */
  // Set this if the site is hosted somewhere other than <user>.github.io/<repo>, e.g. 'someone/gridfinity-planner'.
  const FEEDBACK_REPO = '';
  const FB_DRAFT = 'gfp.feedback.v1';
  function feedbackRepo() {
    if (FEEDBACK_REPO) return FEEDBACK_REPO;
    const m = /^([a-z0-9-]+)\.github\.io$/i.exec(location.hostname);
    if (!m) return null;
    const first = location.pathname.split('/').filter(Boolean)[0];
    return m[1] + '/' + (first && !/\.html?$/i.test(first) ? first : m[1] + '.github.io');
  }
  function feedbackDialog() {
    const repo = feedbackRepo();
    const kinds = [['idea', 'Idea'], ['bug', 'Something\'s broken'], ['question', 'Question']];
    const draft = (() => { try { return JSON.parse(localStorage.getItem(FB_DRAFT)) || {}; } catch (e) { return {}; } })();
    modal('Feedback',
      '<p class="muted small">Ideas, bugs, "this is confusing" — all welcome. ' + (repo ? 'Send opens GitHub with your note filled in; just hit <b>Create</b> there (needs a free GitHub account).' :
        'This copy isn\'t running from GitHub, so Send copies your note to the clipboard — paste it to whoever runs the planner.') + '</p>' +
      '<div class="fb-kind">' + kinds.map(([k, l]) => '<button type="button" class="btn small' + ((draft.kind || 'idea') === k ? ' primary' : '') + '" data-k="' + k + '">' + l + '</button>').join('') + '</div>' +
      '<label class="field">Short title<input id="fb-title" maxlength="120" placeholder="e.g. Let me name baseplates" value="' + esc(draft.title || '') + '"></label>' +
      '<label class="field">Details<textarea id="fb-body" rows="7" placeholder="What did you try, what happened, what would be better?">' + esc(draft.body || '') + '</textarea></label>' +
      '<label class="check"><input type="checkbox" id="fb-ctx" checked> Add what I was looking at (view, drawer size, browser)</label>',
      [{ label: 'Cancel' }, {
        label: repo ? 'Send on GitHub ↗' : 'Copy feedback', cls: 'primary', primary: true, onClick: dlg => {
          const on = $('.fb-kind .primary', dlg);
          const kind = on ? on.dataset.k : 'idea';
          const title = $('#fb-title', dlg).value.trim(), text = $('#fb-body', dlg).value.trim();
          if (!title && !text) { toast('Type something first'); return false; }
          let body = text || '(no details)';
          if ($('#fb-ctx', dlg).checked) {
            const tb = ui.tbId ? tbById(ui.tbId) : null, dr = tb && ui.drId ? tb.drawers.find(x => x.id === ui.drId) : null;
            body += '\n\n---\n<sub>View: ' + ui.view + (tb ? ' · ' + tb.name : '') + (dr && ui.view === 'drawer' ? ' · drawer "' + dr.name + '" ' + Math.round(dr.w) + '×' + Math.round(dr.d) + '×' + Math.round(dr.h) + ' mm' : '') +
              ' · ' + plan.parts.length + ' imported parts · ' + navigator.userAgent.replace(/^Mozilla\/5\.0 /, '') + '</sub>';
          }
          const fullTitle = '[' + kind[0].toUpperCase() + kind.slice(1) + '] ' + (title || text.slice(0, 60));
          try { localStorage.setItem(FB_DRAFT, '{}'); } catch (e) { /* ignore */ }
          if (repo) {
            const url = 'https://github.com/' + repo + '/issues/new?title=' + encodeURIComponent(fullTitle) + '&body=' + encodeURIComponent(body.slice(0, 6000));
            window.open(url, '_blank', 'noopener');
            toast('Opened GitHub — hit "Create" there to send it', 5000);
          } else {
            navigator.clipboard.writeText(fullTitle + '\n\n' + body).then(() => toast('Copied — paste it in a text to send it'), () => toast('Could not copy — select the text and copy it yourself', 5000));
          }
        }
      }],
      dlg => {
        const save = () => { try { const on = $('.fb-kind .primary', dlg); localStorage.setItem(FB_DRAFT, JSON.stringify({ kind: on ? on.dataset.k : 'idea', title: $('#fb-title', dlg).value, body: $('#fb-body', dlg).value })); } catch (e) { /* ignore */ } };
        $$('.fb-kind button', dlg).forEach(b => b.onclick = () => { $$('.fb-kind button', dlg).forEach(x => x.classList.toggle('primary', x === b)); save(); });
        dlg.addEventListener('input', save);
        setTimeout(() => $('#fb-title', dlg).focus(), 30);
      });
  }
  function helpDialog() {
    modal('How it works', '<ol class="help">' +
      '<li><b>Your toolbox in 3D.</b> Click the face of a drawer to slide it open or shut — open as many as you like and look around. Drag to turn, right-drag (or Shift+drag) to pan, scroll to zoom toward the mouse. <b>Click inside</b> an open drawer (or click its card below) to fly down into it and edit the layout. <b>Toolbox size &amp; colour</b> sets the outside size (or leave it on auto).</li>' +
      '<li><b>Drawers.</b> Or pick a drawer on the left. Blue <b>spec</b> badge = size from the product listing, orange <b>size?</b> = estimate. Measure the inside, hit <b>Enter measurements</b> (mm or inches) and the badge goes away.</li>' +
      '<li><b>Grid + baseplates.</b> The drawer fills with 42 mm cells. Baseplates are split automatically so each piece fits your printer bed (dashed outlines, P1, P2…). Leftover space is hatched — that is where spacers go. The <b>Spacers</b> row makes strips to fill it: <b>All around</b> centers the tiles, <b>2 sides</b> pushes them into the back-left corner.</li>' +
      '<li><b>Place bins.</b> On the right, pick a size (and height) or one of your own parts, then click in the grid. Keep clicking to place more. <b>R</b> rotates, <b>Esc</b> stops. <b>Fill gaps</b> fills every empty spot with the selected size.</li>' +
      '<li><b>Your own designs.</b> <b>Import STL / 3MF</b> (or drop files on the window). The footprint is read from the model; check it and click to place. The tool draws your model&#39;s real shape — from above in the grid, and on all sides in 3D. Pictures stay in this browser and go along in <b>Export</b> files (not in share links).</li>' +
      '<li><b>Labels.</b> Click a bin to select it, type a label. Double-click a bin to jump straight to its label. Drag to move.</li>' +
      '<li><b>Printing baseplates.</b> Above each drawer, <b>Baseplates to print</b> lists every tile size with how many are done. Hit <b>Print…</b> (or click any P tile in the grid), pick how many tiles go in one print — 1 flat, or a stack that peels apart — and download the X2D file. When the print is done, hit <b>mark done</b> or <b>+1 done</b>. <b>Whole drawer kit</b> grabs everything at once, connectors and spacers included. Use <b>PETG Fit B</b> connectors with the tested 0.05 mm clearance per side.</li>' +
      '<li><b>Printing bins.</b> Striped = not printed yet, solid = printed. Tick bins off in the panel, press <b>P</b>, or use the <b>Print list</b> tab to see what is left per drawer, toolbox, or everything.</li>' +
      '<li><b>Saving.</b> Everything saves in this browser automatically. <b>Export</b> makes a backup file; <b>Share</b> gives a file or link for someone else.</li></ol>',
      [{ label: 'Got it', cls: 'primary', primary: true }]);
  }

  /* --- toast --- */
  let toastTimer;
  function toast(msg, ms = 2600) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms);
  }

  /* ============================== EVENTS ============================== */
  function findBin(id) {
    for (const tb of plan.toolboxes) for (const dr of tb.drawers) { const b = dr.bins.find(x => x.id === id); if (b) return { tb, dr, b }; }
    return null;
  }
  function selBin() { const dr = curDr(); return dr && ui.sel && ui.sel.type === 'bin' ? dr.bins.find(b => b.id === ui.sel.id) : null; }
  function rotate() {
    if (ui.tool) { ui.tool.rot = !ui.tool.rot; render(); return; }
    const dr = curDr(), b = selBin();
    if (!b) return;
    const [w, d] = fp(b);
    if (fits(dr, b.x, b.y, d, w, b.id)) change(() => { b.rot = !b.rot; });
    else { flash(); toast('No room to rotate here'); }
  }

  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-act]');
    if (!el || el.tagName === 'INPUT' || el.tagName === 'SELECT') return;
    const act = el.dataset.act;
    const tb = el.dataset.tb ? tbById(el.dataset.tb) : curTb();
    const dr = curDr();
    switch (act) {
      case 'undo': return undo();
      case 'redo': return redo();
      case 'models': case 'drawer-kit': {
        const active = ui.view==='drawer' ? dr : null;
        const plates=active ? platesOf(active) : [];
        const [w,d]=(el.dataset.size||'').split('x').map(Number);
        const selected=w&&d ? {w,d} : plates.find(p=>ui.sel?.type==='plate' && p.key===ui.sel.key);
        const measured=S().grid===42?plan.toolboxes.flatMap(box=>box.drawers.filter(d=>!d.placeholder&&!d.fromSpec).map(d=>{
          const list=platesOf(d);
          return {name:box.name+' / '+d.name,layout:R05.layout(list),done:keyProgress(d,list).done,spacers:spacerKitRow(d,box)};
        })).filter(row=>row.layout.groups.length):[];
        return modelLibrary({modal,esc,measured,dr:active,settings:S(),plates,selected,
          track:active?keyProgress(active,plates):null,drawerMode:act==='drawer-kit',startPage:el.dataset.page,
          spacers:active?spacerKitRow(active):null,bedDepth:bedDepth()});
      }
      case 'key-plus': case 'key-minus': {
        if(!dr)return;
        const {id,qty,done}=keyProgress(dr,platesOf(dr));
        return change(()=>{dr.keyCounts={...dr.keyCounts,[id]:clamp(done+(act==='key-plus'?1:-1),0,qty)};});
      }
      case 'export': return downloadJson();
      case 'import': $('#file-plan').value = ''; return $('#file-plan').click();
      case 'share': return shareDialog();
      case 'settings': return settingsDialog();
      case 'help': return helpDialog();
      case 'feedback': return feedbackDialog();
      case 'add-toolbox': return newToolboxDialog();
      case 'twisty': ui.collapsed[tb.id] = !ui.collapsed[tb.id]; return render();
      case 'open-tb': return surfaceTo(tb);
      case 'open-dr': case 'dive': return diveInto(tb, el.dataset.dr);
      case 'tb-settings': return toolboxDialog(tb);
      case 'close-drawers': ui.open = []; if (scene) scene.closeAll(); return persistUi();
      case 'reset-cam': ui.cam.yaw = -24; ui.cam.pitch = -16; ui.cam.zoom = 0; ui.cam.panX = 0; ui.cam.panY = 0; if (scene) scene.home(true); return persistUi();
      case 'delete-tb': return confirmDialog('Delete "' + tb.name + '"?', 'All ' + tb.drawers.length + ' drawers and their bins go with it. You can undo this.', 'Delete', () => change(() => { plan.toolboxes = plan.toolboxes.filter(t => t.id !== tb.id); ui.tbId = null; ui.view = 'toolbox'; }));
      case 'add-drawer': return drawerDialog(tb, null);
      case 'edit-drawer': { const d2 = tb.drawers.find(x => x.id === el.dataset.dr); return drawerDialog(tb, d2); }
      case 'dr-up': case 'dr-down': {
        const i = tb.drawers.findIndex(x => x.id === el.dataset.dr), j = i + (act === 'dr-up' ? -1 : 1);
        if (i < 0 || j < 0 || j >= tb.drawers.length) return;
        return change(() => { const a = tb.drawers; [a[i], a[j]] = [a[j], a[i]]; });
      }
      case 'fill': return dr && fillGaps(dr);
      case 'clear-drawer': return dr && dr.bins.length && confirmDialog('Clear "' + dr.name + '"?', 'Removes all ' + dr.bins.length + ' bins from this drawer. You can undo this.', 'Clear', () => change(() => { dr.bins = []; ui.sel = null; }));
      case 'deselect': ui.sel = null; return render();
      case 'stack-n': ui.stackN = +el.dataset.n; return render();
      case 'spacer-mode': return dr && (dr.align === 'corner') !== (el.dataset.m === 'corner') && change(() => { dr.align = el.dataset.m; });
      case 'spacer-open': ui.showPlates = true; ui.tool = null; ui.sel = { type: 'spacer' }; return render();
      case 'spacer-mark': return markSpacers(dr, !spacersOf(dr).printed);
      case 'spacer-dl': return spacerDownload(dr, false);
      case 'spacer-stl': return spacerDownload(dr, true);
      case 'plate-open': ui.showPlates = true; ui.tool = null; ui.sel = { type: 'plate', key: el.dataset.key }; ui.stackN = null; return render();
      case 'plate-dl': return plateDownload(+el.dataset.w, +el.dataset.d, +el.dataset.n, false);
      case 'plate-stl': return plateDownload(+el.dataset.w, +el.dataset.d, 1, true);
      case 'plate-mark': return markPlates(dr, el.dataset.key, +el.dataset.n);
      case 'plate-plus': { const p = dr && platesOf(dr).find(x => !x.printed && sizeKey(x.w, x.d) === el.dataset.size); return p && markPlates(dr, p.key, 1); }
      case 'tab': ui.rightTab = el.dataset.t; return render();
      case 'scope': ui.listScope = el.dataset.s; return render();
      case 'open-group': ui.openGroup = ui.openGroup === el.dataset.g ? null : el.dataset.g; return render();
      case 'group-plus': return groupPlus(el.dataset.g);
      case 'preset-hu': ui.presetHu = clamp(ui.presetHu + +el.dataset.d, 1, 30); if (ui.tool && ui.tool.type === 'preset') ui.tool.hu = ui.presetHu; return render();
      case 'pick-preset': { const w = +el.dataset.w, d = +el.dataset.d; ui.tool = { type: 'preset', w, d, hu: ui.presetHu, rot: false }; ui.sel = null; return render(); }
      case 'pick-custom-size': { const w = clamp(+$('#cw').value | 0, 1, 20), d = clamp(+$('#cd').value | 0, 1, 20); ui.tool = { type: 'preset', w, d, hu: ui.presetHu, rot: false }; ui.sel = null; return render(); }
      case 'pick-part': ui.tool = { type: 'part', partId: el.dataset.id, rot: false }; ui.sel = null; return render();
      case 'cancel-tool': ui.tool = null; return render();
      case 'import-model': $('#file-model').value = ''; return $('#file-model').click();
      case 'new-part': return partDialog(null, [{ name: 'My bin', size: null, w: 2, d: 2, hu: 3, color: COLORS[(plan.parts.length + 1) % COLORS.length] }]);
      case 'edit-part': return partDialog(partById(el.dataset.id));
      case 'bin-hu': { const b = selBin(); if (b) change(() => { b.hu = clamp(b.hu + +el.dataset.d, 1, 30); }); return; }
      case 'bin-rot': return rotate();
      case 'bin-del': { const b = selBin(); if (b) change(() => { dr.bins = dr.bins.filter(x => x !== b); ui.sel = null; }); return; }
      case 'bin-dup': {
        const b = selBin(); if (!b) return;
        const [w, d] = fp(b), G = gridOf(dr);
        for (let y = 0; y < G.rows; y++) for (let x = 0; x < G.cols; x++) if (fits(dr, x, y, w, d)) {
          const c = Object.assign({}, b, { id: uid(), x, y, printed: false });
          return change(() => { dr.bins.push(c); ui.sel = { type: 'bin', id: c.id }; });
        }
        return toast('No free spot for a copy');
      }
      case 'bin-color': { const b = selBin(); if (b) change(() => { b.color = el.dataset.c; }); return; }
    }
  });
  function groupPlus(key) {
    const tb = curTb(), dr = curDr();
    const scope = ui.listScope === 'drawer' && !(ui.view === 'drawer' && dr) ? 'toolbox' : ui.listScope;
    const drawers = scope === 'drawer' ? [dr] : scope === 'toolbox' ? tb.drawers : plan.toolboxes.flatMap(t => t.drawers);
    for (const d2 of drawers) {
      const it = itemsOf(d2).find(i => i.group === key && !i.printed);
      if (it) return change(() => { if (it.kind === 'plate') d2.platePrinted[it.key] = true; else d2.bins.find(b => b.id === it.id).printed = true; });
    }
  }

  // hovering a size in the "Baseplates to print" bar lights up those tiles in the grid
  document.addEventListener('mouseover', ev => {
    const row = ev.target.closest && ev.target.closest('[data-hl]');
    const key = row ? row.dataset.hl : null;
    $$('#esvg .plate').forEach(g => g.classList.toggle('hl', !!key && g.dataset.size === key));
    $$('#esvg .spc').forEach(g => g.classList.toggle('hl', key === 'spacers'));
  });
  document.addEventListener('change', ev => {
    const el = ev.target;
    const act = el.dataset && el.dataset.act;
    if (!act) return;
    const dr = curDr();
    if (act === 'toggle-plates') { ui.showPlates = el.checked; render(); }
    else if (act === 'center-tower') { ui.centerTower = el.checked; render(); }
    else if (act === 'stack-anchors') { ui.anchors = el.value; render(); }
    else if (act === 'hide-done') { ui.hideDone = el.checked; render(); }
    else if (act === 'bin-printed') { const b = selBin(); if (b) change(() => { b.printed = el.checked; }); }
    else if (act === 'spacer-printed') markSpacers(dr, el.checked);
    else if (act === 'plate-printed') change(() => { dr.platePrinted[el.dataset.key] = el.checked; });
    else if (act === 'item-printed') {
      const t = tbById(el.dataset.tb), d2 = t && t.drawers.find(x => x.id === el.dataset.dr);
      if (!d2) return;
      change(() => {
        if (el.dataset.kind === 'plate') d2.platePrinted[el.dataset.ref] = el.checked;
        else { const b = d2.bins.find(x => x.id === el.dataset.ref); if (b) b.printed = el.checked; }
      });
    }
  });
  document.addEventListener('input', ev => {
    const el = ev.target;
    if (el.dataset && el.dataset.act === 'bin-label') {
      const b = selBin(); if (!b) return;
      change(() => { b.label = el.value; }, 'label:' + b.id);
    }
  });
  document.addEventListener('keydown', ev => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName);
    if ((ev.ctrlKey || ev.metaKey) && !typing) {
      if (ev.key.toLowerCase() === 'z' && !ev.shiftKey) { ev.preventDefault(); return undo(); }
      if (ev.key.toLowerCase() === 'y' || (ev.key.toLowerCase() === 'z' && ev.shiftKey)) { ev.preventDefault(); return redo(); }
    }
    if (typing) { if (ev.key === 'Escape') ev.target.blur(); return; }
    if ($('#modal-root').children.length) return;
    const dr = curDr();
    if (ev.key === 'Escape') { if (ui.tool) ui.tool = null; else ui.sel = null; render(); }
    else if (ev.key === 'r' || ev.key === 'R') rotate();
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && selBin()) { ev.preventDefault(); const b = selBin(); change(() => { dr.bins = dr.bins.filter(x => x !== b); ui.sel = null; }); }
    else if ((ev.key === 'p' || ev.key === 'P') && selBin()) { const b = selBin(); change(() => { b.printed = !b.printed; }); }
    else if ((ev.key === 'p' || ev.key === 'P') && ui.sel && ui.sel.type === 'plate' && dr) { const k = ui.sel.key; change(() => { dr.platePrinted[k] = !dr.platePrinted[k]; }); }
  });
  $('#file-plan').addEventListener('change', ev => { const f = ev.target.files[0]; if (f) importJsonFile(f); });
  $('#file-model').addEventListener('change', ev => importModels(ev.target.files));
  window.addEventListener('dragover', ev => { if (ev.dataTransfer && Array.from(ev.dataTransfer.types).includes('Files')) { ev.preventDefault(); document.body.classList.add('dropping'); } });
  window.addEventListener('dragleave', ev => { if (!ev.relatedTarget) document.body.classList.remove('dropping'); });
  window.addEventListener('drop', ev => {
    ev.preventDefault(); document.body.classList.remove('dropping');
    const files = Array.from(ev.dataTransfer.files || []);
    const json = files.find(f => /\.json$/i.test(f.name));
    if (json) return importJsonFile(json);
    importModels(files);
  });
  window.addEventListener('hashchange', checkHashPlan);
  window.addEventListener('storage', ev => { if (ev.key === STORE && ev.newValue) { try { plan = normalizePlan(JSON.parse(ev.newValue)); render(); } catch (e) { /* ignore */ } } });

  // debugging/test hook
  window.GFP = { get plan() { return plan; }, get scene() { return scene; }, ui, render, itemsOf, platesOf, gridOf, maxHu, parseLen };

  render();
  if (window.GFViews) window.GFViews.loadAll().then(() => render());
  $('#saved').textContent = localStorage.getItem(STORE) ? 'Saved' : '';
  if (!localStorage.getItem(STORE)) { persist(); if (!/#plan=/.test(location.hash)) setTimeout(helpDialog, 300); }
  checkHashPlan();
})();
