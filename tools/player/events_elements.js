// Elemental interactions. All motion is in tank cells; pace emission in seconds.
(() => {
  const tau = 2 * Math.PI;
  const cell = (v, n) => Math.max(0, Math.min(n - 1, Math.round(v)));
  const point = (a,x,y) => [cell(x,a.W), cell(y,a.H)];
  const sea = '#66e2ef', ice = '#baf8ff', iris = '#bc94ff', ember = '#ffac68';
  const begin = ev => { ev.s = {next:0, beat:0}; };
  function pulse(ev, rate) {
    if (ev.t < ev.s.next) return false;
    ev.s.next = ev.t + 1/rate;
    ev.s.beat++;
    return true;
  }

  SHOWCASE_EVENTS.push({
    id:'coolant-rain', name:'Coolant Rain', glyph:'☔', trigger:'click',
    blurb:'A silver cloud gathers over your touch; drizzle turns to slanting sheets.',
    energy:[0,.85], weird:[0,.7], cooldown:16, duration:10,
    start:begin,
    tick(ev,a) {
      if (ev.t >= 10) return false;
      const {energy:e,weird:w} = ev.vibe, p = ev.power;
      const swell = Math.sin(Math.PI*ev.t/10);
      if (pulse(ev, 2 + e*6*swell)) {
        const span = Math.min(a.W-1, a.W*(.26+.2*p+.18*e));
        const left = Math.max(0,Math.min(a.W-1-span,ev.x-span/2));
        for (let i=0; i<1+Math.floor(3*e*swell); i++) {
          const u = w>.6 ? ((ev.s.beat*3+i*2)%11)/10 : a.rnd();
          const x = cell(left+span*u,a.W);
          const y = cell(Math.min(ev.y,a.ground(x))*.27 + 3*Math.sin(tau*u+ev.t),a.H);
          a.water(x,y,1+Math.round(e*p*swell),.6+.4*e);
          if (!i && ev.s.beat%3===1) a.glow(x,y,3+3*p,ice,.45);
          if (!i && e>.45) a.blow(x,y,Math.cos(ev.t*.45),.4,.2+.6*e*swell);
        }
      }
      return true;
    }
  });

  SHOWCASE_EVENTS.push({
    id:'tidal-surge', name:'Tidal Surge', glyph:'≈', trigger:'drag',
    blurb:'A curved wall of coolant rides your stroke, then breaks into foam.',
    energy:[.35,1], weird:[0,.8], cooldown:17, duration:8,
    start(ev,a) {
      begin(ev);
      const route = [{x:ev.x,y:ev.y,d:0}];
      function add(x,y) {
        const last = route[route.length-1], len = Math.hypot(x-last.x,y-last.y);
        if (len) route.push({x,y,d:last.d+len});
      }
      for (const pt of ev.path) add(pt.x,pt.y);
      if (route.length===1) {
        const reach = Math.min(a.W,a.H)*(.24+.3*ev.power);
        add(ev.x+ev.dir.x*reach,ev.y+ev.dir.y*reach);
      }
      ev.s.route = route; ev.s.seg = 1;
    },
    tick(ev,a) {
      if (ev.t>=8) return false;
      const {energy:e,weird:w} = ev.vibe, p = ev.power, s = ev.s;
      if (pulse(ev,2+3*e)) {
        const r = s.route, dist = r[r.length-1].d*ev.t/8;
        while (s.seg<r.length-1 && r[s.seg].d<dist) s.seg++;
        const lo = r[s.seg-1], hi = r[s.seg] || lo, len = hi.d-lo.d || 1;
        const dx = (hi.x-lo.x)/len, dy = (hi.y-lo.y)/len;
        const x = lo.x+dx*(dist-lo.d), y = lo.y+dy*(dist-lo.d);
        const crest = Math.sin(Math.PI*ev.t/8), width = (5+12*p+8*e)*(.4+.6*crest);
        for (let j=-2;j<=2;j++) {
          const u=j/2, bow = width*.35*(w>.6 ? Math.abs(u) : u*u);
          const pt = point(a,x-dy*width*u-dx*bow,y+dx*width*u-dy*bow);
          a.water(...pt,2+Math.round(2*e*crest),.45+.4*crest);
          if (!j) { a.blow(...pt,dx,dy,.25+(.3*p+.45*e)*crest); a.glow(...pt,width,sea,.55); }
        }
      }
      return true;
    }
  });

  SHOWCASE_EVENTS.push({
    id:'photon-aurora', name:'Photon Aurora', glyph:'☼', trigger:'click',
    blurb:'Luminous folds unfurl from your touch, washing the seabed in photons.',
    energy:[.15,.8], weird:[.45,1], cooldown:22, duration:12,
    start(ev,a) { begin(ev); a.plasmaTheme(ev.vibe.weird>.55 ? 6 : 2,12); },
    tick(ev,a) {
      if (ev.t>=12) return false;
      const {energy:e,weird:w} = ev.vibe;
      if (pulse(ev,2+3*e)) {
        const fade = Math.sin(Math.PI*ev.t/12), reach = a.W*(.3+.45*ev.power);
        for (const side of [-1,1]) {
          for (let j=0;j<4;j++) {
            const wave = Math.sin(j*.76 + ev.t*1.4);
            const fold = w>.6 ? Math.round(wave*2)/2 : wave;
            const pt = point(a,ev.x+side*(reach*ev.t/12+fold*a.W*.05),
              ev.y+(j-1.5)*a.H*.16 + wave*a.H*.04);
            const radius = Math.round(4+(5+6*ev.power)*fade);
            a.sun(...pt,radius,.22+(.28+.35*e)*fade);
            if (j===ev.s.beat%4) a.glow(...pt,radius+4,side===1 ? iris : sea,.8);
          }
        }
      }
      return true;
    }
  });

  SHOWCASE_EVENTS.push({
    id:'vortex', name:'Vortex', glyph:'↻', trigger:'any',
    blurb:'A lifting spiral gathers loose grains, then eases them back into the current.',
    energy:[.4,1], weird:[.2,1], cooldown:18, duration:9,
    start:begin,
    tick(ev,a) {
      if (ev.t>=9) return false;
      const {energy:e,weird:w} = ev.vibe, p = ev.power;
      const lift = Math.sin(Math.PI*ev.t/9)**2, radius = 6+(8+12*p+10*e)*lift;
      const pt = point(a,ev.x+ev.dir.x*8*lift,ev.y-(6+8*p)*lift);
      a.vortex(...pt,Math.round(radius),(.22+.45*e+.3*p)*lift);
      if (pulse(ev,2+2*e)) {
        const theta = ev.t*(2+e), angle = w>.6 ? Math.round(theta/(tau/6))*tau/6 : theta;
        a.glow(...point(a,pt[0]+radius*Math.cos(angle),pt[1]+radius*Math.sin(angle)),4,ice,.65);
        if (ev.t<6) a.blow(...pt,0,-1,.25*lift);
      }
      return true;
    }
  });

  const flora = new Set([5,6,7,9,11,12,13,15,16,17,18,19,20]);
  SHOWCASE_EVENTS.push({
    id:'ember-bloom', name:'Ember Bloom', glyph:'✺', trigger:'click',
    blurb:'Amber halos open like petals; nearby fronds catch a brief spark.',
    energy:[0,.65], weird:[0,1], cooldown:24, duration:7,
    start(ev) { begin(ev); ev.s.lit = []; },
    tick(ev,a) {
      if (ev.t>=7) return false;
      const {energy:e,weird:w} = ev.vibe, s=ev.s;
      if (pulse(ev,1+1.4*e)) {
        const n=s.beat-1, angle = w>.6 ? n*tau/6 : n*2.4;
        const r = n ? 4+8*ev.power+3*Math.sin(n) : 0;
        const [x,y] = point(a,ev.x+r*Math.cos(angle),ev.y+r*Math.sin(angle));
        a.glow(x,y,5+4*ev.power,ember,.85);
        // No fuel creation: on bare terrain the bloom is light only.
        if (ev.t<5 && n%2===0 && s.lit.length<1+Math.round(e+ev.power)) {
          search: for (let dy=-2;dy<=2;dy++) for (let dx=-2;dx<=2;dx++) {
            const [cx,cy] = point(a,x+dx,y+dy);
            if (flora.has(a.get(cx,cy)) && s.lit.every(([px,py])=>Math.hypot(cx-px,cy-py)>6)) {
              a.fire(cx,cy); s.lit.push([cx,cy]); break search;
            }
          }
        }
      }
      return true;
    }
  });
})();
