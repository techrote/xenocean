// Flora showcases. All positions passed to the adapter are integer tank cells.
(() => {
  const tau = Math.PI * 2;
  const cell = (n, size) => Math.max(0, Math.min(size - 1, Math.round(n)));
  const point = (a, x, y) => [cell(x, a.W), cell(y, a.H)];
  const pick = (a, family) => family[a.rand(family.length)];
  const strange = (a, w) => a.rnd() < w * w;
  const tint = alien => alien ? '#ab9fff' : '#ffda92';
  const gene = (a, alien, i) => pick(a, !alien ? a.genes.classic : i % 2 ? a.genes.pattern : a.genes.curve);

  // Resample by distance, not pointer-event density. Keep a local tangent for offsets.
  function trail(ev) {
    const segments = [];
    let last = ev.path[0] || ev, total = 0;
    function append(p) {
      const dx = p.x - last.x, dy = p.y - last.y, len = Math.hypot(dx, dy);
      if (len) {
        segments.push({p:last, dx:dx/len, dy:dy/len, start:total, len});
        total += len;
      }
      last = p;
    }
    ev.path.forEach(append);
    if (!total) append({x:last.x + ev.dir.x * 12, y:last.y + ev.dir.y * 12});
    return u => {
      const d = u * total;
      const s = segments.find(s => d <= s.start + s.len) || segments[segments.length-1];
      return s ? {x:s.p.x + s.dx*(d-s.start), y:s.p.y + s.dy*(d-s.start), dx:s.dx, dy:s.dy} : {...last, dx:1, dy:0};
    };
  }

  // One beat immediately, then a live tempo. The last beat always reaches u=1.
  function register(spec, init, beat) {
    SHOWCASE_EVENTS.push({...spec,
      start(ev, a) {
        ev.s = {clock:0, i:0};
        if (init) init(ev, a);
        beat(ev, a, 0, 0);
      },
      tick(ev, a, dt) {
        const u = Math.min(1, ev.t / spec.duration);
        ev.s.clock += dt * (.8 + 2.5*ev.vibe.energy + .7*ev.power);
        if (ev.s.clock >= 1 || u === 1) {
          ev.s.clock %= 1;
          beat(ev, a, u, ++ev.s.i);
        }
        return u < 1;
      }
    });
  }

  register({id:'garden-bloom', name:'Garden Bloom', glyph:'✿', trigger:'click',
    blurb:'A flowerbed opens from its heart in two sunlit waves.',
    energy:[0,.7], weird:[0,1], cooldown:18, duration:10},
    (e,a) => a.param('growthMul', 1.6 + e.power + e.vibe.energy, 10),
    (e,a,u,i) => {
      const {energy, weird} = e.vibe, alien = strange(a,weird);
      const spread = u*(18 + 20*e.power + 16*energy);
      const x = cell(e.x + (i%2 ? -1 : 1)*spread, a.W);
      const p = point(a,x,a.ground(x));
      a.plant(...p,gene(a,alien,i));
      a.sun(...p,4 + Math.round(4*energy),.7);
      if (i%3 === 0) a.glow(...p,8,tint(alien),.8);
    });

  register({id:'seed-constellation', name:'Seed Constellation', glyph:'⁕', trigger:'drag',
    blurb:'Thread seeds along your gesture, then watch sunlight trace it back.',
    energy:[0,.8], weird:[.3,1], cooldown:17, duration:11},
    e => { e.s.at = trail(e); e.s.stars = []; },
    (e,a,u,i) => {
      const s = e.s, {energy,weird} = e.vibe;
      if (u < .65 || !s.sealed) {
        const t = Math.min(1,u/.65), b = s.at(t), phi = tau*t*4;
        const r = (2 + 7*e.power)*Math.sin(Math.PI*t);
        const along = weird*r*Math.cos(phi), across = r*((1-weird)*(i%2 ? -.5 : .5) + weird*Math.sin(phi));
        const p = point(a,b.x + b.dx*along - b.dy*across,b.y + b.dy*along + b.dx*across);
        const alien = strange(a,weird);
        a.seed(...p,gene(a,alien,i)); a.glow(...p,3,tint(alien),.6);
        s.stars.push(p);
        if (t === 1) s.sealed = s.stars.length;
      }
      if (s.sealed) {
        const left = Math.max(0,Math.floor(s.sealed*(1-u)/.35));
        while (s.stars.length > left) a.sun(...s.stars.pop(),4 + Math.round(4*energy),.85);
      }
    });

  register({id:'vine-wall', name:'Vine Wall', glyph:'❧', trigger:'drag',
    blurb:'Lay a living trellis; climbing vines follow the stroke.',
    energy:[.3,1], weird:[0,.8], cooldown:16, duration:8},
    e => { e.s.at = trail(e); },
    (e,a,u,i) => {
      const b = e.s.at(u), {energy,weird} = e.vibe;
      const p = point(a,b.x,b.y), vines = a.genes.vine;
      const id = weird > .5 ? vines[i%vines.length] : pick(a,vines);
      a.plant(...p,id);
      // A suspended cutting keeps even vertical strokes visible above the roots.
      const step = weird > .5 ? (i%2 ? -3 : 3) : 2*Math.sin(i);
      const tip = point(a,b.x-b.dy*step,b.y+b.dx*step);
      a.seed(...tip,id); a.sun(...tip,4 + Math.round(3*energy),.65);
    });

  register({id:'reef-crown', name:'Reef Crown', glyph:'♕', trigger:'click',
    blurb:'Twin arcs of coral and moon lilies meet at the crown.',
    energy:[0,.65], weird:[.15,1], cooldown:18, duration:9}, null,
    (e,a,u,i) => {
      const r = 9 + 13*e.power, angle = Math.PI*u;
      for (const sign of (u === 0 || u === 1 ? [1] : [-1,1])) {
        const alien = strange(a,e.vibe.weird);
        const p = point(a,e.x + sign*r*Math.sin(angle),e.y + r*.8*Math.cos(angle));
        // Classic genes 8/9: xenocoral and moon lily. Seeds preserve the arc aloft.
        const id = alien ? pick(a,a.genes.curve) : a.genes.classic[8 + i%2];
        a.seed(...p,id); a.sun(...p,4 + Math.round(3*e.vibe.energy),.7);
        if (i%4 === 0 || u === 1) { a.plant(...p,id); a.glow(...p,6,tint(alien),1); }
      }
    });

  register({id:'time-lapse-spring', name:'Time-lapse Spring', glyph:'☀', trigger:'click',
    blurb:'A passing shower of sunlight coaxes the bed into fast-forward.',
    energy:[.5,1], weird:[0,1], cooldown:22, duration:12},
    (e,a) => a.param('growthMul',2 + 2*e.vibe.energy + e.power,12),
    (e,a,u,i) => {
      const {energy,weird} = e.vibe, alien = strange(a,weird);
      const lane = alien ? ((i*3)%7-3)/3 : 2*a.rnd()-1;
      const x = cell(e.x + lane*(12 + 18*e.power + 9*energy),a.W);
      const floor = a.ground(x), top = Math.max(0,Math.min(e.y-5,floor-16));
      const y = cell(top + (floor-top)*(i%4)/4,a.H);
      a.glow(x,y,4,tint(alien),.65); a.sun(x,y,5,.7);
      a.sun(...point(a,x,floor),5 + Math.round(5*energy),1);
      if (i%4 === 0) a.seed(x,y,gene(a,alien,i/4));
    });
})();
