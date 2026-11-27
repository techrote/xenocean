(() => {
  // Rasterise into a sparse trellis. Only living cells release neighbouring buds;
  // a blocked bud can't transmit growth across an obstacle or another plant.
  function species(name, seed, every, draw) {
    PLANT_PROGRAMS.push({name, seed, every, maxCells:780, init(p,a) {
      const s=p.s, W=a.W, plan=s.plan=new Map(); s.queue=[]; s.head=s.dry=0;
      const flip=a.rand(2)?1:-1;
      function dot(x,h,m) {
        x=p.x+flip*Math.round(x); const y=p.y-Math.round(h);
        if(x>=0&&x<W&&y>=0&&y<a.H) plan.set(y*W+x,m);
      }
      function line(x,h,u,v,m) {
        const n=Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-h))));
        for(let j=0;j<=n;j++) dot(x+(u-x)*j/n,h+(v-h)*j/n,m);
      }
      draw(dot,line,a.mats,n=>a.rand(n)); s.queue.push(p.y*W+p.x);
    }, step(p,a) {
      const s=p.s,W=a.W; let grew=false;
      for(let i=0;i<3&&s.head<s.queue.length;i++) {
        const k=s.queue[s.head++], x=k%W,y=Math.floor(k/W),m=s.plan.get(k);
        s.plan.delete(k);
        if(!m||!a.put(x,y,Math.abs(m))) continue;
        grew=true;
        for(let v=-1;v<=1;v++) for(let u=-1;u<=1;u++) {
          if(x+u<0||x+u>=W) continue;
          const t=k+v*W+u;
          if(s.plan.has(t)&&s.plan.get(t)>0) { s.plan.set(t,-s.plan.get(t)); s.queue.push(t); }
        }
      }
      s.dry=grew?0:s.dry+1; return s.head<s.queue.length&&s.dry<10;
    }});
  }

  species('peano tide loom','#80cdb1',4,(dot,line,m,r)=>{
    // A ternary Peano traversal: reflect the inner switchback at each tile seam.
    const dx=3+r(2),dy=5+r(2),foot=4+r(3),phase=r(7),pts=[];
    function pos(x,y) {return [x*dx-1.5*y+2*Math.sin((y+phase)*.56),foot+y*dy];}
    for(let i=0;i<3;i++) for(let j=0;j<3;j++) {
      const X=i%2?2-j:j;
      for(let k=0;k<3;k++) for(let l=0;l<3;l++) {
        const x=(i+k)%2?2-l:l,y=X%2?2-k:k;
        pts.push(pos(3*X+x,3*i+y));
      }
    }
    line(0,0,...pts[0],m.STEM);
    for(let i=1;i<pts.length;i++) {
      line(...pts[i-1],...pts[i],Math.floor(i/9)%2?m.TENDRIL:m.VINE);
      if(i%9===4) dot(pts[i][0],pts[i][1]+1,m.POD);
    }
  });

  species('moore lantern','#ffba83',5,(dot,line,m,r)=>{
    // Close a four-lobed Moore path, then stand the hollow lantern on one corner.
    let x=0,y=0,d=0; const nodes=[[x,y]],dx=[1,0,-1,0],dy=[0,1,0,-1];
    const word='LFL+F+LFL'.replace(/L/g,'-RF+LFL+FR-');
    // Last-to-first seam is drawn explicitly below, not along the final heading.
    for(const c of word) {
      if(c==='+') d=(d+1)%4; if(c==='-') d=(d+3)%4;
      if(c==='F') nodes.push([x+=dx[d],y+=dy[d]]);
    }
    const scale=5+r(3),lift=8+r(4),lean=r(3)-1;
    const pts=nodes.map(([u,v])=>[(u-v)*scale+lean*v,(u+v)*scale]);
    const low=pts.reduce((a,b)=>a[1]<b[1]?a:b);
    const ring=pts.map(([u,v])=>[u-low[0],lift+v-low[1]]);
    line(0,0,0,lift,m.REED);
    for(let i=0;i<ring.length;i++) {
      const [u,v]=ring[i];line(u,v,...ring[(i+1)%ring.length],i%4===3?m.CRYSTAL:m.CORAL);
      if(v>lift&&i%3===1){line(u,v,u,v+2,m.CRYSTAL);dot(u,v+3,m.GLOW);}
    }
  });

  species('gosper sporeveil','#cb9fe0',4,(dot,line,m,r)=>{
    // A second-order flowsnake on a hexagonal lattice. Hang dust at the knees.
    let word='A',x=0,y=0,d=0;const raw=[[x,y]],angle=(r(15)-7)*Math.PI/90;
    for(let i=0;i<2;i++) word=word.replace(/[AB]/g,c=>c==='A'?'A-B--B+A++AA+B-':'+A-BB--B-A++A+B');
    const stride=5+r(2);
    for(const c of word){
      if(c==='+') d++; else if(c==='-') d--; else {
        x+=stride*Math.cos(d*Math.PI/3+angle);y+=stride*Math.sin(d*Math.PI/3+angle);
        raw.push([Math.round(x),Math.round(y)]);
      }
    }
    const low=raw.reduce((a,b)=>a[1]<b[1]?a:b),foot=8+r(5),offset=r(5)-2;
    const pts=raw.map(([u,v])=>[u-low[0]+offset,v-low[1]+foot]);
    line(0,0,offset,foot,m.STEM);
    for(let i=1;i<pts.length;i++) line(...pts[i-1],...pts[i],i%7===0?m.STEM:m.TENDRIL);
    for(let i=r(4);i<pts.length;i+=3+r(3)) {
      const [u,v]=pts[i],s=r(2)?1:-1;line(u,v,u+s,v+2,m.TENDRIL);
      dot(u+2*s,v+3,r(4)?m.PETAL:m.GLOW);
    }
  });
})();
