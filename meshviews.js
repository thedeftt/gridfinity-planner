/* Renders a mesh into 5 orthographic pictures (top, front, back, left, right) with a tiny
   z-buffer rasterizer, and keeps them in IndexedDB. The pictures are grayscale + alpha so the
   app can tint them with any bin colour. Model axes: X right, Y back, Z up. */
(function () {
  'use strict';

  const VIEWS = {
    top: { R: [1, 0, 0], U: [0, 1, 0], V: [0, 0, 1] },
    front: { R: [1, 0, 0], U: [0, 0, 1], V: [0, -1, 0] },
    back: { R: [-1, 0, 0], U: [0, 0, 1], V: [0, 1, 0] },
    left: { R: [0, -1, 0], U: [0, 0, 1], V: [-1, 0, 0] },
    right: { R: [0, 1, 0], U: [0, 0, 1], V: [1, 0, 0] }
  };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

  function renderOne(tris, min, max, view, k) {
    const { R, U, V } = view;
    // extents along R/U/V
    const corners = [];
    for (const x of [min[0], max[0]]) for (const y of [min[1], max[1]]) for (const z of [min[2], max[2]]) corners.push([x, y, z]);
    const rs = corners.map(c => dot(c, R)), us = corners.map(c => dot(c, U)), vs = corners.map(c => dot(c, V));
    const r0 = Math.min(...rs), r1 = Math.max(...rs), u1 = Math.max(...us), u0 = Math.min(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    const SS = 2; // supersample
    const W = Math.max(2, Math.round((r1 - r0) * k)), H = Math.max(2, Math.round((u1 - u0) * k));
    const w = W * SS, h = H * SS, kk = k * SS;
    const zb = new Float32Array(w * h).fill(Infinity);
    const sh = new Uint8ClampedArray(w * h);
    const L = norm([V[0] * 0.75 + U[0] * 0.55 - R[0] * 0.35, V[1] * 0.75 + U[1] * 0.55 - R[1] * 0.35, V[2] * 0.75 + U[2] * 0.55 - R[2] * 0.35]);
    const dv = (v1 - v0) || 1;
    const P = new Float64Array(9);
    for (let t = 0; t < tris.length; t += 9) {
      // face normal
      const ax = tris[t + 3] - tris[t], ay = tris[t + 4] - tris[t + 1], az = tris[t + 5] - tris[t + 2];
      const bx = tris[t + 6] - tris[t], by = tris[t + 7] - tris[t + 1], bz = tris[t + 8] - tris[t + 2];
      let n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      const nl = Math.hypot(n[0], n[1], n[2]);
      if (!nl) continue;
      n = [n[0] / nl, n[1] / nl, n[2] / nl];
      if (dot(n, V) < 0) n = [-n[0], -n[1], -n[2]]; // windings vary; light the side facing us
      const lam = Math.max(0, dot(n, L));
      for (let i = 0; i < 3; i++) {
        const p = [tris[t + i * 3], tris[t + i * 3 + 1], tris[t + i * 3 + 2]];
        P[i * 3] = (dot(p, R) - r0) * kk;
        P[i * 3 + 1] = (u1 - dot(p, U)) * kk;
        P[i * 3 + 2] = v1 - dot(p, V); // distance from viewer (smaller = closer)
      }
      const x0 = Math.max(0, Math.floor(Math.min(P[0], P[3], P[6]))), x1 = Math.min(w - 1, Math.ceil(Math.max(P[0], P[3], P[6])));
      const y0 = Math.max(0, Math.floor(Math.min(P[1], P[4], P[7]))), y1 = Math.min(h - 1, Math.ceil(Math.max(P[1], P[4], P[7])));
      if (x1 < x0 || y1 < y0) continue;
      const area = (P[3] - P[0]) * (P[7] - P[1]) - (P[4] - P[1]) * (P[6] - P[0]);
      if (Math.abs(area) < 1e-9) continue;
      const ia = 1 / area;
      for (let y = y0; y <= y1; y++) {
        const py = y + 0.5;
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5;
          let w0 = ((P[3] - px) * (P[7] - py) - (P[4] - py) * (P[6] - px)) * ia;
          let w1 = ((P[6] - px) * (P[1] - py) - (P[7] - py) * (P[0] - px)) * ia;
          let w2 = 1 - w0 - w1;
          if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
          const z = w0 * P[2] + w1 * P[5] + w2 * P[8];
          const idx = y * w + x;
          if (z < zb[idx]) {
            zb[idx] = z;
            const depthDark = 1 - 0.5 * (z / dv); // deeper = darker (pockets read better)
            sh[idx] = Math.max(40, Math.min(255, (0.42 + 0.58 * lam) * depthDark * 255));
          }
        }
      }
    }
    // outline edges where depth jumps (rims, dividers, pockets) so shapes read like a drawing
    const jump = Math.max(0.8, dv * 0.025), lw = SS;
    const edge = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, z = zb[i];
      if (z === Infinity) continue;
      for (let o = 1; o <= lw; o++) {
        const nb = [x + o < w ? zb[i + o] : Infinity, y + o < h ? zb[i + o * w] : Infinity, x - o >= 0 ? zb[i - o] : Infinity, y - o >= 0 ? zb[i - o * w] : Infinity];
        // draw the line on the nearer (higher) side only
        if (nb.some(n => n === Infinity || n - z > jump)) { edge[i] = 1; break; }
      }
    }
    for (let i = 0; i < w * h; i++) if (edge[i]) sh[i] = sh[i] * 0.42;
    const big = document.createElement('canvas'); big.width = w; big.height = h;
    const g = big.getContext('2d');
    const img = g.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const o = i * 4;
      if (zb[i] === Infinity) { img.data[o + 3] = 0; continue; }
      img.data[o] = img.data[o + 1] = img.data[o + 2] = sh[i]; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g2 = c.getContext('2d');
    g2.imageSmoothingEnabled = true; g2.imageSmoothingQuality = 'high';
    g2.drawImage(big, 0, 0, W, H);
    let url = c.toDataURL('image/webp', 0.9);
    if (!/^data:image\/webp/.test(url)) url = c.toDataURL('image/png');
    return url;
  }

  /** tris: Float32Array (9 per triangle). Returns {size:[x,y,z], top, front, back, left, right} (data URLs). */
  function render(tris) {
    const b = window.GFImport.bboxOf(tris);
    const sz = [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]];
    let k = Math.max(0.5, Math.min(4, 320 / Math.max(sz[0], sz[1], sz[2], 1))); // px per mm
    // keep the work bounded: estimate pixels touched (sum of triangle bounding boxes, worst view)
    // and drop the resolution until it fits a budget, so a huge or weird mesh can't freeze the page
    let area = 0;
    const n = tris.length / 9, step = Math.max(1, Math.floor(n / 20000));
    for (let t = 0; t < tris.length; t += 9 * step) {
      const e = [0, 0, 0];
      for (let a = 0; a < 3; a++) { // per axis extent
        e[a] = Math.max(tris[t + a], tris[t + 3 + a], tris[t + 6 + a]) - Math.min(tris[t + a], tris[t + 3 + a], tris[t + 6 + a]);
      }
      // the rasterizer walks each triangle's 2D bounding box; take the worst of the 3 view planes
      area += Math.max(e[0] * e[1], e[0] * e[2], e[1] * e[2]) * step;
    }
    const BUDGET = 3e7; // supersampled pixels walked per view
    const est = a => area * (a * 2) * (a * 2) + n * 4;
    while (k > 0.05 && est(k) > BUDGET) k *= 0.75;
    const out = { size: sz.map(v => Math.round(v * 10) / 10) };
    for (const name of Object.keys(VIEWS)) out[name] = renderOne(tris, b.min, b.max, VIEWS[name], k);
    return out;
  }

  /* ---------- IndexedDB store, with blob URLs cached in memory ---------- */
  const DB = 'gfp-models', STORE = 'views';
  let dbp = null;
  function db() {
    if (!dbp) dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  function tx(mode, fn) {
    return db().then(d => new Promise((res, rej) => {
      const t = d.transaction(STORE, mode);
      const s = t.objectStore(STORE);
      const out = fn(s);
      t.oncomplete = () => res(out && out.result !== undefined ? out.result : out);
      t.onerror = () => rej(t.error);
    }));
  }
  const cache = new Map(); // id -> {size, urls:{top,...}, data}
  function dataToBlobUrl(d) {
    const m = /^data:([^;]+);base64,(.*)$/.exec(d);
    if (!m) return d;
    const bin = atob(m[2]); const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([u], { type: m[1] }));
  }
  function remember(id, data) {
    const old = cache.get(id);
    if (old) Object.values(old.urls).forEach(u => { if (u.startsWith('blob:')) URL.revokeObjectURL(u); });
    const urls = {};
    for (const k of Object.keys(VIEWS)) if (data[k]) urls[k] = dataToBlobUrl(data[k]);
    cache.set(id, { size: data.size, urls, data });
  }
  async function loadAll() {
    try {
      const keys = await tx('readonly', s => s.getAllKeys());
      const vals = await tx('readonly', s => s.getAll());
      keys.forEach((k, i) => remember(k, vals[i]));
    } catch (e) { console.warn('model pictures unavailable', e); }
  }
  async function put(id, data) { remember(id, data); try { await tx('readwrite', s => s.put(data, id)); } catch (e) { console.warn(e); } }
  async function del(id) { cache.delete(id); try { await tx('readwrite', s => s.delete(id)); } catch (e) { /* ignore */ } }
  const get = id => cache.get(id) || null;
  const exportAll = ids => { const o = {}; ids.forEach(id => { const c = cache.get(id); if (c) o[id] = c.data; }); return o; };

  window.GFViews = { render, loadAll, put, del, get, exportAll };
})();
