(() => {
  // Plan in root-relative coordinates (positive v is up). During growth only
  // successful placements unlock neighbours; crossings can route around damage.
  function species(name, seed, every, draw) {
    PLANT_PROGRAMS.push({name, seed, every, maxCells:900,
      init(p,a) {
        const plan=new Map(), s=p.s, W=a.W;
        function dot(u,v,m) {
          const x=p.x+Math.round(u), y=p.y-Math.round(v);
          if(x>=0 && x<W && y>=0 && y<a.H) plan.set(y*W+x,m);
        }
        function line(x,y,X,Y,m) {
          const n=Math.max(1,Math.ceil(Math.max(Math.abs(X-x),Math.abs(Y-y))));
          for(let i=0;i<=n;i++) dot(x+(X-x)*i/n,y+(Y-y)*i/n,m);
        }
        const side=p.x<22 ? 1 : W-p.x<22 ? -1 : a.rand(2)*2-1;
        draw(a,side,line,dot);
        s.q=[]; s.head=s.stall=0;
        s.offer=k=>{if(plan.has(k)){s.q.push([k,plan.get(k)]);plan.delete(k);}};
        s.offer(p.y*W+p.x);
      },
      step(p,a) {
        const s=p.s; let grown=0;
        for(let i=0;i<3 && s.head<s.q.length;i++) {
          const [k,m]=s.q[s.head++], x=k%a.W, y=Math.floor(k/a.W);
          if(!a.put(x,y,m)) continue;
          grown++;
          for(let j=-1;j<=1;j++) for(let h=-1;h<=1;h++)
            if(x+h>=0 && x+h<a.W) s.offer(k+j*a.W+h);
        }
        s.stall=grown?0:s.stall+1;
        return s.head<s.q.length && s.stall<10;
      }
    });
  }

  species('Dragonfold kelp','#47bd9e',4,(a,side,line,dot)=>{
    const m=a.mats, h=32+a.rand(5), foot=16+a.rand(2), lean=side*(3+a.rand(6));
    let leaf=a.rand(19);
    line(0,0,0,foot,m.STEM);
    function fold(x,y,X,Y,sign,d) {
      if(!d) {
        line(x,y,X,Y,leaf%16<4?m.TENDRIL:m.VINE);
        if(leaf++%19===0) dot((x+X)/2,(y+Y)/2,m.GLOW);
        return;
      }
      const u=(x+X+sign*(Y-y))/2, v=(y+Y-sign*(X-x))/2;
      fold(x,y,u,v,side,d-1); fold(u,v,X,Y,-side,d-1);
    }
    fold(0,foot,lean,foot+h,side,7); dot(lean,foot+h,m.GLOW);
  });

  species('Lévy lyrebloom','#ef939e',5,(a,side,line,dot)=>{
    const m=a.mats, h=17+a.rand(4);
    // A one-sided Koch rib carries two opposed, unequal Lévy C croziers.
    function rib(x,y,X,Y,d) {
      if(!d){line(x,y,X,Y,m.REED);return;}
      const u=(X-x)/3,v=(Y-y)/3,b=x+1.5*u+side*.866*v,c=y+1.5*v-side*.866*u;
      rib(x,y,x+u,y+v,d-1);rib(x+u,y+v,b,c,d-1);
      rib(b,c,x+2*u,y+2*v,d-1);rib(x+2*u,y+2*v,X,Y,d-1);
    }
    rib(0,0,0,h,2);
    for(const hand of [side,-side]) {
      const top=h+19+a.rand(6)+(hand===side?5:0), tip=hand*(4+a.rand(4));
      let seg=0;
      function curl(x,y,X,Y,d) {
        if(!d){line(x,y,X,Y,seg++%8<2?m.TENDRIL:m.CORAL);return;}
        const u=(x+X+hand*(Y-y))/2,v=(y+Y-hand*(X-x))/2;
        curl(x,y,u,v,d-1);curl(u,v,X,Y,d-1);
      }
      curl(0,h,tip,top,5); dot(tip,top,m.PETAL);
      line(tip,top,tip-hand,top+1,m.PETAL);
    }
  });

  species('Gasket chalice','#aca3ff',5,(a,side,line,dot)=>{
    const m=a.mats,r=25+a.rand(7),h=37+a.rand(7),foot=5+a.rand(4), tilt=side*(3+a.rand(5));
    line(0,0,tilt,foot,m.STEM);
    // Only ink the three surviving corner triangles. Each missing middle
    // triangle stays empty at every scale, including the open central window.
    function lace(x,y,span,rise,skew,d) {
      if(!d){
        const l=x+skew-span,rr=x+skew+span,t=y+rise;
        line(x,y,l,t,m.VINE); line(x,y,rr,t,m.VINE); line(l,t,rr,t,m.CRYSTAL);
        return;
      }
      const b=span/2,k=skew/2,v=rise/2;
      lace(x,y,b,v,k,d-1);lace(x+k-b,y+v,b,v,k,d-1);lace(x+k+b,y+v,b,v,k,d-1);
      if(d>=2) dot(x+k+side*b,y+v,m.GLOW);
    }
    lace(tilt,foot,r,h,tilt,3);
  });
})();
