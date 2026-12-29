'use strict';
/* بافت‌های رویه‌ای و متریال PBR (albedo + normal + roughness)، آسمان و نور محیط */
const GFX={sets:{},materials:[],sky:null,stars:null};
function lin(c){ return new THREE.Color(c).convertSRGBToLinear(); }
function tileNoise(n,period,seed){
  const g=[]; let s=seed*9973+7; const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let i=0;i<period*period;i++) g.push(r());
  return (x,y)=>{ const fx=x/n*period,fy=y/n*period,ix=Math.floor(fx),iy=Math.floor(fy),u=fx-ix,v=fy-iy,su=u*u*(3-2*u),sv=v*v*(3-2*v);
    const at=(a,b)=>g[((b%period+period)%period)*period+((a%period+period)%period)];
    const a=at(ix,iy),b=at(ix+1,iy),c=at(ix,iy+1),d=at(ix+1,iy+1); return a+(b-a)*su+(c-a)*sv+(a-b-c+d)*su*sv; };
}
const TEXDEF={
  ground:{seed:1,strength:2.2,rough:.95,f:(x,y,f)=>{ const h=f(x,y); return {h,a:.62+h*.55}; }},
  rock:{seed:2,strength:4,rough:.88,f:(x,y,f)=>{ const h=Math.abs(f(x,y)-.5)*2; return {h:1-h,a:.6+(1-h)*.45}; }},
  brick:{seed:3,strength:3,rough:.9,f:(x,y,f)=>{ const row=Math.floor(y/32),bx=(x+(row%2)*32)%64,m=(y%32<3)||(bx<3); const h=m?0:.7+f(x,y)*.3; return {h,a:m?.5:.72+f((x+row*37)%256,y)*.4}; }},
  wood:{seed:4,strength:2,rough:.8,f:(x,y,f)=>{ const m=x%32<2,g=f((x*5)%256,(y/6)|0); return {h:m?0:.6+g*.3,a:m?.4:.68+g*.45}; }},
  roof:{seed:5,strength:3.5,rough:.85,f:(x,y,f)=>{ const k=(y%24)/24,row=Math.floor(y/24),s=(x+(row%2)*12)%24<2; const h=s?0:k; return {h,a:.55+k*.35+f(x,y)*.2}; }},
  cloth:{seed:6,strength:1.2,rough:.92,f:(x,y,f)=>{ const w=((x>>1)+(y>>1))%2; return {h:w*.4+f(x,y)*.3,a:.82+w*.1+f(x,y)*.1}; }},
  fur:{seed:7,strength:2.5,rough:.9,f:(x,y,f)=>{ const h=f((x*4)%256,(y/4)|0); return {h,a:.6+h*.6}; }},
  metal:{seed:8,strength:.6,rough:.32,f:(x,y,f)=>{ const h=f(x,y); return {h,a:.88+h*.14}; }}
};
function texSet(name){
  if(GFX.sets[name]) return GFX.sets[name];
  const d=TEXDEF[name],n=256, a=tileNoise(n,8,d.seed),b=tileNoise(n,32,d.seed+11),c=tileNoise(n,96,d.seed+23);
  const f=(x,y)=>a(x,y)*.5+b(x,y)*.33+c(x,y)*.17;
  const H=new Float32Array(n*n),cv=[0,1,2].map(()=>{ const e=document.createElement('canvas'); e.width=e.height=n; return e; });
  const ctx=cv.map(e=>e.getContext('2d')),img=ctx.map(g=>g.createImageData(n,n));
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){ const r=d.f(x,y,f); H[y*n+x]=r.h; const k=(y*n+x)*4,v=Math.min(255,r.a*235); img[0].data.set([v,v,v,255],k);
    const ro=Math.min(255,(d.rough+(c(x,y)-.5)*.2)*255); img[2].data.set([ro,ro,ro,255],k); }
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){ const at=(i,j)=>H[((j+n)%n)*n+((i+n)%n)];
    let nx=(at(x-1,y)-at(x+1,y))*d.strength,ny=(at(x,y+1)-at(x,y-1))*d.strength,nz=1,l=Math.hypot(nx,ny,nz);
    img[1].data.set([(nx/l*.5+.5)*255,(ny/l*.5+.5)*255,(nz/l*.5+.5)*255,255],(y*n+x)*4); }
  const t=cv.map((e,i)=>{ ctx[i].putImageData(img[i],0,0); const tx=new THREE.CanvasTexture(e); tx.wrapS=tx.wrapT=THREE.RepeatWrapping; tx.anisotropy=8; if(i===0) tx.encoding=THREE.sRGBEncoding; return tx; });
  return GFX.sets[name]={map:t[0],normalMap:t[1],roughnessMap:t[2]};
}
function mat(color,o){
  o=Object.assign({},o||{}); const tex=o.tex===undefined?'cloth':o.tex; delete o.tex;
  const p={color:lin(color),roughness:o.rough!==undefined?o.rough:1,metalness:o.metal||0}; delete o.rough; delete o.metal;
  if(o.emissive!==undefined){ p.emissive=lin(o.emissive); delete o.emissive; }
  if(tex){ Object.assign(p,texSet(tex)); }
  const m=new THREE.MeshStandardMaterial(Object.assign(p,o)); GFX.materials.push(m); return m;
}
function mesh(geo,m,x,y,z,parent){ const o=new THREE.Mesh(geo,m); o.position.set(x||0,y||0,z||0); o.castShadow=o.receiveShadow=true; if(parent) parent.add(o); return o; }
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
const cyl=(a,b,h,s)=>new THREE.CylinderGeometry(a,b,h,s||10);
const cone=(r,h,s)=>new THREE.ConeGeometry(r,h,s||10);

GFX.makeSky=function(scene,renderer){
  const u={top:{value:lin(0x4f7fb8)},hor:{value:lin(0xb9ccd6)},sunDir:{value:new THREE.Vector3(0,1,0)},sunCol:{value:lin(0xfff2c8)}};
  const sm=new THREE.ShaderMaterial({uniforms:u,side:THREE.BackSide,depthWrite:false,fog:false,
    vertexShader:'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'uniform vec3 top,hor,sunDir,sunCol; varying vec3 d; void main(){ vec3 n=normalize(d); vec3 c=mix(hor,top,pow(max(n.y,0.),.55)); float s=max(dot(n,sunDir),0.); c+=sunCol*(pow(s,900.)*6.+pow(s,12.)*.25); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'});
  GFX.sky=new THREE.Mesh(new THREE.SphereGeometry(500,32,16),sm); scene.add(GFX.sky); GFX.u=u;
  const pts=[]; for(let i=0;i<900;i++){ const a=Math.random()*6.283,y=.08+Math.random()*.92,r=Math.sqrt(1-y*y); pts.push(Math.cos(a)*r*480,y*480,Math.sin(a)*r*480); }
  const sg=new THREE.BufferGeometry(); sg.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  GFX.stars=new THREE.Points(sg,new THREE.PointsMaterial({color:0xffffff,size:1.6,sizeAttenuation:false,transparent:true,fog:false,depthWrite:false})); scene.add(GFX.stars);
  /* نور محیط برای PBR */
  const env=new THREE.Scene(); env.add(new THREE.Mesh(new THREE.SphereGeometry(50,24,12),sm.clone()));
  const pm=new THREE.PMREMGenerator(renderer); scene.environment=pm.fromScene(env).texture; pm.dispose();
};
let envLevel=-1;
GFX.setEnv=function(v){ if(Math.abs(v-envLevel)<.02) return; envLevel=v; for(const m of GFX.materials) m.envMapIntensity=v; };
