// node test_events.js <eventfile.js> : runs every event in the file at a few vibes
const {runEvent}=require('./mockapi.js');
require(require('path').resolve(process.argv[2]));
for(const d of SHOWCASE_EVENTS){
  for(const [energy,weird] of [[.1,.1],[.5,.5],[.9,.9]]){
    const r=runEvent(d,{energy,weird,power:.3+energy*.6});
    console.log(d.id.padEnd(22),'e'+energy,'w'+weird,JSON.stringify(r));
  }
}
