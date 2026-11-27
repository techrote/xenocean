# Player mode contract (xenocean)

Goal: a beautiful "player interactions" UX. The existing menu bar (#bar, with MATTER/GENOME/LAB/PARAMS/... menus) is hidden behind a "LAB" button. The player only CLICKS and DRAGS on the tank and nudges one or two "vibe" controls; the game answers with whole micro-showcase events (5-25 s each) instead of raw actions like "paint water".
Vibe parameters (both 0..1): `energy` (0 calm/serene ... 1 frenzied/stormy) and `weird` (0 organic/natural ... 1 geometric/alien/glitchy).
Gestures: click = invoke an event at that point; drag = a gesture event along the path (direction/speed = power); press-and-hold = charge (power rises 0..1 over ~1.5 s, released click fires with that power).

You work in C:\temp\player\ on ONE module file; do NOT edit C:\temp\xenocean.html (the lead integrates). Plain JS, no imports, no DOM except the UI module. Concise code. Test in Node with `node C:\temp\player\<file>.js` where meaningful (use mockapi.js); do not run a browser. Reply with <=12 lines: file, what it contains, exported names.

## Showcase event (modules from event authors)
```js
SHOWCASE_EVENTS.push({
  id:'garden-bloom', name:'Garden Bloom', glyph:'✿',        // glyph: a single unicode char for the UI
  blurb:'one line shown in the event card',
  trigger:'click',            // 'click' | 'drag' | 'any'   (hold-charged click counts as 'click' with higher ev.power)
  energy:[0,.6], weird:[0,1], // affinity windows; director favours events whose windows contain the current vibe
  cooldown:20,                // seconds before it can fire again
  duration:12,                // nominal seconds (tick may end earlier by returning false)
  start(ev,api){ ev.s={}; ... },
  tick(ev,api,dt){ ...; return true /*keep going*/ or false /*finished*/ },
  end(ev,api){ /* optional cleanup */ }
});
```
`ev`: `{x,y}` grid cell of the click / drag start, `path` array of `{x,y}` grid cells (drag; for click just [{x,y}]), `dir` unit `{x,y}` (drag direction, or {x:0,y:-1}), `power` 0..1 (hold charge or drag speed/length), `vibe` `{energy,weird}` (live object; read it every tick), `t` seconds elapsed, `s` your private state object.
Scale effort by vibe and power: energy sets rate/intensity/size, weird picks alien/geometric variants (curve plants, glitchy themes) vs organic ones.

## api (adapter provided by the lead; use only these)
`api.W, api.H` grid size (y down). `api.rand(n)` int [0,n), `api.rnd()` float [0,1).
`api.ground(x)` y of the topmost empty cell above the seafloor at column x. `api.get(x,y)` material id (0 empty,1 soil,2 sand,3 water(coolant),4 seed,5 stem,6 frond,7 bloom,8 rock,9 vine,10 glow,11 fungus,12 cactus,13 reed,14 crystal,15 petal,16 pod,17 coral,18 tendril,19 lily,20 thorn).
`api.toast(text)` short on-screen message (use sparingly, <= 1 per event).
Flora: `api.genes` = `{classic:[0..11], curve:[ids], vine:[ids], pattern:[ids], all:[ids]}` (curve = space-filling curve plants, vine = directional vines, pattern = patterned plants); `api.plant(x,y,gene)` grow a plant now at/above ground column x (y ignored if ground); `api.seed(x,y,gene)` drop a seed.
Matter: `api.water(x,y,r,amount=1)` coolant disc (amount 0..1 fill density); `api.soil(x,y,r)`; `api.erase(x,y,r)`.
Forces: `api.blow(x,y,dx,dy,power=1)` wind pulse; `api.vortex(x,y,r,strength)` spinning wind pulse (call each tick to sustain); `api.sun(x,y,r,amount=1)` photon paint (speeds growth).
Life: `api.critter(x,y,speciesId|null)` spawn one creature (null = weighted pick); `api.species` = array of `{id,role}` with role in shoal|hunter|graze|dig|drift|other; `api.era(index|'next')` jump the ecosystem era; `api.fire(x,y)` ignite a small underwater fire at a plant cell near (x,y).
Look: `api.plasmaTheme(i,sec)` / `api.pixelTheme(i,sec)` (i 0..7; reverts after sec seconds, 0 = permanent); `api.param(key,value,sec)` temporarily set a game param (reverts after sec): useful keys: plasmaSpeed? (check mockapi list), windCap, currentStrength, growthMul (plant growth speed 1=normal), crSpawn (creature spawn rate), speed (time scale).
`api.glow(x,y,r,color,sec)` a purely visual pulse ring (the UI draws it, no physics). `api.sound`: none.
Anything not listed does not exist.
