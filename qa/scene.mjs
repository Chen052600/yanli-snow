import assert from 'node:assert/strict';
import {Scene} from 'three';
import {World,Actor} from '../src/world.js';
import {campus} from '../src/campus.js';
import {sites,gatePins,buildings,stairs} from '../src/places.js';
import {readFile} from 'node:fs/promises';

const ctx=new Proxy({},{get:(target,key)=>target[key]??(()=>ctx)});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const world=new World(),scene=new Scene(),walker=new Actor();
campus(scene,world);
assert.equal(gatePins.length,4);
assert.ok(sites.length>=80);
assert.ok(buildings.length>=110);
for(const [i,s] of sites.entries()){
  walker.spawn(i);
  const p=walker.position;
  world.visit(p.x-.389,p.z-.389,p.x+.389,p.z+.389,b=>{
    if(!b.solid)return;
    const {min,max}=b.bounds;
    assert.ok(p.x<=min.x-.389||p.x>=max.x+.389||p.z<=min.z-.389||p.z>=max.z+.389||
      min.y>=1.87||max.y<=.01,'Spawn collision at '+s.name);
  });
}
function approach(distance){
  const start=walker.position.clone();
  for(let n=0;n<Math.ceil(90*distance/3.85);n++)walker.walkStep(world,1/90,0,1,false);
  return start.distanceTo(walker.position);
}
for(let i=0;i<gatePins.length;i++){
  walker.spawn(i);
  assert.ok(approach(29)>27,sites[i].name+' blocked');
}
for(const st of stairs){
  walker.spawn(sites.findIndex(s=>s.name===st.b[5]));
  approach(st.length+2);
  assert.ok(walker.position.y>3.92,st.b[5]+' stairs blocked');
}
const html=await readFile('index.html','utf8');
assert.ok(html.includes('3280902005')&&html.includes('云逛燕理'));
assert.ok(!html.replace(/<link rel="icon" href="data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+">/,'').includes('data:image')&&!html.includes('<script src='));
assert.equal(html.replace(/\r\n/g,'\n'),(await readFile('site/dist/index.html','utf8')).replace(/\r\n/g,'\n'));
console.log('OK',sites.length,'destinations,',gatePins.length,'walkable gates,',buildings.length,'buildings,',stairs.length,'stairways');
