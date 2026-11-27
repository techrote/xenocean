(() => {
  // Draw in root-relative coordinates (h increases upwards). Keep the ink graph,
  // not just a pen itinerary: a failed placement must never support a child.
  function species(name,seed,every,draw) {
    PLANT_PROGRAMS.push({name,seed,every,maxCells:1400,init(p,a) {
      const ink=new Map(), cells=[], key=(x,y)=>y*a.W+x;
      function dot(u,h,mat) {
        const x=p.x+Math.round(u), y=p.y-Math.round(h);
        if(x<0||x>=a.W||y<0||y>=a.H||ink.has(key(x,y))) return;
        const c={x,y,mat:a.mats[mat],seen:false,next:[]}; ink.set(key(x,y),c); cells.push(c);
      }
      function line(A,B,mat) {
        const [x,h]=A, dx=B[0]-x, dh=B[1]-h, n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dh)));
        dot(x,h,mat); for(let i=1;i<=n;i++) dot(x+dx*i/n,h+dh*i/n,mat);
      }
      draw(a,p,line,dot);
      function near(x,y) {
        const r=[]; for(let j=-1;j<=1;j++) for(let i=-1;i<=1;i++) {
          if(!(i||j)||x+i<0||x+i>=a.W) continue;
          const c=ink.get(key(x+i,y+j)); if(c) r.push(c);
        } return r;
      }
      for(const c of cells) c.next=near(c.x,c.y);
      const q=p.s.q=near(p.x,p.y), root=ink.get(key(p.x,p.y)); if(root) q.push(root);
      for(const c of q) c.seen=true; p.s.stall=0;
    },step(p,a) {
      const q=p.s.q; let grown=0;
      for(let i=0;i<8&&grown<3&&q.length;i++) {
        const c=q.pop(); if(!a.put(c.x,c.y,c.mat)) continue;
        grown++; for(const n of c.next) if(!n.seen){n.seen=true;q.push(n);}
      }
      p.s.stall=grown?0:p.s.stall+1; return q.length>0&&p.s.stall<10;
    }});
  }
  function hilbert(n,d) {
    let x=0,y=0;
    for(let s=1;s<n;s*=2,d>>=2) {
      const rx=(d>>1)&1, ry=(d^rx)&1;
      if(!ry){ if(rx){x=s-1-x;y=s-1-y;} [x,y]=[y,x]; }
      x+=s*rx; y+=s*ry;
    } return [x,y];
  }
  const facing=(p,a,span)=>p.x<span?1:p.x>=a.W-span?-1:a.rand(2)?1:-1;

  species('Bitlace pinnae','#d8a365',5,(a,p,line,dot)=>{
    // Read alternating bits as x/y. One leaflet reads the Morton counter
    // directly; its opposite reads the same counter in reflected Gray code.
    const flip=facing(p,a,19), tiers=3+a.rand(2), pitch=12+a.rand(3);
    let base=[0,0];
    for(let t=0;t<tiers;t++) {
      const joint=[flip*(t%2),4+t*pitch]; line(base,joint,'STEM'); base=joint;
      for(let k=0;k<2;k++) {
        const dir=flip*(k?1:-1), gray=(k+t)%2, sx=3+a.rand(2); let prev=joint;
        for(let i=0;i<16;i++) {
          const b=gray?i^(i>>1):i, x=(b&1)+((b>>1)&2), y=((b>>1)&1)+((b>>2)&2);
          const pt=[joint[0]+dir*(3+sx*x+y),joint[1]+2*y+x+k*2];
          if(i===15) dot(...pt,'POD'); line(prev,pt,gray?'REED':'CORAL'); prev=pt;
        }
      }
    }
  });

  species('Hilbert dust','#99c7d8',4,(a,p,line,dot)=>{
    const sign=facing(p,a,51), sx=2+a.rand(2), sy=3, lift=4+a.rand(4), path=[];
    // Erase whole U bays first, replacing each with its short closing edge.
    for(let i=0;i<256;i+=4) {
      const missing=a.rand(4)===0;
      for(let j=0;j<4;j++){if(missing&&(j===1||j===2)) continue;
        const [x,y]=hilbert(16,i+j), pt=[sign*(sx*x+Math.floor(y/3)),lift+sy*y];
        const prev=path[path.length-1];
        if(prev){const dx=pt[0]-prev[0],dy=pt[1]-prev[1],n=Math.max(Math.abs(dx),Math.abs(dy));
          for(let k=1;k<n;k++) path.push([prev[0]+Math.round(dx*k/n),prev[1]+Math.round(dy*k/n)]);}
        path.push(pt);
      }
    }
    line([0,0],path[0],'STEM'); let last=path[0];
    for(let i=0;i<path.length;i++) {
      const pt=path[i], next=path[i+1]; // Only snip if last still touches next.
      if(next&&a.rand(3)!==0&&Math.max(Math.abs(last[0]-next[0]),Math.abs(last[1]-next[1]))<=1) continue;
      dot(...pt,i%47===0?'GLOW':Math.floor(i/39)%3?'TENDRIL':'CRYSTAL'); last=pt;
    }
  });

  species('Vaulted reliquary','#c49ee5',5,(a,p,line,dot)=>{
    const R=21+a.rand(5), H=29+a.rand(8), sign=facing(p,a,2*R+6);
    let prev=[0,0]; // Tile Hilbert ribbons end-to-end in polar coordinates.
    for(let tile=0;tile<5;tile++) for(let i=0;i<16;i++) {
      const [u,v]=hilbert(4,i), angle=Math.PI*(4*tile+u)/19, depth=v*2.2;
      const pt=[sign*(R-(R-depth)*Math.cos(angle)),2+(H-depth)*Math.sin(angle)];
      if(v===3&&i%5===0) dot(...pt,'PETAL');
      line(prev,pt,v>=2?'CRYSTAL':'VINE'); prev=pt;
    }
    line(prev,[2*R*sign,0],'VINE');
  });

  species('Seep colony','#7cc6a1',5,(a,p,line,dot)=>{
    // Tilted bond lattice, with a guaranteed wet channel through the sample.
    const rows=15+a.rand(4), wet=new Map(), bonds=[], pos=(x,r)=>wet.get(x+','+r);
    let vein=0, prior=[0,0]; wet.set('0,0',prior);
    for(let r=1;r<=rows;r++) {
      const bank=p.x+2*vein;
      vein+=bank<14?1:bank>=a.W-14?-1:a.rand(2)?1:-1;
      const width=Math.min(r,2+Math.ceil(5*Math.sin(Math.PI*r/(rows+3))));
      for(let x=vein-width;x<=vein+width;x++) {
        if((x-r)%2) continue;
        const pt=[2*x+a.rand(3)-1,3*r+a.rand(3)-1]; wet.set(x+','+r,pt);
        for(const dx of [-1,1]){const from=pos(x+dx,r-1);
          if(from&&(a.rand(100)<57||(x===vein&&from===prior))) bonds.push([from,pt]);}
      } prior=pos(vein,r);
    }
    // Growth's root flood selects the reachable pores; no orphan islands.
    const degree=new Map(); for(const edge of bonds) for(const v of edge) degree.set(v,(degree.get(v)||0)+1);
    for(const [u,v] of bonds){if(degree.get(v)===1) dot(...v,'BLOOM');
      line(u,v,degree.get(u)>=3?'FUNGUS':'CORAL');}
  });
})();
