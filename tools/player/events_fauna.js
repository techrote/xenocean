(() => {
  const tau = 2 * Math.PI;
  const cell = (v, max) => Math.max(0, Math.min(max, Math.round(v)));
  function point(a, x, y) {
    x = cell(x, a.W - 1);
    return [x, cell(y, Math.min(a.H - 1, a.ground(x)))];
  }
  function spawn(a, p, role) {
    const pool = a.species.filter(s => s.role === role);
    a.critter(...p, pool.length ? pool[a.rand(pool.length)].id : null);
  }
  // Run one beat immediately, then pace the remaining beats by live energy.
  function scene(def, beat, init = () => {}) {
    function pulse(ev, a) {
      const {energy, weird} = ev.vibe;
      ev.s.next = ev.t + beat(ev, a, energy, weird, ev.power, ev.s.n++);
    }
    SHOWCASE_EVENTS.push({...def,
      start(ev, a) { ev.s = {n:0}; init(ev, a); pulse(ev, a); },
      tick(ev, a) {
        if (ev.t >= def.duration) return false;
        if (ev.t >= ev.s.next) pulse(ev, a);
        return true;
      }
    });
  }

  scene({id:'great-migration', name:'Great Migration', glyph:'≋', trigger:'drag',
    blurb:'Draw a current and watch a silver school follow its bends.',
    energy:[.2,1], weird:[0,.75], cooldown:18, duration:9},
    (ev, a, e, w, power, n) => {
      const {route, length} = ev.s, d = length * Math.min(1, ev.t / 8);
      while (ev.s.i + 1 < route.length && route[ev.s.i + 1].d <= d) ev.s.i++;
      const from = route[ev.s.i], to = route[ev.s.i + 1] || from;
      const f = (d - from.d) / (to.d - from.d || 1);
      const x = from.x + f * (to.x - from.x), y = from.y + f * (to.y - from.y);
      const {x:dx, y:dy} = ev.dir, count = 2 + Math.floor(2 * e + 2 * power);
      for (let j = 0; j < count; j++) {
        const lane = (j - (count - 1) / 2) * (2 + power);
        const lag = w > .6 ? Math.abs(lane) : 2 * Math.sin(n + j);
        spawn(a, point(a, x - dy * lane - dx * lag, y + dx * lane - dy * lag), 'shoal');
      }
      a.blow(...point(a, x, y), dx, dy, .35 + .35 * e + .3 * power);
      return .95 - .45 * e;
    }, ev => {
      const route = [{x:ev.x, y:ev.y, d:0}];
      for (const p of ev.path) {
        const q = route[route.length - 1], step = Math.hypot(p.x - q.x, p.y - q.y);
        if (step) route.push({...p, d:q.d + step});
      }
      Object.assign(ev.s, {route, length:route[route.length - 1].d, i:0});
    });

  scene({id:'jelly-parade', name:'Jelly Parade', glyph:'◌', trigger:'click',
    blurb:'Lantern jellies rise in single file, each trailing a halo.',
    energy:[0,.55], weird:[.2,1], cooldown:20, duration:12},
    (ev, a, e, w, power, n) => {
      const sway = w > .65 ? [0,1,0,-1][n % 4] : Math.sin(ev.t * .7);
      const p = point(a, ev.x + sway * (3 + 5 * power), ev.s.base - ev.t * (1.4 + power));
      spawn(a, p, 'drift');
      a.glow(...p, 3 + 4 * power + n % 3, w > .65 ? '#dc92ff' : '#81ffe1', 2);
      a.blow(...p, 0, -1, .15 + .25 * e);
      return 1.6 - .7 * e;
    }, (ev, a) => { ev.s.base = point(a, ev.x, ev.y)[1]; });

  scene({id:'hunt', name:'Hunt', glyph:'➤', trigger:'click',
    blurb:'A shoal breaks cover; a hunter follows the flash of its fins.',
    energy:[.55,1], weird:[0,.7], cooldown:24, duration:8},
    (ev, a, e, w, power, n) => {
      const sign = ev.x < a.W / 2 ? 1 : -1;
      const x = ev.x + sign * ev.t * (2 + 2 * power);
      const y = ev.s.base + (w > .6 ? (n % 2 ? 3 : -3) : 3 * Math.sin(ev.t));
      const lead = point(a, x + 6 * sign, y), tail = point(a, x - 4 * sign, y);
      if (n % (e > .7 ? 3 : 5) === 0) spawn(a, tail, 'hunter');
      for (let j = 0; j < 2 + Math.floor(power + e); j++)
        spawn(a, point(a, lead[0] + sign * j, lead[1] - 2 * j), 'shoal');
      a.blow(...lead, sign, -.15, .35 + .65 * e);
      return 1.45 - .85 * e;
    }, (ev, a) => { ev.s.base = point(a, ev.x, ev.y)[1]; });

  scene({id:'burrowers-dig', name:'Burrowers’ Dig', glyph:'⋒', trigger:'click',
    blurb:'Pairs of tunnellers surface in widening ripples across the seabed.',
    energy:[0,.75], weird:[0,.65], cooldown:16, duration:7},
    (ev, a, e, w, power, n) => {
      for (const sign of n ? [-1,1] : [0]) {
        const step = w > .6 ? 4 : 3 + .8 * Math.sin(n);
        const x = cell(ev.x + sign * n * (step + 2 * power), a.W - 1);
        const p = point(a, x, a.ground(x));
        spawn(a, p, 'dig');
        a.glow(...p, 2 + power * 3, w > .6 ? '#e4acff' : '#e8bc72', .9);
      }
      return 1.4 - .6 * e;
    });

  scene({id:'zoo-surge', name:'Zoo Surge', glyph:'✺', trigger:'click',
    blurb:'A living pinwheel opens, with stranger guests on its outer spokes.',
    energy:[.45,1], weird:[.45,1], cooldown:26, duration:8},
    (ev, a, e, w, power, n) => {
      const common = ['shoal','graze','drift'], rare = ['other','hunter','dig']
        .filter(role => a.species.some(s => s.role === role));
      const count = 3 + Math.floor(4 * e + 2 * power), radius = 3 + ev.t * (1 + power);
      for (let j = 0; j < count; j++) {
        const angle = tau * j / count + n * (w > .6 ? Math.PI / 4 : .43);
        const role = j >= 2 && rare.length && a.rnd() < w ? rare[a.rand(rare.length)] : common[(j+n)%3];
        spawn(a, point(a, ev.x + radius * Math.cos(angle), ev.s.base + radius * Math.sin(angle)), role);
      }
      a.glow(...point(a, ev.x, ev.s.base), radius, w > .6 ? '#ff93dc' : '#8cf3bd', 1.2);
      return 1.8 - .8 * e;
    }, (ev, a) => { ev.s.base = point(a, ev.x, ev.y)[1]; });
})();
