// Run with: node tools/test_water_overlay.js
// Lifecycle and input checks against the actual inline overlay code. Real
// shader compilation and pixels are checked separately in a WebGL2 browser.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const html=fs.readFileSync(process.env.XO_APPLICATION||path.join(__dirname,'../xenocean.html'),'utf8');
const start=html.indexOf("const waterCanvas=$('#waterOverlay')");
const end=html.indexOf("\nlet selected=",start);
if(start<0||end<0)throw Error('Water overlay source not found');
const overlay=html.slice(start,end);

// Relay Moth's graphics-panel defaults and ranges, including quality 0.
const settings={
  surfaceFX:[1,0,1,1],waterFX:[1,0,1,1],waterQuality:[3,0,4,1],
  waterStrength:[1.05,0,3.5,.02],waterWaveScale:[1,.2,6,.05],waterWaveSpeed:[.9,0,5,.05],
  shoreFoamStrength:[1.08,0,4,.02],waterRippleStrength:[1.18,0,4,.02],waterRippleBudget:[10,1,12,1],
  waterNormalStrength:[1.34,0,5,.02],waterDetailStrength:[1.12,0,5,.02],
  waterHighlightStrength:[1.42,0,5,.02],waterEdgeStrength:[1.18,0,5,.02],
  waterRefractionStrength:[1.05,0,4,.02]
};
for(const [key,expected] of Object.entries(settings)){
  const pattern=new RegExp("prm\\('Water overlay','"+key+"','[^']+',([^,]+),([^,]+),([^,]+),([^,]+),");
  const match=html.match(pattern);
  assert.ok(match,'Missing Relay Moth control: '+key);
  assert.deepEqual(match.slice(1).map(Number),expected,key+' default/range/step');
}

// These hashes cover the whitespace-normalized WaterField functions from
// Relay Moth Forest's surfacefx.js at f61a49d6ba09d17a4b7b04328a76056a89f84118.
const reference={
  wave:'5ddddcf3d797ce49b57a29cf23bb15eef2fa759bd2da4245a8ca11f2707f59cc',
  ripple:'b745e0d713c9ec4a4850c83780f60018972be9f128c5dd23fe294c2018526047',
  spectrum:'2ba8fbab9e57392eec54925f979c8fb333548ab5ada06926da08eedb85fbcca3'
};
for(const [name,expected] of Object.entries(reference)){
  const begin=overlay.indexOf('void '+name+'('),open=overlay.indexOf('{',begin);
  if(begin<0||open<0)throw Error('Missing reference shader function: '+name);
  let depth=0,end=-1;
  for(let i=open;i<overlay.length;i++){
    if(overlay[i]==='{')depth++;
    else if(overlay[i]==='}'&&--depth===0){end=i+1;break;}
  }
  if(end<0)throw Error('Unbalanced reference shader function: '+name);
  const actual=crypto.createHash('sha256').update(overlay.slice(begin,end).replace(/\s+/g,'')).digest('hex');
  assert.equal(actual,expected,name+' must match Relay Moth WaterField');
}

