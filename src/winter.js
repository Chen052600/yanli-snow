import * as T from 'three';
import {rng} from './world.js';
import {horizonGLSL} from './skyline.js';

// The same roof survey that lights the windows also keeps flakes outside.
// Wrap a volume of world-space points around the camera. Moving forward
// through it gives nearby snow its own parallax without moving the storm.
export function winter(scene,site){
  const random=rng(4209);
  const count=20500,coords=new Float32Array(count*3);
  for(let i=0;i<coords.length;i++)coords[i]=random();
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(coords,3));
  const uniforms={clock:{value:0},pixels:{value:700},tint:{value:new T.Color()},siteHeights:site.uniforms.siteHeights};
  const m=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,depthTest:true,
    vertexShader:horizonGLSL+`
      uniform float clock,pixels;
      varying float opacity;
      void main(){
        vec3 size=vec3(48.,23.,48.);
        float phase=position.z*173.+position.x*26.;
        float k=fract(position.y*62.+phase);
        float t=clock*(.7+.4*k);
        vec3 drift=vec3(.47*t+sin(phase+t*.91)*.39+.56*sin(t*.38),
          -(1.32+.65*k)*t,cos(t*.81+phase)*.54+.15*t);
        vec3 local=mod(position*size+drift-cameraPosition+.5*size,size)-.5*size;
        vec3 p=cameraPosition+local;
        vec2 top=skyline(p.xz);
        float roof=top.g>.74?min(top.r,1.1):top.r;
        float r=length(local);
        opacity=smoothstep(.42,1.86,r)*(1.-smoothstep(12.,24.,r))*
          smoothstep(roof-.03,roof+.26,p.y)*(.43+.52*k);
        vec4 view=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp((.010+.026*k)*pixels/max(.15,-view.z),1.45,13.);
      }`,
    fragmentShader:`
      varying float opacity;
      uniform vec3 tint;
      void main(){
        float r=length(gl_PointCoord-.5);
        float a=(1.-smoothstep(.13,.50,r))*opacity;
        gl_FragColor=vec4(tint,a);
        #include <colorspace_fragment>
      }`
  });
  const flakes=new T.Points(g,m);
  flakes.frustumCulled=false;flakes.renderOrder=12;
  scene.add(flakes);
  const visited=new Set();
  scene.traverse(o=>{
    const mat=o.material;
    if(!mat||visited.has(mat)||!(mat.isMeshLambertMaterial||mat.isMeshPhongMaterial))return;
    visited.add(mat);
    const kind=o.userData.style;
    if(['window','bark','trunk','vent','crown','louvre','flowers','sprig','bud','bush','blades'].includes(kind))return;
    // The centre of a road is cleared. Drifts collect near the edges, and
    // the rough surface shows through more on courts and tended pathways.
    const flat=['asphalt','tile','court','grass'].includes(kind);
    const amounts={asphalt:.46,tile:.65,court:.47,grass:1,roofing:.96,solar:.57};
    const amount=amounts[kind]??.86;
    const hook=mat.onBeforeCompile,program=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>program+'-winter-'+kind+(kind==='asphalt'?(o.geometry.parameters.width<o.geometry.parameters.height?'NS':'EW'):'');
    mat.onBeforeCompile=(s,renderer)=>{
      hook.call(mat,s,renderer);
      s.uniforms.winterHeight=site.uniforms.siteHeights;
      s.vertexShader='varying vec3 frostPos;varying vec2 frostUV;\n'+s.vertexShader.replace('#include <project_vertex>',`
        vec4 wp=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp=instanceMatrix*wp;
        #endif
        frostPos=(modelMatrix*wp).xyz;
        frostUV=uv;
        #include <project_vertex>
      `);
      s.fragmentShader=`
        varying vec3 frostPos;
        varying vec2 frostUV;
        uniform sampler2D winterHeight;
        float snowHash(vec2 p){
          vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
          q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
        }
        float frost(vec2 v){
          vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);
          return mix(mix(snowHash(i),snowHash(i+vec2(1.,0.)),f.x),mix(snowHash(i+vec2(0.,1.)),snowHash(i+1.),f.x),f.y);
        }\n`+s.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float upFace=smoothstep(.46,.96,inverseTransformDirection(normal,viewMatrix).y);
        if(upFace>.01){
          vec2 p=frostPos.xz;
          vec2 top=texture2D(winterHeight,(p+vec2(1024.,768.))/vec2(1536.,1152.)).rg;
          float cover=top.g>.74?.87:1.-smoothstep(1.1,2.9,top.r*64.-frostPos.y);
          float grain=frost(p*18.);
          float wash=frost(p*.32)*.46+frost(p*1.61)*.30+frost(p*5.2)*.16+grain*.08;
          float layer=${amount.toFixed(3)};
          ${kind==='asphalt'?`
            float across=abs(frostUV.${o.geometry.parameters.width<o.geometry.parameters.height?'x':'y'}-.5);
            float lanes=abs(across-.228+.005*(wash-.5));
            float tracks=1.-smoothstep(.008,.029,abs(lanes-.057));
            layer=.59+.35*smoothstep(.34,.46,across)-.38*tracks;
            wash=.5+(wash-.5)*.54;
          `:''}
          float snow=${flat?'smoothstep(.16,.86,layer+(wash-.5)*1.76)':'layer+wash*.13'};
          vec3 powder=vec3(.758,.84,.92)*(.81+wash*.24+grain*.09);
          diffuseColor.rgb=mix(diffuseColor.rgb,powder,upFace*cover*clamp(snow,.0,.97));
        }
      `);
    };
  });
  return (time,mode,level,height,quality)=>{
    g.setDrawRange(0,Math.floor([6200,14000,count][level]*(quality===2?.63:1)));
    uniforms.clock.value=time;
    uniforms.pixels.value=height;
    uniforms.tint.value.setRGB(...[[1.74,1.86,2.0],[1.80,1.54,1.48],[.83,1.05,1.44]][mode]);
  };
}
