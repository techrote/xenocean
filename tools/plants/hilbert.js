// Two seed-relative growth scores. Each tick inks one cell; rests in the
// score leave air, rather than filling in a rectangle around the curve.
(() => {
  function hilbert(size, index) {
    let x = 0, y = 0;
    for (let s = 1; s < size; s *= 2) {
      const rx = (index >> 1) & 1, ry = (index ^ rx) & 1;
      if (!ry) {
        if (rx) { x = s - 1 - x; y = s - 1 - y; }
        [x, y] = [y, x];
      }
      x += s * rx; y += s * ry; index >>= 2;
    }
    return [x, y];
  }

  // Follow every edge in order. ink may elide individual links or change
  // tissue at a node without changing the orientation of the next quadrant.
  function trace(mark, size, pitch, project, ink) {
    let [x, y] = project(0, 0);
    mark(x, y, ink(0, pitch));
    for (let i = 1; i < size * size; i++) {
      const [u, v] = hilbert(size, i), [nx, ny] = project(u * pitch, v * pitch);
      for (let k = 1; k <= pitch; k++) {
        mark(x + (nx - x) * k / pitch, y + (ny - y) * k / pitch, ink(i, k));
      }
      x = nx; y = ny;
    }
  }

  function species(name, every, score) {
    return { name, every, maxCells: 320,
      init(p, a) {
        const notes = [];
        score((dx, dy, tissue) => {
          const x = p.x + dx, y = p.y - dy;
          if (tissue && x >= 0 && x < a.W && y >= 0 && y < a.H) notes.push([x, y, tissue]);
        }, a.mats, a.rand(2) ? 1 : -1);
        p.s.hilbert = { notes, cursor: 0 };
      },
      step(p, a) {
        const s = p.s.hilbert;
        if (s.cursor < s.notes.length) a.put(...s.notes[s.cursor++]);
        return s.cursor < s.notes.length;
      }
    };
  }

  globalThis.PLANT_PROGRAMS.push(
    species('Lace Spleenwort', 4, (mark, m, face) => {
      // Alternating pinnae taper from open three-cell bays to two-cell bays.
      for (let h = 0; h <= 45; h++) {
        mark(0, h, h === 45 ? m.POD : m.STEM);
        if (h % 7 !== 3) continue;
        const tier = (h - 3) / 7, side = tier % 2 ? -face : face;
        const pitch = tier < 3 ? 3 : 2;
        mark(side, h + 1, m.STEM);
        trace(mark, 4, pitch, (u, v) => [side * (2 + u), h + 2 + v],
          (i, k) => i === 15 && k === pitch ? m.POD : i % 4 === 0 && k === 1 ? null : m.FROND);
      }
    }),
    species('Firefly Crozier', 6, (mark, m, face) => {
      // A bare crook suspends a single lantern. Dark breaks separate the
      // four subcurves; luminous nodes remain at the ends of the filaments.
      for (let h = 0; h <= 36; h++) mark(0, h, m.VINE);
      for (let t = 1; t <= 5; t++) mark(face * t, 36 + Math.min(t, 5 - t), m.VINE);
      trace(mark, 8, 3, (u, v) => [face * (5 + u), 35 - v],
        (i, k) => i > 0 && i % 8 === 0 && k < 3 ? null :
          k === 3 && (i % 4 === 3 || i % 8 === 0) ? m.GLOW : m.TENDRIL);
    })
  );
})();
