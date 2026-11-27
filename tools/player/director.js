// No load-order dependency: the registry and game API are read at gesture time.
(() => {
  const vibe={energy:.35,weird:.35}, live=[], last=new Map(), recent=[];
  const unit=x=>Math.max(0,Math.min(1,x)), elapsed=x=>Number.isFinite(x)?Math.max(0,x):0;
  const api=()=>typeof PlayerAPI==='undefined'?null:PlayerAPI;
  const cell=(x,n)=>Math.min(n-1,Math.max(0,Math.round(x)));
  let now=0, idleAt=0, hand=null;
  const noop=()=>{};
  const hooks={onEvent:noop,onCharge:noop,onEnd:noop};
  function notify(key,...args){try{hooks[key]?.(...args);}catch(e){console.warn('Player hook:',key,e);}}
  function gap(x,range=[0,1]){return Math.max(0,range[0]-x,x-range[1]);}
  function finish(run){
    try{run.def.end?.(run.ev,run.api);}catch(e){console.warn('Player end:',run.ev.id,e);}
    live.splice(live.indexOf(run),1);notify('onEnd',run.ev);
  }
  function fire(type,path,dir,power,muse=false){
    const a=api();if(!a||live.length>=3||typeof SHOWCASE_EVENTS==='undefined')return;
    let total=0,def;
    for(const d of SHOWCASE_EVENTS){
      if(!d||!d.id||(d.trigger!==type&&d.trigger!=='any')||live.some(r=>r.ev.id===d.id))continue;
      if(now-(last.get(d.id)??-Infinity)<(d.cooldown||0))continue;
      if(muse&&(d.energy?.[0]??0)>.25)continue;
      const energy=muse ? .12 : vibe.energy;
      const distance=gap(energy,d.energy)**2+gap(vibe.weird,d.weird)**2;
      const repeat=recent.indexOf(d.id);
      const weight=Math.exp(-8*distance)*(repeat<0?1:[.08,.25,.5][repeat]);
      total+=weight;if(Math.random()*total<weight)def=d;
    }
    if(!def)return;
    const ev={id:def.id,name:def.name,glyph:def.glyph,blurb:def.blurb,trigger:type,duration:def.duration??12,
      ...path[0],path,dir,power,vibe,t:0,s:{},muse};
    const run={def,ev,api:a};live.push(run);idleAt=now;last.set(def.id,now);
    recent.unshift(def.id);recent.length=Math.min(3,recent.length);
    try{def.start?.(ev,a);}catch(e){console.warn('Player start:',ev.id,e);finish(run);return;}
    notify('onEvent',ev);
  }
  const charge=h=>unit(Math.max(h.held,(h.time-h.start)/1000)/1.5);
  const player={vibe,hooks,muse:true,
    setVibe(e,w){if(Number.isFinite(e))vibe.energy=unit(e);if(Number.isFinite(w))vibe.weird=unit(w);},
    active:()=>live.map(r=>r.ev),
    cancel(){if(hand){const p=hand.path[0];hand=null;notify('onCharge',0,p.x,p.y);}},
    pointer(type,gx,gy,tMs){
      const a=api();if(!a||!Number.isFinite(gx)||!Number.isFinite(gy))return;
      const p={x:cell(gx,a.W),y:cell(gy,a.H)}, time=Number.isFinite(tMs)?tMs:now*1000;
      if(type==='down'){
        hand={path:[p],start:time,time,held:0,length:0,drag:false,moved:false};notify('onCharge',0,p.x,p.y);return;
      }
      const h=hand;if(!h||(type!=='up'&&type!=='move'))return;
      const first=h.path[0],prev=h.path[h.path.length-1];h.time=Math.max(h.time,time);
      const dx=p.x-first.x,dy=p.y-first.y,span=Math.hypot(dx,dy);
      // Ignore tiny tremors around a held cell rather than accumulating jitter as travel.
      if(span>2&&!h.moved){h.moved=true;notify('onCharge',0,p.x,p.y);}
      if(h.moved&&(prev.x!==p.x||prev.y!==p.y)){
        h.length+=Math.hypot(p.x-prev.x,p.y-prev.y);h.path.push(p);
        if(h.length>=(h.drag?60:12)){
          const ux=span?dx:p.x-prev.x,uy=span?dy:p.y-prev.y,len=Math.hypot(ux,uy);
          const speed=h.length/Math.max(.016,(h.time-h.start)/1000);
          fire('drag',h.path,{x:ux/len,y:uy/len},unit(.1+speed/160+h.length/400));
          h.drag=true;h.path=[p];h.start=h.time;h.length=0;
        }
      }
      if(type==='up'){
        hand=null;notify('onCharge',0,p.x,p.y);
        if(!h.drag)fire('click',[first],{x:0,y:-1},h.moved?0:charge(h));
      }
    },
    update(seconds){
      const dt=elapsed(seconds);now+=dt;
      if(hand&&!hand.moved){hand.held+=dt;const p=hand.path[0];notify('onCharge',charge(hand),p.x,p.y);}
      for(const run of live.slice()){
        const {ev,def}=run,step=Math.min(dt,Math.max(0,ev.duration-ev.t));ev.t+=step;
        let keep=false;try{keep=def.tick?.(ev,run.api,step)!==false;}catch(e){console.warn('Player tick:',ev.id,e);}
        if(!keep||ev.t>=ev.duration)finish(run);
      }
      if(player.muse&&!hand&&now-idleAt>=40){
        idleAt=now;const a=api();if(a)fire('click',[{x:a.rand(a.W),y:a.rand(a.H)}],{x:0,y:-1},.12,true);
      }
    }
  };
  (typeof window==='undefined'?globalThis:window).Player=player;
})();
