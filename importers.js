/* STL + 3MF readers: return the triangles (mm) and bounding box of each model. No libraries. */
(function () {
  'use strict';

  /* growable float buffer */
  function FBuf(n) { this.a = new Float32Array(Math.max(9, n || 9 * 1024)); this.n = 0; }
  FBuf.prototype.push3 = function (x, y, z) {
    if (this.n + 3 > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; }
    this.a[this.n++] = x; this.a[this.n++] = y; this.a[this.n++] = z;
  };
  FBuf.prototype.done = function () { return this.a.subarray(0, this.n); };

  function bboxOf(tris) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < tris.length; i += 3) {
      for (let k = 0; k < 3; k++) { const v = tris[i + k]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
    }
    return { min, max, ok: isFinite(min[0]) && isFinite(max[0]) };
  }

  /* ---------------- STL ---------------- */
  function readSTL(buf) {
    const dv = new DataView(buf);
    if (buf.byteLength >= 84) {
      const n = dv.getUint32(80, true);
      if (84 + n * 50 === buf.byteLength) {
        const out = new Float32Array(n * 9);
        for (let i = 0; i < n; i++) {
          const o = 84 + i * 50 + 12;
          for (let k = 0; k < 9; k++) out[i * 9 + k] = dv.getFloat32(o + k * 4, true);
        }
        return out;
      }
    }
    const txt = new TextDecoder().decode(buf);
    const re = /vertex\s+([-+\d.eE]+)\s+([-+\d.eE]+)\s+([-+\d.eE]+)/g;
    const fb = new FBuf();
    let m;
    while ((m = re.exec(txt))) fb.push3(+m[1], +m[2], +m[3]);
    const a = fb.done();
    return a.subarray(0, a.length - (a.length % 9));
  }

  /* ---------------- ZIP (for 3MF) ---------------- */
  async function readZip(buf) {
    const dv = new DataView(buf);
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('Not a valid 3MF (zip) file');
    const count = dv.getUint16(eocd + 10, true);
    const cdOff = dv.getUint32(eocd + 16, true);
    if (cdOff === 0xffffffff) throw new Error('3MF too large (zip64) — export a smaller file');
    const files = {};
    let p = cdOff;
    const dec = new TextDecoder();
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nameLen = dv.getUint16(p + 28, true);
      const extraLen = dv.getUint16(p + 30, true);
      const commLen = dv.getUint16(p + 32, true);
      const lho = dv.getUint32(p + 42, true);
      const name = dec.decode(new Uint8Array(buf, p + 46, nameLen));
      files[name.replace(/^\/+/, '')] = { method, csize, lho };
      p += 46 + nameLen + extraLen + commLen;
    }
    return {
      names: Object.keys(files),
      async text(name) {
        const f = files[name.replace(/^\/+/, '')];
        if (!f) throw new Error('Missing ' + name + ' in 3MF');
        const lnl = dv.getUint16(f.lho + 26, true), lel = dv.getUint16(f.lho + 28, true);
        const data = new Uint8Array(buf, f.lho + 30 + lnl + lel, f.csize);
        let out;
        if (f.method === 0) out = data;
        else if (f.method === 8) {
          const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
          out = new Uint8Array(await new Response(stream).arrayBuffer());
        } else throw new Error('Unsupported compression in 3MF');
        return dec.decode(out);
      }
    };
  }

  /* ---------------- 3MF ---------------- */
  const UNIT = { micron: 0.001, millimeter: 1, centimeter: 10, inch: 25.4, foot: 304.8, meter: 1000 };
  const ID = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
  function parseT(s) {
    if (!s) return ID;
    const v = s.trim().split(/\s+/).map(Number);
    return v.length === 12 && v.every(isFinite) ? v : ID;
  }
  // 3MF matrix rows: m00 m01 m02 / m10 m11 m12 / m20 m21 m22 / m30 m31 m32 ; p' = p * M
  function mul(a, b) { // apply a then b
    const r = new Array(12);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 3; j++) {
        r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j] + (i === 3 ? b[9 + j] : 0);
      }
    }
    return r;
  }
  function attr(el, local) {
    if (el.hasAttribute(local)) return el.getAttribute(local);
    for (const a of el.attributes) if (a.localName === local) return a.value;
    return null;
  }

  async function read3MF(buf) {
    const zip = await readZip(buf);
    let root = '3D/3dmodel.model';
    try {
      const rels = await zip.text('_rels/.rels');
      const m = /Target="\/?([^"]+\.model)"/i.exec(rels);
      if (m) root = m[1];
    } catch (e) { /* use default */ }
    if (!zip.names.includes(root)) root = zip.names.find(n => /\.model$/i.test(n));
    if (!root) throw new Error('No 3D model found in 3MF');

    const docs = {};
    async function doc(path) {
      path = path.replace(/^\/+/, '');
      if (!docs[path]) {
        const xml = await zip.text(path);
        const d = new DOMParser().parseFromString(xml, 'application/xml');
        const model = d.documentElement;
        const scale = UNIT[model.getAttribute('unit') || 'millimeter'] || 1;
        const objects = {};
        for (const o of d.getElementsByTagNameNS('*', 'object')) objects[o.getAttribute('id')] = o;
        docs[path] = { d, scale, objects, unit: model.getAttribute('unit') || 'millimeter' };
      }
      return docs[path];
    }
    const meshCache = new Map(); // path#id -> {v: Float64Array, t: Uint32Array}
    function meshOf(key, mesh) {
      let c = meshCache.get(key);
      if (c) return c;
      const verts = mesh.getElementsByTagNameNS('*', 'vertex');
      const v = new Float64Array(verts.length * 3);
      for (let i = 0; i < verts.length; i++) {
        const e = verts[i];
        v[i * 3] = +e.getAttribute('x'); v[i * 3 + 1] = +e.getAttribute('y'); v[i * 3 + 2] = +e.getAttribute('z');
      }
      const tris = mesh.getElementsByTagNameNS('*', 'triangle');
      const t = new Uint32Array(tris.length * 3);
      for (let i = 0; i < tris.length; i++) {
        const e = tris[i];
        t[i * 3] = +e.getAttribute('v1'); t[i * 3 + 1] = +e.getAttribute('v2'); t[i * 3 + 2] = +e.getAttribute('v3');
      }
      c = { v, t };
      meshCache.set(key, c);
      return c;
    }
    async function collect(path, id, m, out, depth) {
      if (depth > 16) return;
      const dd = await doc(path);
      const o = dd.objects[id];
      if (!o) return;
      const mesh = o.getElementsByTagNameNS('*', 'mesh')[0];
      if (mesh && mesh.parentNode === o) {
        const { v, t } = meshOf(path + '#' + id, mesh);
        for (let i = 0; i < t.length; i++) {
          const j = t[i] * 3;
          if (j + 2 >= v.length) continue;
          const x = v[j], y = v[j + 1], z = v[j + 2];
          out.push3(x * m[0] + y * m[3] + z * m[6] + m[9], x * m[1] + y * m[4] + z * m[7] + m[10], x * m[2] + y * m[5] + z * m[8] + m[11]);
        }
      }
      const comps = o.getElementsByTagNameNS('*', 'component');
      for (const c of comps) {
        const cp = attr(c, 'path') || path;
        await collect(cp, c.getAttribute('objectid'), mul(parseT(c.getAttribute('transform')), m), out, depth + 1);
      }
    }

    const main = await doc(root);
    const items = main.d.getElementsByTagNameNS('*', 'item');
    const out = [];
    const targets = items.length ? Array.from(items).map(it => ({ id: it.getAttribute('objectid'), path: attr(it, 'path') || root, t: parseT(it.getAttribute('transform')) }))
      : Object.keys(main.objects).map(id => ({ id, path: root, t: ID }));
    for (const t of targets) {
      const fb = new FBuf();
      await collect(t.path, t.id, t.t, fb, 0);
      let tris = fb.done();
      tris = tris.subarray(0, tris.length - (tris.length % 9));
      if (!tris.length) continue;
      const s = main.scale;
      if (s !== 1) for (let i = 0; i < tris.length; i++) tris[i] *= s;
      const dd = await doc(t.path);
      const o = dd.objects[t.id];
      out.push({ name: (o && o.getAttribute('name')) || null, tris, unit: main.unit });
    }
    if (!out.length) throw new Error('No mesh data found in 3MF');
    return out;
  }

  /** Returns [{name, size:[x,y,z] mm, unit, tris: Float32Array (9 floats per triangle)}] — one per object/build item. */
  async function measureFile(file) {
    const buf = await file.arrayBuffer();
    const base = file.name.replace(/\.(stl|3mf)$/i, '');
    const pack = (name, tris, unit) => {
      const b = bboxOf(tris);
      if (!b.ok) throw new Error('No triangles found in ' + file.name);
      return { name, tris, unit, size: [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]] };
    };
    if (/\.stl$/i.test(file.name)) return [pack(base, readSTL(buf), 'millimeter')];
    if (/\.3mf$/i.test(file.name)) {
      const list = await read3MF(buf);
      return list.map((r, i) => pack(r.name || (list.length > 1 ? base + ' #' + (i + 1) : base), r.tris, r.unit));
    }
    throw new Error('Only .stl and .3mf files are supported');
  }

  window.GFImport = { measureFile, readSTL, read3MF, bboxOf };
})();
