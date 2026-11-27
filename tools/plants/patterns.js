(() => {
  // Sketch in root-relative coordinates (positive height), then grow only
  // through successful placements. Obstacles can prune a limb, not detach it.
  function register(name, seed, every, sketch) {
    PLANT_PROGRAMS.push({name, seed, every, maxCells:1200,
      init(p,a) {
        const ink=new Map(), q=[], W=a.W;
        const dot=(x,h,m)=>{
          x=p.x+Math.round(x); const y=p.y-Math.round(h);
          if(x>=0 && x<W && y>=0 && y<a.H) ink.set(y*W+x,m);
        };
        const line=(x,h,X,H,m)=>{
          const n=Math.max(1,Math.ceil(Math.max(Math.abs(X-x),Math.abs(H-h))));
          for(let i=0;i<=n;i++) dot(x+(X-x)*i/n,h+(H-h)*i/n,m);
        };
        sketch(dot,line,a.mats,n=>a.rand(n));
        function take(k){ if(ink.has(k)){q.push(k,ink.get(k)); ink.delete(k);} }
        take(p.y*W+p.x);
        Object.assign(p.s,{q,take,i:0,idle:0});
      },
      step(p,a){
        const s=p.s, W=a.W; let grown=0;
        for(let n=0;n<4 && s.i<s.q.length;n++){
          const k=s.q[s.i++], m=s.q[s.i++], x=k%W,y=Math.floor(k/W);
          if(!a.put(x,y,m)) continue;
          grown++;
          for(let j=-1;j<=1;j++) for(let i=-1;i<=1;i++)
            if(x+i>=0 && x+i<W) s.take(k+j*W+i);
        }
        s.idle=grown?0:s.idle+1;
        return s.i<s.q.length && s.idle<10;
      }
    });
  }

  register('Beacon ladder','#d1ab56',5,(dot,line,m,r)=>{
    const w=5+r(3), gap=5+r(3), levels=gap===7?6:6+r(2), sign=r(2)?1:-1;
    let l=0,b=0,h=0;
    for(let j=0;j<=levels;j++){
      const H=4+j*gap, mid=sign*Math.floor(j/2), L=mid-w,R=mid+w;
      line(l,h,L,H,m.REED); line(b,h,R,H,m.REED);
      line(L,H,R,H,m.VINE);
      const dir=(j%2?1:-1)*sign, x=dir>0?R:L;
      line(x,H,x+dir*3,H+2,m.REED); dot(x+dir*3,H+2,m.GLOW);
      l=L;b=R;h=H;
    }
    const tip=(l+b)/2; line(l,h,tip,h+w,m.REED); line(b,h,tip,h+w,m.REED);
    dot(tip,h+w,m.GLOW);
  });

  register('Heliac pinwheel','#ec8d75',5,(dot,line,m,r)=>{
    const R=16+r(5), count=66+r(18), twist=r(2)?1:-1, phase=r(628)/100;
    const cx=r(11)-5, ch=R+14+r(4), pts=[];
    line(0,0,0,7,m.STEM); line(0,7,cx,ch,m.STEM);
    // Equal-area seeds; a Fibonacci index stride links neighboring seeds
    // along one family of parastichies without filling the disk.
    for(let i=0;i<count;i++){
      const t=phase+twist*i*2.39996323, d=R*Math.sqrt((i+.5)/count);
      const x=Math.round(cx+d*Math.cos(t)), h=Math.round(ch+d*Math.sin(t));
      const prev=i>=13?pts[i-13]:i>=5?pts[i-5]:[cx,ch];
      line(...prev,x,h,m.TENDRIL); pts.push([x,h]);
    }
    pts.forEach(([x,h],i)=>dot(x,h,i%8===0?m.GLOW:m.CRYSTAL));
  });

  register('Quill candelabra','#a7cd9b',6,(dot,line,m,r)=>{
    // Parametric rewriting: each shoot produces two unequal daughters;
    // the continuation bends back while lateral quills open outward.
    const mirror=r(2)?1:-1, angle=.55+r(18)/100;
    function shoot(x,h,t,len,d,side){
      const X=x+Math.sin(t)*len,H=h+Math.cos(t)*len;
      line(x,h,X,H,d>=4?m.STEM:d>=2?m.VINE:m.TENDRIL);
      if(!d){dot(X,H,m.PETAL);return;}
      shoot(X,H,t*.89-side*.32,len*.8,d-1,-side);
      shoot(X,H,t*.94+side*(angle+r(19)/100),len*.73,d-1,side);
    }
    shoot(0,0,.1*mirror,13+r(3),5,mirror);
  });

  register('Lozenge lantern','#81bbcb',5,(dot,line,m,r)=>{
    const d=4+r(3), neck=3+r(4), sign=r(2)?1:-1, rows=6+r(2);
    line(0,0,0,neck,m.STEM);
    let n=0,c=0;
    for(let j=0;j<rows;j++){
      const N=Math.min(j+1,rows-j-1,3), C=c+(N===n?sign*d:0), h=neck+j*d;
      for(let u=-n;u<=n;u+=2) for(const s of [-1,1]){
        const x=c+u*d,X=x+s*d;
        if(Math.abs(X-C)>N*d) continue;
        line(x,h,X,h+d,s===sign?m.REED:m.VINE);
      }
      n=N;c=C;
    }
    for(let j=1;j<=rows;j++){
      const N=Math.min(j,rows-j,3), shift=sign*d*Math.min(Math.max(j-3,0),rows-6);
      dot(shift+N*d*(j%2?1:-1),neck+j*d,j===rows?m.BLOOM:m.CRYSTAL);
    }
  });

  register('Tidal aster','#c18ddd',5,(dot,line,m,r)=>{
    const arms=13+r(5), R=17+r(5), cx=r(9)-4,ch=R+7+r(5);
    const phase=r(628)/100, curl=(r(2)?1:-1)*(.24+r(22)/100);
    line(0,0,cx,ch,m.STEM);
    for(let j=0;j<arms;j++){
      const len=R+(j%2?2:-3)+r(3); let x=cx,h=ch;
      for(let k=1;k<=len;k++){
        const t=phase+j*2*Math.PI/arms+curl*(k/len)**2;
        const X=cx+k*Math.cos(t),H=ch+k*Math.sin(t);
        line(x,h,X,H,j%2?m.CORAL:m.TENDRIL); x=X;h=H;
      }
      dot(x,h,m.PETAL);
    }
  });
})();
