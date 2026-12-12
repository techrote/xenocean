// Browser-evaluable diagnostics for the native dense population fixture.
// This optional observer wraps only the documented organism extension point.
// Install it in a separate diagnostic run, never in a frame-time benchmark:
// the independent visibility audit deliberately scans the small test cast.
export function installDenseOrganismObserver({visibilityEvery=5}={}) {
  const X=globalThis.XO,O=X?.ENV.modules.organisms;
  if(!O)throw Error('Living organism API is unavailable');
  globalThis.__livingDenseObservation?.restore();
  const original=O.steer,rows=new Map(),start=X.ENV.simTime;
  const hard=new Set([X.T.SOIL,X.T.SAND,X.T.ROCK,X.T.SEED]);
  let calls=0,invalid=0,audits=0,visibilityMs=0;
  function visibleCompatible(c,p) {
    const ax=Math.floor(c.x),ay=Math.floor(c.y),a=ax+ay*X.W;
    let count=0,mixed=0,nearest=Infinity;
    for(const o of X.crActors) {
      if(o===c||o.dead||o.fade)continue;
      const dx=o.x-c.x,dy=o.y-c.y,d=Math.hypot(dx,dy);
      if(d>42)continue;
      const q=O.profileFor(o.s);if(!q)continue;
      const affinity=o.s===c.s||q.family===p.family||p.role==='school'&&q.role==='filter'||p.role==='filter'&&q.role==='school';
      const spacing=Math.max(4,Math.min(18,(c.s.w+o.s.w)*.29+(c.s.h+o.s.h)*.10));
      if(!affinity||d<=spacing*.7)continue;
      const bx=Math.floor(o.x),by=Math.floor(o.y),b=bx+by*X.W;
      // A conservative, independent audit: only same-region visible actors.
      // It does not claim to expose the production sampler's identity list.
      if(ax<0||ay<0||bx<0||by<0||ax>=X.W||bx>=X.W||ay>=X.H||by>=X.H||X.envProt[b]||X.envRegion[a]!==X.envRegion[b])continue;
      const steps=Math.ceil(Math.max(Math.abs(bx-ax),Math.abs(by-ay)));
      let clear=true;
      for(let k=1;k<steps;k++) {
        const i=Math.round(ax+(bx-ax)*k/steps)+Math.round(ay+(by-ay)*k/steps)*X.W;
        if(hard.has(X.world[i])){clear=false;break;}
      }
      if(!clear)continue;
      count++;if(o.s!==c.s)mixed++;nearest=Math.min(nearest,d);
    }
    return {count,mixed,nearest:Number.isFinite(nearest)?nearest:null};
  }
  O.steer=function(c,...args) {
    const before=c.living?.decision||0;
    const result=original.call(this,c,...args);calls++;
    const l=c.living;if(!l||l.decision===before)return result;
    if(!Number.isFinite(c.x+c.y+c.vx+c.vy+l.alarm+l.effort)){invalid++;return result;}
    let r=rows.get(l.id);
    if(!r) {
      const p=O.profileFor(c.s);
      r={id:l.id,species:c.s.id,role:p.role,family:p.family,first:X.ENV.simTime,last:X.ENV.simTime,firstX:c.x,firstY:c.y,
        lastX:c.x,lastY:c.y,path:0,decisions:0,maxGap:0,modes:{},modeChanges:0,lastMode:l.mode,
        neighbourDecisions:0,mixedDecisions:0,neighbourSum:0,peakNeighbours:0,
        flowResponses:0,alarmSum:0,alarmPeak:0,highAlarmDecisions:0,effortSum:0,
        visibleAudits:0,eligibleAudits:0,eligibleMisses:0,eligibleMissStreak:0,maxEligibleMissStreak:0,
        peakVisible:0,peakVisibleMixed:0,nearestVisible:null};
      rows.set(l.id,r);
    }
    const gap=X.ENV.simTime-r.last;
    r.maxGap=Math.max(r.maxGap,gap);r.last=X.ENV.simTime;
    r.path+=Math.hypot(c.x-r.lastX,c.y-r.lastY);r.lastX=c.x;r.lastY=c.y;r.decisions++;
    r.modes[l.mode]=(r.modes[l.mode]||0)+1;
    if(l.mode!==r.lastMode){r.modeChanges++;r.lastMode=l.mode;}
    r.neighbourSum+=l.neighbours;r.peakNeighbours=Math.max(r.peakNeighbours,l.neighbours);
    if(l.neighbours)r.neighbourDecisions++;
    if(l.mixed)r.mixedDecisions++;
    if(Math.hypot(l.flowU,l.flowV)>.02)r.flowResponses++;
    r.alarmSum+=l.alarm;r.alarmPeak=Math.max(r.alarmPeak,l.alarm);
    if(l.alarm>.36)r.highAlarmDecisions++;
    r.effortSum+=l.effort;
    if(O.config.social&&r.decisions%Math.max(1,visibilityEvery)===0) {
      const t=performance.now(),v=visibleCompatible(c,O.profileFor(c.s));
      visibilityMs+=performance.now()-t;audits++;r.visibleAudits++;
      r.peakVisible=Math.max(r.peakVisible,v.count);r.peakVisibleMixed=Math.max(r.peakVisibleMixed,v.mixed);
      if(v.nearest!==null)r.nearestVisible=r.nearestVisible===null?v.nearest:Math.min(r.nearestVisible,v.nearest);
      if(v.count) {
        r.eligibleAudits++;
        if(!l.neighbours){r.eligibleMisses++;r.eligibleMissStreak++;r.maxEligibleMissStreak=Math.max(r.maxEligibleMissStreak,r.eligibleMissStreak);}
        else r.eligibleMissStreak=0;
      } else r.eligibleMissStreak=0;
    }
    return result;
  };
  const restore=()=>{O.steer=original;};
  globalThis.__livingDenseObservation={restore,finish(){
    restore();const end=X.ENV.simTime,actors=[];
    for(const r of rows.values())actors.push({...r,
      displacement:Math.hypot(r.lastX-r.firstX,r.lastY-r.firstY),
      decisionsPerSecond:Math.max(0,r.decisions-1)/Math.max(.1,r.last-r.first),
      meanNeighbours:r.neighbourSum/Math.max(1,r.decisions),meanAlarm:r.alarmSum/Math.max(1,r.decisions),
      meanEffort:r.effortSum/Math.max(1,r.decisions),highAlarmFraction:r.highAlarmDecisions/Math.max(1,r.decisions)});
    const species={},activities={},families={};
    for(const c of X.crActors) {
      if(c.dead||c.fade||!c.living)continue;
      const p=O.profileFor(c.s),l=c.living,speed=Math.hypot(c.vx,c.vy);
      const s=species[c.s.id]??={count:0,meanX:0,meanY:0,meanAlarm:0,meanEffort:0};
      s.count++;s.meanX+=c.x/X.W;s.meanY+=c.y/X.H;s.meanAlarm+=l.alarm;s.meanEffort+=l.effort;
      activities[l.mode]=(activities[l.mode]||0)+1;
      const f=families[p.family]??={count:0,moving:0,ux:0,uy:0,polarisation:0};f.count++;
      if(speed>.01){f.moving++;f.ux+=c.vx/speed;f.uy+=c.vy/speed;}
    }
    for(const s of Object.values(species))for(const k of ['meanX','meanY','meanAlarm','meanEffort'])s[k]/=s.count;
    for(const f of Object.values(families))f.polarisation=Math.hypot(f.ux,f.uy)/Math.max(1,f.moving);
    const rates=actors.filter(r=>r.last-r.first>1).map(r=>r.decisionsPerSecond).sort((a,b)=>a-b);
    const summary={observedActors:actors.length,invalid,calls,audits,visibilityMs,
      decisionsMin:Math.min(...actors.map(r=>r.decisions)),decisionsMax:Math.max(...actors.map(r=>r.decisions)),
      decisionHzMin:rates[0]??0,decisionHzMedian:rates[Math.floor(rates.length/2)]??0,decisionHzMax:rates.at(-1)??0,
      actorsWithSocialExposure:actors.filter(r=>r.neighbourDecisions>0).length,
      actorsWithMixedExposure:actors.filter(r=>r.mixedDecisions>0).length,
      repeatedlyEligibleButNeverObserved:actors.filter(r=>r.eligibleAudits>=4&&r.neighbourDecisions===0).map(r=>({id:r.id,species:r.species,audits:r.eligibleAudits,peakVisible:r.peakVisible})),
      persistentHighAlarm:actors.filter(r=>r.highAlarmFraction>.7).map(r=>({id:r.id,species:r.species,fraction:r.highAlarmFraction})),
      meanPath:actors.reduce((v,r)=>v+r.path,0)/Math.max(1,actors.length),
      meanDisplacement:actors.reduce((v,r)=>v+r.displacement,0)/Math.max(1,actors.length),
      maxDecisionGap:Math.max(0,...actors.map(r=>r.maxGap)),
      peakCandidates:O.snapshot().peakCandidates};
    return {label:'Separately observed native behavior; visibility audit overhead excludes this run from performance comparisons',
      note:'Visibility audit is a conservative same-region geometric opportunity check, not a list of production-sampled identities. A single missed sample is expected under the bounded rotating budget.',
      start,end,seconds:end-start,summary,species,activities,families,actors};
  }};
  return {installed:true,start,visibilityEvery};
}

export function finishDenseOrganismObserver() {
  if(!globalThis.__livingDenseObservation)throw Error('Dense observer was not installed');
  const result=globalThis.__livingDenseObservation.finish();
  delete globalThis.__livingDenseObservation;
  return result;
}
