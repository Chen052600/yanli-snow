import {Vector3,Box3} from 'three';

export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const damp=(v,end,rate,dt)=>end+(v-end)*Math.exp(-rate*dt);
export function rng(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
export function surface(p,x,z){
  if(p.grade?.top)return p.grade.top(x,z);
  return p.y+p.h*.5+(p.grade?p.grade.x*(x-p.x)+p.grade.z*(z-p.z):0);
}
import {sites,bounds} from './places.js';
const key=(x,z)=>x*1000+z, cell=x=>Math.floor(x/10);
export function incline(p,sx,sz){
  p.grade={x:sx,z:sz};
  const margin=(Math.abs(sx)*p.w+Math.abs(sz)*p.d)*.5;
  p.bounds.max.y+=margin;p.bounds.min.y-=margin;
  return p;
}
function footHeight(b,p){
  const {min,max}=b.bounds;
  return surface(b,clamp(p.x,min.x,max.x),clamp(p.z,min.z,max.z));
}
export class World{
  constructor(){
    this.parts=[]; this.cells=new Map(); this.tick=0; 
    this.groups=[]; this.time=0; 
  }
  add(x,y,z,w,h,d,type='wall',color=0xdd795c,solid=true){
    const part={
      type,color,solid,x,y,z,w,h,d,stamp:0,
      bounds:new Box3(new Vector3(x-w/2,y-h/2,z-d/2),new Vector3(x+w/2,y+h/2,z+d/2)),
      rests(){return this;}
    };
    this.parts.push(part);
    for(let i=cell(x-w/2);i<=cell(x+w/2);i++)
      for(let j=cell(z-d/2);j<=cell(z+d/2);j++){
        const k=key(i,j);
        if(!this.cells.has(k))this.cells.set(k,[]);
        this.cells.get(k).push(part);
      }
    return part;
  }
  structure(bases,parts,name=''){
    this.groups.push({bases,parts,name});
  }
  visit(x1,z1,x2,z2,fn){
    const tag=++this.tick;
    for(let i=cell(x1);i<=cell(x2);i++)for(let j=cell(z1);j<=cell(z2);j++){
      const arr=this.cells.get(key(i,j)); if(!arr)continue;
      for(const p of arr)if(p.stamp!==tag){p.stamp=tag;fn(p);}
    }
  }
}
const radius=.39, height=1.87;
export class Actor{
  constructor(){this.position=new Vector3();this.v=new Vector3();this.spawn(0);}
  spawn(n){
    const s=sites[n];this.position.set(s.x,0,s.z);this.yaw=s.yaw;this.pitch=.035;
    this.v.set(0,0,0);this.ride=null;this.onGround=true;this.walk=0;this.stride=0;
  }
  jump(){
    if(!this.onGround)return;
    this.v.y=5.65;this.onGround=false;
  }
  walkStep(world,dt,side,forward,fast){
    const p=this.position, v=this.v, c=Math.cos(this.yaw),s=Math.sin(this.yaw);
    const scale=(fast?8.6:3.85)/Math.max(1,Math.hypot(side,forward));
    const accel=this.onGround?18:7;
    v.x=damp(v.x,(side*c-forward*s)*scale,accel,dt);
    v.z=damp(v.z,(-side*s-forward*c)*scale,accel,dt);
    v.y=Math.max(-32,v.y-23*dt);
    const belt=this.ride&&this.onGround?this.ride.transport:0;
    this.ride=null;
    // Resolve each axis independently so a glancing hit slides along walls.
    for(const axis of ['x','z']){
      const other=axis==='x'?'z':'x', before=p[axis];
      p[axis]=clamp(before+(v[axis]+(axis==='x'?belt:0))*dt,axis==='x'?bounds.west:bounds.north,axis==='x'?bounds.east:bounds.south);
      world.visit(p.x-radius,p.z-radius,p.x+radius,p.z+radius,b=>{
        if(!b.solid)return;
        const {min,max}=b.bounds;
        const top=b.grade?footHeight(b,p):max.y;
        const bottom=b.grade?top-b.h:min.y;
        if(p.y>=top-(b.grade&&this.onGround?.24:.001)||p.y+height<=bottom+.001||p[other]<=min[other]-radius+.0001||
          p[other]>=max[other]+radius-.0001||p[axis]<=min[axis]-radius||p[axis]>=max[axis]+radius)return;
        if(b.stair&&this.onGround&&v.y<=0&&top-p.y<=.224){p.y=top;return;}
        if(before<=min[axis]-radius+.001)p[axis]=min[axis]-radius;
        else if(before>=max[axis]+radius-.001)p[axis]=max[axis]+radius;
      });
    }
    const old=p.y,walking=this.onGround;p.y+=v.y*dt;this.onGround=false;
    world.visit(p.x-radius,p.z-radius,p.x+radius,p.z+radius,b=>{
      if(!b.solid)return;
      const {min,max}=b.bounds;
      if(p.x<=min.x-radius+.0001||p.x>=max.x+radius-.0001||
        p.z<=min.z-radius+.0001||p.z>=max.z+radius-.0001)return;
      const top=b.grade?footHeight(b,p):max.y;
      const bottom=b.grade?top-b.h:min.y;
      if(b.transport&&walking&&v.y<=0&&Math.abs(old-top)<.22&&p.z>min.z&&p.z<max.z)this.ride=b;
      const tolerance=walking&&(b.grade||b.stair)?.24:.001;
      if(old>=top-tolerance&&p.y<=top+(this.onGround?0:tolerance)&&v.y<=0){
        p.y=top;v.y=0;this.onGround=true;
      }else if(old+height<=bottom+.001&&p.y+height>=bottom){p.y=bottom-height;v.y=0;}
    });
    if(p.y<=0){p.y=0;v.y=0;this.onGround=true;}
    const speed=Math.hypot(v.x,v.z);
    this.walk=damp(this.walk,Math.min(1,speed/4),14,dt);
    this.stride+=Math.min(11.7,speed*1.83)*dt;
  }
}
