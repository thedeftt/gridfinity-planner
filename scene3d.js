/* CSS-3D toolbox scene. No WebGL, no libraries: divs + 3D transforms.
   World axes: x → right, y → down, z → toward the viewer. Units in the model are mm. */
(function () {
  'use strict';
  const P = 1700; // perspective, px
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f2 = v => Math.round(v * 100) / 100;

  // A box spanning x∈[x,x+w], y∈[y,y+h], z∈[z,z+d]. faces: which faces to draw.
  function cub(x, y, z, w, h, d, cls, style, faces, inner) {
    faces = faces || 'tblrfk';
    const css = (inner && inner.css) || {};
    const xc = k => css[k] ? ' mimg' : '';
    const xs = k => css[k] ? '--img:url(' + css[k] + ');' : '';
    let s = '<div class="cub ' + (cls || '') + '" style="transform:translate3d(' + f2(x) + 'px,' + f2(y) + 'px,' + f2(z) + 'px);' + (style || '') + '">';
    if (faces.includes('f')) s += '<div class="f f-front' + xc('f') + '" style="' + xs('f') + 'width:' + f2(w) + 'px;height:' + f2(h) + 'px;transform:translateZ(' + f2(d) + 'px)">' + (inner && inner.front || '') + '</div>';
    if (faces.includes('k')) s += '<div class="f f-back' + xc('k') + '" style="' + xs('k') + 'width:' + f2(w) + 'px;height:' + f2(h) + 'px;transform:translateX(' + f2(w) + 'px) rotateY(180deg)"></div>';
    if (faces.includes('l')) s += '<div class="f f-left' + xc('l') + '" style="' + xs('l') + 'width:' + f2(d) + 'px;height:' + f2(h) + 'px;transform:rotateY(-90deg)"></div>';
    if (faces.includes('r')) s += '<div class="f f-right' + xc('r') + '" style="' + xs('r') + 'width:' + f2(d) + 'px;height:' + f2(h) + 'px;transform:translate3d(' + f2(w) + 'px,0,' + f2(d) + 'px) rotateY(90deg)"></div>';
    if (faces.includes('t')) s += '<div class="f f-top" style="width:' + f2(w) + 'px;height:' + f2(d) + 'px;transform:rotateX(90deg)">' + (inner && inner.top || '') + '</div>';
    if (faces.includes('b')) s += '<div class="f f-bottom" style="width:' + f2(w) + 'px;height:' + f2(d) + 'px;transform:translate3d(0,' + f2(h) + 'px,' + f2(d) + 'px) rotateX(-90deg)"></div>';
    return s + '</div>';
  }
  // single plane helpers
  function hplane(x, y, z, w, d, cls, style, inner) { // horizontal, facing up, z∈[z,z+d]
    return '<div class="f ' + cls + '" style="width:' + f2(w) + 'px;height:' + f2(d) + 'px;transform:translate3d(' + f2(x) + 'px,' + f2(y) + 'px,' + f2(z) + 'px) rotateX(90deg);' + (style || '') + '">' + (inner || '') + '</div>';
  }
  function vplaneX(x, y, z, d, h, cls) { // wall in the y/z plane at x
    return '<div class="f ' + cls + '" style="width:' + f2(d) + 'px;height:' + f2(h) + 'px;transform:translate3d(' + f2(x) + 'px,' + f2(y) + 'px,' + f2(z) + 'px) rotateY(-90deg)"></div>';
  }
  function vplaneZ(x, y, z, w, h, cls) { // wall in the x/y plane at z
    return '<div class="f ' + cls + '" style="width:' + f2(w) + 'px;height:' + f2(h) + 'px;transform:translate3d(' + f2(x) + 'px,' + f2(y) + 'px,' + f2(z) + 'px)"></div>';
  }

  /**
   * model: { W, D, H, wall, topT, base, frontT, color, drawers: [{ id, name, sub, x, y, w, h,
   *          tray: { x0, w, h, d }, grid: { ox, oz, g, gz, cols, rows }, floor (svg of printed tiles), done (0-1 or null), bins: [{ x, z, w, d, h, color, label, printed, tall }] }] }
   */
  function mount(stage, model, opts) {
    opts = opts || {};
    const cam = opts.cam; // shared, mutable {yaw, pitch, zoom}
    const sw = stage.clientWidth || 800, sh = stage.clientHeight || 500;
    const s = Math.min(sw * 0.58 / (model.W + 80), sh * 0.62 / (model.H + model.D * 0.45));
    const S = v => v * s;
    const { W, D, H, wall, topT, base, frontT } = model;
    const st = model.style || {};
    const casterH = model.casterH || 0;
    const bodyB = H - casterH; // bottom of the cabinet body
    const bodyH = bodyB - topT - base;

    let h = '<div class="world" style="--tb:' + model.color + '">';
    // shell
    if (st.top === 'wood') h += cub(S(-8), 0, S(-8), S(W + 16), S(topT), S(D + 14), 'wood');
    else h += cub(S(-6), 0, S(-6), S(W + 12), S(topT), S(D + 12), 'shell lid');
    h += cub(0, S(topT), 0, S(wall), S(bodyH + base), S(D), 'shell');
    h += cub(S(W - wall), S(topT), 0, S(wall), S(bodyH + base), S(D), 'shell');
    h += cub(S(wall), S(topT), 0, S(W - 2 * wall), S(bodyH), S(wall), 'shell inside', '', 'f');
    h += vplaneZ(S(wall), S(topT), S(wall) + 1, S(W - 2 * wall), S(bodyH), 'cavity');
    h += cub(0, S(bodyB - base), 0, S(W), S(base), S(D), casterH ? 'shell' : 'shell plinth');
    if (casterH) {
      const wr = casterH * 0.82, ww = 34;
      [[40, 40], [W - 40 - ww, 40], [40, D - 40 - wr], [W - 40 - ww, D - 40 - wr]].forEach(([cx, cz]) => {
        h += cub(S(cx - 4), S(bodyB), S(cz + wr * 0.25), S(ww + 8), S(casterH - wr), S(wr * 0.5), 'caster-fork');
        h += cub(S(cx), S(H - wr), S(cz), S(ww), S(wr), S(wr), 'wheel', '', 'tblrfk');
      });
    }
    if (st.handle) { // tubular side handle on the right
      const hy = topT + 40, out = 55;
      h += cub(S(W), S(hy), S(D * 0.2), S(out), S(16), S(16), 'tube');
      h += cub(S(W), S(hy), S(D * 0.8 - 16), S(out), S(16), S(16), 'tube');
      h += cub(S(W + out - 16), S(hy), S(D * 0.2), S(16), S(16), S(D * 0.6), 'tube');
    }

    // a bin drawn with the imported model's real pictures on its faces
    function modelBin(b, tx, floorY, zb, th) {
      const m = b.model, u = m.urls;
      const sx = S(m.sx), sy = S(m.sy), mz = S(Math.min(m.sz, b.h + 6));
      const w = m.rot ? sy : sx, d = m.rot ? sx : sy;
      const x = tx + S(b.x) + (S(b.w) - w) / 2, z = zb + S(b.z) + (S(b.d) - d) / 2;
      // which picture goes on which world face (rot = turned 90° clockwise seen from above)
      const side = m.rot ? { f: u.right, k: u.left, l: u.front, r: u.back } : { f: u.front, k: u.back, l: u.left, r: u.right };
      const topImg = '<i class="mtop" style="--img:url(' + u.top + ');width:' + f2(sx) + 'px;height:' + f2(sy) + 'px;' +
        (m.rot ? 'transform:translate(-50%,-50%) rotate(90deg)' : 'transform:translate(-50%,-50%)') + '"></i>';
      const lbl = '<span class="mlbl3" style="font-size:' + f2(Math.max(4.5, Math.min(w / 7, d / 3.5, 11))) + 'px">' + esc(b.label) + '</span>';
      const c = cub(x, floorY - mz, z, w, mz, d, 'bin3 mbin' + (b.printed ? '' : ' todo') + (b.tall ? ' tall' : ''), '--c:' + b.color, 'tlrfk',
        { top: topImg + lbl, css: { f: side.f, k: side.k, l: side.l, r: side.r } });
      return c;
    }

    model.drawers.forEach(dr => {
      const t = dr.tray;
      const zb = S(D - frontT - t.d);       // tray back z (closed)
      const floorY = S(dr.h) - S(6);
      const openD = S(t.d + frontT + 14);
      let g = '<div class="d3' + (dr.placeholder ? ' ph' : '') + (opts.open && opts.open.includes(dr.id) ? ' open' : '') + '" data-dr="' + dr.id + '" style="--openD:' + f2(openD) + 'px;--x:' + f2(S(dr.x)) + 'px;--y:' + f2(S(dr.y)) + 'px">';
      // front panel with handle + label
      const fh = S(dr.h), fw = S(dr.w);
      const fs = Math.max(7, Math.min(13, fh * 0.26, fw / ((dr.name.length + dr.sub.length + 3) * 0.62)));
      const label = '<div class="dlabel" style="font-size:' + f2(fs) + 'px"><b>' + esc(dr.name) + '</b><span>' + esc(dr.sub) + '</span></div>' +
        (dr.done === null ? '' : '<i class="dmeter"><i style="width:' + f2(dr.done * 100) + '%"></i></i>');
      g += cub(0, 0, S(D - frontT), fw, fh, S(frontT), 'dfront', '', 'tblrf', { front: label });
      // full-width bar pull near the top edge, like the real cabinets
      const hw = fw * 0.9, hh = Math.max(2.5, Math.min(S(14), fh * 0.14));
      g += cub((fw - hw) / 2, Math.max(S(5), fh * 0.1), S(D), hw, hh, S(10), 'handle', '', 'tblrf');
      // tray
      const tx = S(t.x0), tw = S(t.w), th = Math.min(S(t.h), fh - S(8)), td = S(t.d);
      const gpx = S(dr.grid.g), gpz = S(dr.grid.gz);
      const floorInner = '<div class="gridfloor" style="left:' + f2(S(dr.grid.ox)) + 'px;top:' + f2(S(dr.grid.oz)) + 'px;width:' + f2(gpx * dr.grid.cols) + 'px;height:' + f2(gpz * dr.grid.rows) + 'px;background-size:' + f2(gpx) + 'px ' + f2(gpz) + 'px"></div>' + (dr.floor || '');
      g += hplane(tx, floorY, zb, tw, td, 'tfloor', '', floorInner);
      g += vplaneX(tx, floorY - th, zb, td, th, 'twall');
      g += vplaneX(tx + tw, floorY - th, zb, td, th, 'twall');
      g += vplaneZ(tx, floorY - th, zb, tw, th, 'twall');
      dr.bins.forEach(b => {
        if (b.model) { g += modelBin(b, tx, floorY, zb, th); return; }
        const bh = S(b.h);
        const top = '<span class="blbl" style="font-size:' + f2(Math.max(5, Math.min(S(b.w) / 6, S(b.d) / 3, 13))) + 'px">' + esc(b.label) + '</span>';
        g += cub(tx + S(b.x) + 1, floorY - bh, zb + S(b.z) + 1, Math.max(1, S(b.w) - 2), bh, Math.max(1, S(b.d) - 2),
          'bin3' + (b.printed ? '' : ' todo') + (b.tall ? ' tall' : ''), '--c:' + b.color, 'tlrfk', { top });
      });
      g += '</div>';
      h += g;
    });
    h += '</div>';
    stage.innerHTML = h + (opts.overlay || '');
    stage.style.perspective = P + 'px';
    const world = stage.querySelector('.world');

    const center = { x: S(W / 2), y: S(H * 0.55), z: S(D / 2) };
    function tf(c, yaw, pitch, zoom) {
      const px = cam.panX || 0, py = cam.panY || 0;
      return 'translate3d(' + f2(px) + 'px,' + f2(py) + 'px,' + f2(zoom) + 'px) rotateX(' + f2(pitch) + 'deg) rotateY(' + f2(yaw) + 'deg) translate3d(' + f2(-c.x) + 'px,' + f2(-c.y) + 'px,' + f2(-c.z) + 'px)';
    }
    function home(animate) {
      world.classList.toggle('instant', !animate);
      world.style.transform = tf(center, cam.yaw, cam.pitch, cam.zoom);
    }
    function diveTransform(id) {
      const dr = model.drawers.find(d => d.id === id);
      if (!dr) return null;
      const t = dr.tray;
      const c = { x: S(dr.x + t.x0 + t.w / 2), y: S(dr.y + dr.h) - S(6), z: S(D - frontT - t.d) + S(t.d + frontT + 14) + S(t.d / 2) };
      const m = Math.min(sw * 0.9 / S(t.w), sh * 0.86 / S(t.d));
      const keep = [cam.panX, cam.panY]; cam.panX = 0; cam.panY = 0;
      const out = tf(c, 0, -90, P * (1 - 1 / m));
      cam.panX = keep[0]; cam.panY = keep[1];
      return out;
    }
    function drawerEl(id) { return stage.querySelector('.d3[data-dr="' + id + '"]'); }

    // orbit (left drag) / pan (right or middle drag, or Shift+drag) / zoom (wheel)
    let down = null, moved = false;
    stage.addEventListener('contextmenu', ev => ev.preventDefault());
    stage.addEventListener('pointerdown', ev => {
      if (ev.button > 2) return;
      const pan = ev.button !== 0 || ev.shiftKey;
      down = { x: ev.clientX, y: ev.clientY, yaw: cam.yaw, pitch: cam.pitch, px: cam.panX || 0, py: cam.panY || 0, pan }; moved = false;
      if (ev.button === 1) ev.preventDefault();
    });
    stage.addEventListener('pointermove', ev => {
      if (!down) return;
      const dx = ev.clientX - down.x, dy = ev.clientY - down.y;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      if (!moved) { moved = true; stage.setPointerCapture(ev.pointerId); stage.classList.add(down.pan ? 'panning' : 'orbiting'); }
      if (down.pan) {
        const k = Math.max(0.15, 1 - (cam.zoom || 0) / P); // pan follows the cursor at any zoom
        cam.panX = Math.max(-4000, Math.min(4000, down.px + dx * k));
        cam.panY = Math.max(-4000, Math.min(4000, down.py + dy * k));
      } else {
        cam.yaw = Math.max(-150, Math.min(150, down.yaw + dx * 0.3));
        cam.pitch = Math.max(-89, Math.min(15, down.pitch - dy * 0.3));
      }
      home(false);
      if (opts.onCam) opts.onCam();
    });
    const up = () => { down = null; stage.classList.remove('orbiting', 'panning'); };
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', ev => {
      ev.preventDefault();
      // zoom toward the cursor: keep the point under the mouse where it is
      const r = stage.getBoundingClientRect();
      const mx = ev.clientX - r.left - r.width / 2, my = ev.clientY - r.top - r.height / 2;
      const z0 = cam.zoom || 0;
      const z1 = Math.max(-1800, Math.min(P - 120, z0 - ev.deltaY * 0.8 * Math.max(0.2, 1 - z0 / P)));
      cam.panX = Math.max(-4000, Math.min(4000, (cam.panX || 0) + mx * (z0 - z1) / P));
      cam.panY = Math.max(-4000, Math.min(4000, (cam.panY || 0) + my * (z0 - z1) / P));
      cam.zoom = z1;
      home(false);
      if (opts.onCam) opts.onCam();
    }, { passive: false });
    stage.addEventListener('click', ev => {
      if (moved) { moved = false; ev.stopPropagation(); return; }
      if (ev.detail > 1) return; // a double-click counts as one click
      const d = ev.target.closest('.d3');
      if (!d) return;
      // the face opens and shuts the drawer; anywhere inside an open one flies in
      if (d.classList.contains('open') && !ev.target.closest('.dfront, .handle')) { if (opts.onDrawer) opts.onDrawer(d.dataset.dr); return; }
      const open = !d.classList.contains('open');
      d.classList.remove('instant');
      d.classList.toggle('open', open);
      if (opts.onToggle) opts.onToggle(d.dataset.dr, open);
    }, true);

    return {
      home, diveTransform, world,
      closeAll() { stage.querySelectorAll('.d3.open').forEach(e => e.classList.remove('open')); },
      /** open a drawer and fly the camera down into it; cb when done */
      dive(id, cb) {
        const el = drawerEl(id), t = diveTransform(id);
        if (!el || !t) return cb && cb();
        stage.classList.add('busy');
        el.classList.add('open');
        setTimeout(() => {
          world.classList.remove('instant');
          world.classList.add('slow');
          world.style.transform = t;
          setTimeout(() => cb && cb(), 950);
        }, 380);
      },
      /** start looking down into an open drawer, then pull back and close it */
      surface(id, cb) {
        const el = drawerEl(id), t = diveTransform(id);
        if (!el || !t) { home(false); return cb && cb(); }
        stage.classList.add('busy');
        world.classList.add('instant');
        el.classList.add('instant', 'open');
        world.style.transform = t;
        void world.offsetWidth;
        requestAnimationFrame(() => {
          world.classList.remove('instant'); el.classList.remove('instant');
          world.classList.add('slow');
          home(true);
          setTimeout(() => { world.classList.remove('slow'); stage.classList.remove('busy'); cb && cb(); }, 1150);
        });
      }
    };
  }

  window.GF3D = { mount };
})();