vm.runInNewContext(`
  let clockMs=1000,notices=0,warnings=0;
  const performance={now:()=>clockMs};
  const window={innerWidth:800,innerHeight:600,devicePixelRatio:2};
  const reduced={matches:false,addEventListener(){}},matchMedia=()=>reduced;
  const document={listeners:{},addEventListener(k,fn){this.listeners[k]=fn}};
  const P={surfaceFX:1,waterFX:1,waterQuality:3,waterStrength:1.05,waterWaveScale:1,
    waterWaveSpeed:.9,shoreFoamStrength:1.08,waterRippleStrength:1.18,waterRippleBudget:10,
    waterNormalStrength:1.34,waterDetailStrength:1.12,waterHighlightStrength:1.42,
    waterEdgeStrength:1.18,waterRefractionStrength:1.05,waterRipples:1,pbrOn:0};
  const pbrVS='vertex',toast=()=>notices++;
  let envAquaticMask=null,envWaterAllowed=true,envPointerTool=null,envPointerOwner=null;
  const W=2,H=2,N=W*H;
  const cvs={width:320,height:240,getBoundingClientRect:()=>({left:40,top:60,width:720,height:480})};
  const pbrCanvas={width:320,height:240,hidden:true};
  const canvas={width:300,height:150,hidden:true,listeners:{},
    addEventListener(k,fn){this.listeners[k]=fn},
    getContext(){return this.noGL?null:gl}};
  const $=()=>canvas;
  const gl={
    VERTEX_SHADER:1,FRAGMENT_SHADER:2,COMPILE_STATUS:3,LINK_STATUS:4,TEXTURE0:5,TEXTURE1:21,
    TEXTURE_2D:6,TEXTURE_MIN_FILTER:7,TEXTURE_MAG_FILTER:8,NEAREST:9,LINEAR:22,RGBA8:23,
    TEXTURE_WRAP_S:10,TEXTURE_WRAP_T:11,CLAMP_TO_EDGE:12,BLEND:13,DITHER:14,
    RGBA:15,UNSIGNED_BYTE:16,UNPACK_FLIP_Y_WEBGL:17,NO_ERROR:0,TRIANGLES:18,
    MAX_VIEWPORT_DIMS:19,MAX_RENDERBUFFER_SIZE:20,MAX_TEXTURE_SIZE:24,TEXTURE2:25,R8:26,RED:27,UNPACK_ALIGNMENT:28,
    uniforms:{},draws:0,images:0,fieldImages:0,updates:0,
    get drawingBufferWidth(){return canvas.width},get drawingBufferHeight(){return canvas.height},
    createProgram(){return {}},createShader(){return {}},createTexture(){return {}},
    shaderSource(){},compileShader(){},getShaderParameter(){return true},attachShader(){},
    deleteShader(){},linkProgram(){},getProgramParameter(){return true},deleteProgram(){},
    deleteTexture(){},activeTexture(unit){this.unit=unit},bindTexture(){},texParameteri(){},useProgram(){},
    getUniformLocation(_p,n){return n},uniform1i(n,v){this.uniforms[n]=v},
    uniform1f(n,v){this.uniforms[n]=v},uniform2f(n,...v){this.uniforms[n]=v},
    uniform4f(n,...v){this.uniforms[n]=v},uniform4fv(n,v){this.uniforms[n]=Array.from(v)},
    uniform3f(n,...v){this.uniforms[n]=v},uniform2fv(n,v){this.uniforms[n]=Array.from(v)},
    uniform1fv(n,v){this.uniforms[n]=Array.from(v)},
    getParameter(k){return k===this.MAX_VIEWPORT_DIMS?[4096,4096]:4096},
    disable(){},viewport(){},pixelStorei(){},getError(){return 0},isContextLost(){return false},
    texImage2D(...args){
      if(this.unit===this.TEXTURE0){this.fieldImages++;this.fieldSize=[args[3],args[4]];this.fieldData=args[args.length-1];}
      else if(this.unit===this.TEXTURE2){this.maskSize=[args[3],args[4]];this.maskData=Array.from(args[args.length-1]);this.maskImages=(this.maskImages||0)+1;}
      else{this.lastSource=args[args.length-1];this.images++}
    },
    texSubImage2D(...args){if(this.unit===this.TEXTURE2){this.maskData=Array.from(args[args.length-1]);this.maskUpdates=(this.maskUpdates||0)+1;}else{this.lastSource=args[args.length-1];this.updates++}},
    drawArrays(){this.draws++}
  };
  const console={warn(){warnings++}};
  ${overlay}

  waterDraw(1000);
  assert.equal(canvas.hidden,false);
  assert.equal(gl.lastSource,cvs);
  assert.deepEqual(gl.uniforms.uTank,[40,60,720,480]);
  assert.deepEqual(gl.fieldSize,[320,240]);
  assert.equal(gl.fieldData[0],255);
  assert.ok(gl.fieldData[1]<255,'viewport border has encoded shoreline');
  assert.equal(gl.fieldData[4*(120*320+160)+1],255,'open water is fully wet');
  assert.ok(canvas.width*canvas.height<=2203000);
  waterDraw(1100);
  assert.equal(gl.images,1);assert.equal(gl.updates,1);assert.equal(gl.draws,2);
  assert.equal(gl.fieldImages,1,'unchanged shoreline texture is cached');
  if (${overlay.includes('uRegionMask')}) {
    assert.equal(gl.uniforms.uRegional,0);
    assert.deepEqual(gl.maskSize,[1,1]);
    envAquaticMask=new Uint8Array([1,0,2,0]);waterDraw(1101);
    assert.equal(gl.uniforms.uRegional,1);assert.deepEqual(gl.maskSize,[2,2]);assert.deepEqual(gl.maskData,[1,0,2,0]);
    envAquaticMask[1]=2;waterDraw(1102);assert.deepEqual(gl.maskData,[1,2,2,0]);assert.equal(gl.maskUpdates,1);
    envAquaticMask=null;waterDraw(1103);assert.equal(gl.uniforms.uRegional,0);
  }
  const controls={
    waterStrength:'uStrength',waterWaveScale:'uWaveScale',waterWaveSpeed:'uWaveSpeed',
    shoreFoamStrength:'uFoamStrength',waterRippleStrength:'uRippleStrength',
    waterNormalStrength:'uNormalStrength',waterDetailStrength:'uDetailStrength',
    waterHighlightStrength:'uHighlightStrength',waterEdgeStrength:'uEdgeStrength',
    waterRefractionStrength:'uRefractionStrength'
  };
  for(const [key,uniform] of Object.entries(controls)){
    P[key]=2.25;waterDraw(1110);assert.equal(gl.uniforms[uniform],2.25,key+' drives its reference uniform');
  }
  P.waterWaveSpeed=.9;
  window.innerWidth=10000;window.innerHeight=10;waterDraw(1150);
  assert.ok(canvas.width<=4096,'extreme aspect ratios respect the GL viewport limit');
  window.innerWidth=800;window.innerHeight=600;waterDraw(1170);
  P.waterWaveSpeed=0;waterDraw(1200);
  assert.equal(gl.uniforms.uWaveSpeed,0);

  const pointer=(x,y,target=cvs)=>({type:'pointerdown',target,button:0,buttons:1,
    isPrimary:true,clientX:x,clientY:y});
  waterPointer(pointer(200,180,{}));assert.equal(waterRipples.length,0);
  if (${overlay.includes('envPointerTool')}) {
    envPointerTool={};waterPointer(pointer(200,180));assert.equal(waterRipples.length,0);envPointerTool=null;
    envWaterAllowed=false;waterPointer(pointer(200,180));assert.equal(waterRipples.length,0);envWaterAllowed=true;
  }
  waterPointer(pointer(200,180));waterDraw(1300);
  assert.equal(gl.uniforms.uRippleCount,1);
  assert.equal(gl.uniforms['uRipplePos[0]'][0],160);
  assert.equal(gl.uniforms['uRipplePos[0]'][1],144);
  assert.equal(gl.uniforms['uRippleRadius[0]'][0],92);
  P.waterRippleBudget=3;
  for(let n=0;n<20;n++)waterPointer(pointer(210+n,180));
  assert.equal(waterRipples.length,3);
  P.waterRippleBudget=12;
  for(let n=0;n<20;n++)waterPointer(pointer(210+n,180));
  assert.equal(waterRipples.length,12,'ripple storage stays bounded');
  P.waterRipples=0;waterDraw(1400);assert.equal(waterRipples.length,0);

  P.waterRipples=1;reduced.matches=true;
  const frozenTime=gl.uniforms.uTime;
  waterPointer(pointer(200,180));waterDraw(1500);waterDraw(1600);
  assert.equal(waterRipples.length,0);assert.equal(gl.uniforms.uTime,frozenTime);
  reduced.matches=false;P.waterWaveSpeed=.9;

  P.waterQuality=4;waterDraw(1650);
  assert.deepEqual(gl.fieldSize,[416,312]);assert.equal(gl.uniforms.uQuality,4);
  P.waterQuality=0;waterDraw(1660);assert.equal(gl.uniforms.uLegacy,1);
  P.waterQuality=3;P.surfaceFX=0;waterDraw(1670);assert.equal(gl.uniforms.uLegacy,1);
  P.surfaceFX=1;waterDraw(1680);assert.equal(gl.uniforms.uLegacy,0);
  P.waterStrength=0;waterDraw(1690);assert.equal(canvas.hidden,false,'zero strength retains reference water');

  P.pbrOn=1;pbrCanvas.hidden=false;waterDraw(1700);
  assert.equal(gl.lastSource,pbrCanvas,'water samples the PBR view when it is visible');
  P.waterFX=0;const draws=gl.draws;waterDraw(1800);
  assert.equal(canvas.hidden,true);assert.equal(gl.draws,draws);

  P.waterFX=1;waterDraw(1900);let prevented=false;
  canvas.listeners.webglcontextlost({preventDefault(){prevented=true}});
  assert.equal(prevented,true);assert.equal(canvas.hidden,true);
  waterDraw(2000);assert.equal(canvas.hidden,true);
  canvas.listeners.webglcontextrestored();waterDraw(2100);
  assert.equal(canvas.hidden,false);

  // An unchanged source upload or draw can fail without throwing a JS exception.
  for(const method of ['texSubImage2D','drawArrays']){
    let fault=0;const original=gl[method],getError=gl.getError;
    gl.getError=()=>{const e=fault;fault=0;return e;};
    gl[method]=function(...args){original.apply(this,args);fault=1285;};
    waterDraw(2150);assert.equal(canvas.hidden,true,method);assert.equal(waterFailed,true,method);
    assert.equal(waterState,null);assert.equal(fault,0);
    const count=gl.draws;waterDraw(2160);assert.equal(gl.draws,count);
    gl[method]=original;gl.getError=getError;
    canvas.listeners.webglcontextrestored();waterDraw(2170);assert.equal(canvas.hidden,false);
  }
  notices=warnings=0;
  // A browser without WebGL2 keeps the ordinary tank visible.
  waterGL=null;waterState=null;waterFailed=false;waterNotified=false;canvas.noGL=true;
  waterDraw(2200);
  assert.equal(canvas.hidden,true);assert.equal(waterFailed,true);
  assert.equal(notices,1);assert.equal(warnings,1);
  waterDraw(2300);assert.equal(notices,1);
`,{assert,Float32Array,Uint8Array,Math},{timeout:10000});

