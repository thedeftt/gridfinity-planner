# Gridfinity Drawer Planner

Plan Gridfinity baseplates and bins for toolbox drawers, and track what's printed.
Plain HTML/JS, no install, no build — ~120 KB total.

## Open it
Double-click `Open Gridfinity Planner.cmd` (or `index.html`). Works straight from disk in Chrome/Edge.
Everything saves in that browser automatically.

After changing any file, run `node tools/stamp.cjs` before pushing. It updates the version in `index.html`, and open
browsers use that to load the new files.

## How it works
- **3D toolbox**: each toolbox is drawn as a cabinet. Click a drawer's face to slide it open/shut (any number
  open at once). Drag to turn, right-drag or Shift+drag to pan, scroll to zoom toward the mouse.
  **Click inside** an open drawer (or click its card) → the camera flies down into it, landing in the grid editor;
  **‹ Toolbox** flies back out and leaves that drawer open. **Toolbox size & colour** sets the outside W × D × H (or auto from the
  drawers). A drawer can sit next to the one above ("same row") for side-by-side drawers.
- **Toolboxes → drawers** on the left. New drawers have a placeholder size (orange "size?" badge) —
  hit **Enter measurements**, type the *inside* width × depth × height. mm or inches, fractions ok (`17 1/2`).
- The drawer fills with a 42 mm grid. **Baseplates** split automatically so each piece fits the
  printer bed (default Bambu X2D 256×256 → max 6×6). Spare space is hatched (spacers go there).
- **Spacers** (`spacers.js`): loose 4.2 mm tall strips for that gap, 0.5 mm total play per direction, split to fit the bed.
  **All around** centers the tiles; **2 sides** puts them back-left with strips on the right and front.
  Tracked apart from the parts count. Included in the drawer kit ZIP unless you untick **Include spacers**.
- **Connectors**: PETG Fit B (0.05 mm per side) is the default and physically tested. Fit A was too tight,
  C is a looser alternative, PLA is harder to insert, TPU is experimental. Keys are unmarked. The test plate places A, B and C left to right.
  `tools/keys.py` builds `models/R05/keys.js`; `tools/check.cjs` fails if Fit B stops matching the original plain STL.
- **Stacks**: the 2-high 5×4 stack with four posts beside the tile is physically tested and the default. Other sizes,
  taller stacks and posts inside the corner cells are not.
- **Add bins** (right): pick a size + height (7 mm units), click to place, keep clicking for more.
  `R` rotate, `Esc` stop, right-click stop. **Fill gaps** fills every empty spot with the current size.
- **Import STL / 3MF** (or drop files on the window): footprint is read from the mesh bounding box
  (3MF units, transforms and Bambu-style component files handled; multi-object 3MFs give one part each).
  The mesh is rendered once (small z-buffer rasterizer, `meshviews.js`) into 5 pictures — top, front, back,
  left, right — so the grid shows the real top view and 3D bins wear the real sides. Pictures are tinted
  with the part colour, kept in IndexedDB, and included in Export files. Edit part → **Replace model file…**.
- Click a bin → label, height, colour, printed, rotate, duplicate, remove. Double-click jumps to the label.
  Drag to move. `P` toggles printed, `Del` removes, `Ctrl+Z / Ctrl+Y` undo/redo.
- Bins too tall for the drawer get a red outline (max = (height − baseplate − lip) ÷ 7).
- **Print list** tab: what's left to print, grouped by size, for this drawer / toolbox / everything.
  "+1 printed" ticks off the next one. Baseplates count too (not for placeholder-size drawers).

## Cabinet presets
- **Husky 46 in. 9-drawer, 24.5 in. deep** (H46MWC9V2 family, likely discontinued): 46 × 24.5 × 36.8 in overall.
  Top drawer MEASURED 41-5/8 × 21-7/8 × 3-3/4 in → 25 × 13 grid, 12u, 15 baseplates. Others from Husky's listing
  (same cabinet as HOTC4609B15M): 4× 19.69 × 21.85 × 2.79, 2× × 3.85, 2 deep × 9.17 in → 11 × 13 grid, 8u / 12u / 31u.
- **Husky 46 in. 9-drawer** (H46X18MWC9BLK): 46 × 18.1 × 37.1 in overall; drawers from the listing —
  top 41.6 × 15.4 × 3.9, 4 small 19.5 × 15.4 × 3.1, 2 medium × 3.6, 2 deep × 9.4 in. Marked "spec" until measured.
- **Yukon 46 in. 9-drawer** (74081): 46-1/4 × 18-1/4 × 37-1/8 in overall. The listing gives no drawer sizes,
  so drawers start as estimates (same as the Husky) marked "size?".
- Default plan: Husky (deep), Husky (18 in.), Yukon. **+ Toolbox** offers the presets or Custom; **Toolbox size & colour**
  can switch a toolbox to a preset (optionally replacing its drawers) and toggles wood top / casters / side handle.

## Save / share
- Autosaves to localStorage. **Export** = `.json` backup; **Import** (or drop a .json) loads one
  (your current plan is backed up first — Settings › Restore backup).
- **Share** → download the .json, or copy a link with the whole plan packed in the URL
  (only useful once the planner is hosted somewhere the other person can open).
- STL/3MF files themselves aren't stored — just name, size, footprint and the 5 rendered pictures
  (a few KB each). Share links leave the pictures out, so models show as plain coloured blocks there.

## Files
- `index.html`, `style.css`, `app.js` (UI + model), `scene3d.js` (CSS-3D toolbox, no WebGL), `importers.js` (STL / 3MF / zip readers), `meshviews.js` (model pictures + IndexedDB)
- `test/` — sample STLs (incl. a 3-pocket bin) and a two-object 3MF used to check the importer.
