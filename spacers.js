/* Plain loose strips that fill the gap between the baseplates and the drawer walls.
   Front/back strips run the full drawer width; side strips run the depth of the grid between them. */
globalThis.Spacers = (() => {
  const height = 4.2;    // flush with an R05 tile
  const slack = 0.5;     // total play per direction, so the strips drop in
  const minThick = 1.2;  // thinner strips are not worth printing
  const round = v => Math.round(v * 100) / 100;

  /* G: gridOf() result, w/d: drawer inside size, corner: tiles pushed back-left, maxLen: longest printable strip.
     Returns strips as { side, x, y, w, d (gap area in the drawer), len, thick (printed size) }. */
  function layout(G, w, d, corner, maxLen) {
    const strips = [], skipped = [];
    const gw = G.cols * G.g, gd = G.rows * G.g;
    if (!gw || !gd) return { strips, skipped, sizes: [], id: '' };
    function run(side, gap, length, place) {
      const thick = round(gap - (corner ? slack : slack / 2));
      if (thick < minThick) { if (gap > 0.05) skipped.push({ side, gap: round(gap) }); return; }
      const n = Math.ceil((length - 1) / maxLen), len = round((length - 1) / n);
      for (let i = 0; i < n; i++) strips.push(Object.assign({ side, len, thick }, place(i * length / n, length / n)));
    }
    const gx = corner ? G.lx : G.lx / 2, gy = corner ? G.ly : G.ly / 2;
    if (!corner) run('back', gy, w, (a, l) => ({ x: a, y: 0, w: l, d: gy }));
    run('front', gy, w, (a, l) => ({ x: a, y: G.oy + gd, w: l, d: gy }));
    if (!corner) run('left', gx, gd, (a, l) => ({ x: 0, y: G.oy + a, w: gx, d: l }));
    run('right', gx, gd, (a, l) => ({ x: G.ox + gw, y: G.oy + a, w: gx, d: l }));
    const sizes = new Map();
    strips.forEach(s => {
      const k = s.len + 'x' + s.thick;
      if (!sizes.has(k)) sizes.set(k, { len: s.len, thick: s.thick, qty: 0, sides: [] });
      const z = sizes.get(k); z.qty++;
      if (!z.sides.includes(s.side)) z.sides.push(s.side);
    });
    return { strips, skipped, sizes: [...sizes.values()], id: (corner ? 'corner' : 'center') + ':' + round(w) + 'x' + round(d) };
  }

  function box(len, thick, x = 0, y = 0) { // centered on x,y, sitting on the bed
    const v = [], a = len / 2, b = thick / 2;
    for (const z of [0, height]) for (const [p, q] of [[-a, -b], [a, -b], [a, b], [-a, b]]) v.push(x + p, y + q, z);
    return { v, f: [0,2,1, 0,3,2, 4,5,6, 4,6,7, 0,1,5, 0,5,4, 1,2,6, 1,6,5, 2,3,7, 2,7,6, 3,0,4, 3,4,7] };
  }

  /* Lay the strips side by side, starting a new bed when one is full. Positions are from the bed center. */
  function beds(strips, bedDepth, gap = 5) {
    const out = [];
    let cur = null, used = 0;
    for (const s of strips) {
      if (!cur || used + gap + s.thick > bedDepth) { cur = []; out.push(cur); used = -gap; }
      cur.push({ s, at: used + gap + s.thick / 2 });
      used += gap + s.thick;
      cur.depth = used;
    }
    return out.map(b => b.map(({ s, at }) => ({ s, y: round(at - b.depth / 2) })));
  }
  const name = s => s.side + ' spacer ' + s.len + ' x ' + s.thick;

  /* One file per bed: { bytes[], ext } */
  function files(strips, bedDepth, asStl) {
    return beds(strips, bedDepth).map(bed => {
      if (!asStl) return R05.solids(bed.map(({ s, y }) => ({ label: name(s), x: 128, y: 128 + y, parts: [{ name: name(s), mesh: box(s.len, s.thick) }] })));
      const v = [], f = [];
      bed.forEach(({ s, y }) => { const m = box(s.len, s.thick, 0, y), o = v.length / 3; v.push(...m.v); f.push(...m.f.map(i => i + o)); });
      return R05.stl({ v, f });
    });
  }
  /* Spacers for a kit ZIP. rows: [{ name, file, corner, strips, printed }], one per drawer.
     Returns the files by path, how often to print each project, guide lines and totals. */
  function kit(rows, bedDepth, left) {
    const out = { files: {}, prints: [], lines: [], qty: 0, grams: 0 }, sizes = new Map(), used = new Set();
    for (const r of rows) {
      if (!r.strips.length || (left && r.printed)) continue;
      let file = r.file;
      for (let i = 2; used.has(file); i++) file = r.file + '-' + i;
      used.add(file);
      const list = files(r.strips, bedDepth, false);
      list.forEach((data, i) => {
        const path = file + (list.length > 1 ? '-' + (i + 1) : '') + '.3mf';
        out.files['X2D/' + path] = data; out.prints.push(path);
      });
      const own = new Map();
      for (const s of r.strips) {
        const id = 'Spacer-' + s.len + 'x' + s.thick;
        sizes.set(id, 1 + (sizes.get(id) || 0));
        if (!out.files['STL/' + id + '.stl']) out.files['STL/' + id + '.stl'] = R05.stl(box(s.len, s.thick));
        const k = s.side + ': ' + id;
        own.set(k, 1 + (own.get(k) || 0));
        out.qty++; out.grams += s.len * s.thick * height * 0.00124;
      }
      out.lines.push('', r.name + (r.corner ? ' / tiles in the back-left corner, strips on the right and front' : ' / tiles centered, strips on all 4 sides'),
        ...[...own].map(([k, n]) => n + ' x ' + k));
    }
    out.sizes = [...sizes].map(([id, n]) => n + ' x ' + id);
    return out;
  }
  return { layout, box, beds, files, kit, height };
})();
