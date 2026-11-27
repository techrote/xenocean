(() => {
  // Schedule strokes in growth order. Only successful placements can anchor a later stroke.
  function register(name, seed, every, draw) {
    PLANT_PROGRAMS.push({name, seed, every, maxCells: 650,
      init(p,a) {
        const s=p.s, q=s.q=[], m=a.mats;
        const dir=p.x<25 ? 1 : p.x>a.W-26 ? -1 : a.rand(2)*2-1;
        s.i=0; s.dry=0; s.own=new Set();
        function dot(x,h,t) { q.push([p.x+dir*Math.round(x),p.y-Math.round(h),t]); }
        function line(x,h,u,v,t) {
          const n=Math.ceil(Math.max(Math.abs(x-u),Math.abs(h-v)));
          for(let i=1;i<=n;i++) dot(x+(u-x)*i/n,h+(v-h)*i/n,t);
        }
        draw(a,m,dot,line,p,dir);
      },
      step(p,a) {
        const s=p.s, own=s.own, start=s.i;
        let placed=0;
        while(s.i<s.q.length && s.i-start<12 && placed<3) {
          const [x,y,t]=s.q[s.i++];
          if(!a.empty(x,y)) continue;
          let linked=Math.max(Math.abs(x-p.x),Math.abs(y-p.y))<=1;
          // Padding keeps neighbours across opposite grid edges distinct.
          const stride=a.W+2, k=y*stride+x;
          for(let dy=-1;dy<=1 && !linked;dy++) for(let dx=-1;dx<=1;dx++)
            if(own.has(k+dy*stride+dx)) {linked=true; break;}
          if(linked && a.put(x,y,t)) {own.add(k); placed++;}
        }
        s.dry=placed?0:s.dry+1;
        return s.i<s.q.length && s.dry<10;
      }
    });
  }

  register('gale pennant','#d9ac61',5,(a,m,dot,line,p) => {
    const H=Math.min(p.y,37+a.rand(10)), sweep=29+a.rand(12), pitch=7+a.rand(3);
    let x=0; dot(0,0,m.VINE);
    for(let h=1;h<=H;h++) {
      const u=Math.round(sweep*(h/H)**1.65);
      line(x,h-1,u,h,m.VINE); x=u;
      if(h%pitch===0 && h<H-3) { // swept, hollow lancelets all facing downwind
        const len=5+Math.floor(5*h/H);
        line(x,h,x+3,h+3,m.REED); line(x+3,h+3,x+len,h+4,m.REED);
        line(x,h,x+len-1,h+3,m.TENDRIL); dot(x+len+1,h+4,m.PETAL);
      }
    }
    dot(x+1,H,m.PETAL);
  });

  register('spindle braid','#ba87da',5,(a,m,dot,line,p) => {
    const pitch=13+a.rand(4), r=5+a.rand(3), H=Math.min(p.y,pitch*3);
    let l=0,b=0; dot(0,0,m.VINE);
    for(let h=1;h<=H;h++) {
      const wave=r*Math.sin(2*Math.PI*h/pitch), axis=h*0.14+(Math.min(p.x,a.W-1-p.x)<r ? Math.min(h,r) : 0);
      const u=Math.round(axis+wave), v=Math.round(axis-wave);
      const front=Math.cos(2*Math.PI*h/pitch)>0;
      line(l,h-1,u,h,front?m.VINE:m.TENDRIL);
      line(b,h-1,v,h,front?m.TENDRIL:m.VINE);
      if(h%pitch===Math.round(pitch/4)) dot(u+1,h,m.GLOW);
      l=u; b=v;
    }
  });

  register('ratchet briar','#db7361',6,(a,m,dot,line,p) => {
    const reach=11+a.rand(5), lift=6+a.rand(3), teeth=4+a.rand(2);
    let x=0,h=0; dot(x,h,m.STEM);
    for(let i=0;i<teeth && h+lift+3<=p.y;i++) {
      line(x,h,x+reach,h+lift,m.VINE); x+=reach; h+=lift;
      line(x,h,x+3,h+2,m.THORN); dot(x+4,h+2,m.POD);
      line(x,h,x-reach+3,h+3,m.STEM); x=x-reach+3; h+=3;
    }
  });

  register('tidal selvedge','#62cfc1',5,(a,m,dot,line,p) => {
    const pitch=19+a.rand(5), amp=7+a.rand(3), H=Math.min(p.y,pitch*2+4);
    let l=0,r=0; dot(0,0,m.REED);
    for(let h=1;h<=H;h++) {
      const tuck=Math.min(p.x,a.W-1-p.x)<amp+4 ? Math.min(h,amp+4) : 0;
      const t=2*Math.PI*h/pitch, mid=tuck+amp*Math.sin(t);
      // The ribbon turns edge-on twice per wave, reopening on the next bend.
      const w=3.4*Math.sin(t)**2*Math.min(1,(H-h)/4);
      const u=Math.round(mid-w),v=Math.round(mid+w);
      line(l,h-1,u,h,m.REED); line(r,h-1,v,h,m.TENDRIL);
      if(h%pitch===Math.round(pitch/4)) dot(v+1,h,m.GLOW);
      l=u; r=v;
    }
    dot(l,H+1,m.LILY);
  });

  register('shoreline crozier','#97cb72',6,(a,m,dot,line,p,dir) => {
    const length=46+a.rand(12), spacing=9+a.rand(3);
    let h=0; dot(0,0,m.VINE);
    for(let x=1;x<=length;x++) {
      const wx=p.x+x*dir, y=p.y-h;
      if(wx<0 || wx>=a.W) break;
      if(!a.empty(wx,y)) { if(!a.empty(wx,y-1)) break; h++; }
      else if(a.empty(wx,y+1)) { if(a.empty(wx,y+2)) break; h--; }
      dot(x,h,m.VINE);
      if(x%spacing===3) { // small upright scrolls on a much longer grounded runner
        const k=4+a.rand(4);
        line(x,h,x+1,h+k-2,m.REED); line(x+1,h+k-2,x+3,h+k,m.REED);
        line(x+3,h+k,x+5,h+k-1,m.TENDRIL); dot(x+5,h+k-2,m.TENDRIL);
        dot(x+4,h+k-3,m.POD);
      }
    }
  });
})();
