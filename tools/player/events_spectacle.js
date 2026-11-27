// Spectacle events. State and clocks belong to each invocation, not the registry.
(() => {
  const cell = (v, size) => Math.max(0, Math.min(size - 1, Math.round(v)));
  const pick = (a, list) => list[a.rand(list.length)];
  const ink = ev => ev.vibe.weird >= .6 ? '#df95ff' : '#82efdf';
  const ring = (ev, a, r, sec) => a.glow(ev.x, ev.y, r * (1 + .45 * ev.power), ink(ev), sec);
  // Leave a short release between theme leases so the next lease starts from baseline.
  function wash(ev, a, step, sec) {
    const i = (ev.s.hue + step * 2 + (ev.vibe.weird >= .6 ? 1 : 0)) % 8;
    a.plasmaTheme(i, sec);
    a.pixelTheme((i + (ev.vibe.weird >= .6 ? 4 : 1)) % 8, sec);
  }

  SHOWCASE_EVENTS.push({
    id:'colourway-sweep', name:'Colourway Sweep', glyph:'◈', trigger:'click',
    blurb:'Three tides of colour roll out from your touch.', energy:[0,1], weird:[0,1], cooldown:24, duration:12,
    start(ev,a) {
      ev.s = {hue:a.rand(8), step:0};
      wash(ev,a,0,3.8); ring(ev,a,9,1.5);
    },
    tick(ev,a) {
      if (ev.t >= 12) return false;
      const step = Math.floor(ev.t / 4);
      if (step !== ev.s.step) {
        ev.s.step = step;
        wash(ev,a,step,Math.max(.05, 4*(step+1) - ev.t - .2));
        ring(ev,a,10 + step*5 + 10*ev.vibe.energy,1.5);
      }
      return true;
    }
  }, {
    id:'era-turn', name:'Era Turn', glyph:'◎', trigger:'click',
    blurb:'Turn the age of the ocean; watch its boundary ripple outward.', energy:[.3,.85], weird:[0,1], cooldown:40, duration:6,
    start(ev,a) {
      ev.s = {next:1, step:0}; a.era('next'); a.toast('A new era rises'); ring(ev,a,8,1.2);
    },
    tick(ev,a) {
      if (ev.t >= 6) return false;
      if (ev.t >= ev.s.next) {
        ring(ev,a,8 + 5*++ev.s.step,1.2); ev.s.next = ev.t + 1.6 - .7*ev.vibe.energy;
      }
      return true;
    }
  }, {
    id:'time-dilation', name:'Time Dilation', glyph:'⌛', trigger:'click',
    blurb:'A quiet ocean stretches each second; a restless one races ahead.', energy:[0,1], weird:[0,1], cooldown:26, duration:9,
    start(ev,a) {
      const e = ev.vibe.energy, fast = e >= .5;
      ev.s = {fast, next:1};
      a.param('speed',fast ? 1.25 + .5*e + .5*ev.power : .75 - .25*(1-e) - .2*ev.power,9);
      ring(ev,a,fast ? 8 : 30,1);
    },
    tick(ev,a) {
      if (ev.t >= 9) return false;
      if (ev.t >= ev.s.next) {
        ring(ev,a,8 + 22*(ev.s.fast ? ev.t/9 : 1-ev.t/9),1);
        ev.s.next = ev.t + 1.8 - ev.vibe.energy;
      }
      return true;
    }
  }, {
    id:'constellation-finale', name:'Constellation Finale', glyph:'✴', trigger:'any',
    blurb:'A garden lights the seabed, a shoal answers, and rain dissolves into colour.', energy:[.45,1], weird:[0,1], cooldown:80, duration:25,
    start(ev,a) {
      ev.s = {next:0, hue:a.rand(8), step:-1, shoal:a.species.find(s => s.role === 'shoal')};
      ring(ev,a,14,2);
    },
    tick(ev,a) {
      if (ev.t >= 25) return false;
      const s = ev.s, e = ev.vibe.energy, w = ev.vibe.weird;
      if (ev.t >= 18) {
        const step = ev.t < 21.5 ? 0 : 1;
        if (step !== s.step) {
          s.step = step; wash(ev,a,step,Math.max(.05, 21.5 + 3.5*step - ev.t - .2));
          ring(ev,a,25 + 12*step + 8*e,2);
        }
      } else if (ev.t >= s.next) {
        s.next = ev.t + 1.15 - .65*e;
        const phase = Math.floor(ev.t/6), f = (ev.t % 6)/6;
        const aim = ev.path[Math.round(f*(ev.path.length-1))] || ev;
        const x = cell(aim.x + (2*f-1)*(16 + 24*ev.power),a.W);
        const floor = cell(a.ground(x),a.H);
        if (phase === 0) {
          a.plant(x,floor,pick(a,w >= .6 ? a.genes.curve : a.genes.classic));
          a.glow(x,floor,6,ink(ev),.8);
        } else if (phase === 1) {
          const y = cell(Math.min(floor-5,aim.y + 5*Math.sin(f*6.28)),a.H);
          a.critter(x,y,s.shoal ? s.shoal.id : null);
        } else {
          a.water(x,cell(Math.min(aim.y-16,floor/3),a.H),2 + Math.round(e*2),.45 + .4*ev.power);
        }
      }
      return true;
    }
  }, {
    id:'glitch-bloom', name:'Glitch Bloom', glyph:'▦', trigger:'click',
    blurb:'Pixel afterimages alternate as a fractured garden breaks through the floor.', energy:[.4,1], weird:[.6,1], cooldown:30, duration:8,
    start(ev,a) { ev.s = {next:0, step:0}; ring(ev,a,10,1); },
    tick(ev,a) {
      if (ev.t >= 8) return false;
      if (ev.t >= ev.s.next) {
        const step = ev.s.step++, e = ev.vibe.energy, side = step%2 ? -1 : 1;
        const gap = 1.8 - .55*e;
        ev.s.next = ev.t + gap;
        a.pixelTheme(side > 0 ? 7 : 3,Math.min(gap-.25,8-ev.t));
        const x = cell(ev.x + side*step*(2 + 4*ev.power),a.W), y = cell(a.ground(x),a.H);
        a.plant(x,y,pick(a,a.genes.curve)); a.glow(x,y,6 + 6*ev.vibe.weird,ink(ev),.7);
      }
      return true;
    }
  });
})();
