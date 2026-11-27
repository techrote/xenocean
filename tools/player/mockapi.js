// Mock api for Node tests: node -e "require('./mockapi.js')" then use makeApi(). Records calls.
global.SHOWCASE_EVENTS=global.SHOWCASE_EVENTS||[];
function makeApi(W=384,H=240){
  const calls={};const rec=n=>(...a)=>{(calls[n]=calls[n]||[]).push(a);return true;};
  const api={W,H,calls,rand:n=>Math.floor(Math.random()*n),rnd:Math.random,
    ground:x=>H-60,get:(x,y)=>y>=H-59?1:0,
    genes:{classic:[0,1,2,3,4,5,6,7,8,9,10,11],curve:[12,13,14,15,16,17,18,19,20],vine:[21,22,23,24,25],pattern:[26,27,28,29,30],all:Array.from({length:31},(_,i)=>i)},
    species:[{id:'pixelfry',role:'shoal'},{id:'coilviper',role:'hunter'},{id:'mossmunch',role:'graze'},{id:'ionbadger',role:'dig'},{id:'driftjelly',role:'drift'}],
  };
  for(const n of ['toast','plant','seed','water','soil','erase','blow','vortex','sun','critter','era','fire','plasmaTheme','pixelTheme','param','glow'])api[n]=rec(n);
  return api;
}
// Run an event to completion: returns {ticks,calls}
function runEvent(def,{x=192,y=170,power=.7,energy=.5,weird=.5,dir={x:0,y:-1},path,maxSec=40}={}){
  const api=makeApi(),ev={x,y,path:path||[{x,y}],dir,power,vibe:{energy,weird},t:0,s:{}};
  def.start&&def.start(ev,api);let ticks=0,dt=1/30;
  while(ev.t<maxSec){ev.t+=dt;ticks++;if(def.tick(ev,api,dt)===false)break;}
  def.end&&def.end(ev,api);
  return {ticks,seconds:+ev.t.toFixed(1),calls:Object.fromEntries(Object.entries(api.calls).map(([k,v])=>[k,v.length]))};
}
module.exports={makeApi,runEvent};