// Presets saved by the earlier local overlay keep working after adopting
// Relay Moth's parameter names; a canonical value wins over an old alias.
const aliasStart=html.indexOf('const PARAM_ALIASES=');
const aliasEnd=html.indexOf('const PARAM_BY_KEY=',aliasStart);
const applyStart=html.indexOf('function applyValues(obj){');
const applyEnd=html.indexOf('function makePlasmaThemeRow(',applyStart);
if(aliasStart<0||aliasEnd<0||applyStart<0||applyEnd<0)throw Error('Preset migration source not found');
vm.runInNewContext(`
  ${html.slice(aliasStart,aliasEnd)}
  const P={waterFX:1,waterWaveScale:1,waterWaveSpeed:.9,waterRefractionStrength:1.05};
  const PARAM_BY_KEY=Object.fromEntries(Object.keys(P).map(k=>[k,{g:'Water overlay'}]));
  const groupLocks={},boundedParam=(_p,v)=>v,refreshRow=()=>{},syncCellDetail=()=>{};
  const buildPalette=()=>{},refreshPlasmaSettings=()=>{},gridKey=()=>false,refreshLocks=()=>{},applyGrid=()=>{};
  const LOOKS={has:()=>false},$=()=>({value:''});
  ${html.slice(applyStart,applyEnd)}
  assert.equal(applyValues({waterOn:0,waterScale:1.5,waterSpeed:.7,waterRefraction:1.4}),4);
  assert.equal(P.waterFX,0);assert.equal(P.waterWaveScale,1.5);
  assert.equal(P.waterWaveSpeed,.7);assert.equal(P.waterRefractionStrength,1.4);
  applyValues({waterScale:1,waterWaveScale:2.5});assert.equal(P.waterWaveScale,2.5);
`,{assert},{timeout:10000});
console.log('Relay Moth WaterField checks passed: reference shader, controls, ripples, quality and fallback.');
