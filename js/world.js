'use strict';
/* دنیا: زمین، آب، پوشش گیاهی، ساختمان‌ها و برخورد */
const W = { SIZE: 600, HALF: 300, colliders: new Map(), lamps: [], herbs: [], stones: [] };

function rng(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const rand = rng(1347);
function hash(x,z){ const s=Math.sin(x*127.1+z*311.7)*43758.5453; return s-Math.floor(s); }
function noise(x,z){ const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz,u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz);
  const a=hash(ix,iz),b=hash(ix+1,iz),c=hash(ix,iz+1),d=hash(ix+1,iz+1);
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v; }
const smooth=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
const dist=(ax,az,bx,bz)=>Math.hypot(ax-bx,az-bz);

/* مکان‌ها. z منفی = شمال */
const PLACES = {
  village:{x:0,z:0,r:42,h:4,name:'دهکده نیزارده'},
  forest:{x:-20,z:-175,r:95,h:7,name:'جنگل خاموش'},
  marsh:{x:185,z:20,r:80,h:0.6,name:'مرداب سیاه'},
  ruins:{x:-185,z:40,r:45,h:9,name:'ویرانه‌های آسیاب'},
  quarry:{x:30,z:190,r:48,h:14,name:'معدن کهنه'}
};
const ROADS = ['forest','marsh','ruins','quarry'].map(k=>[PLACES.village,PLACES[k]]);
function roadDist(x,z){ let best=1e9; for(const [a,b] of ROADS){ const dx=b.x-a.x,dz=b.z-a.z;
  let t=((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz); t=Math.max(0,Math.min(1,t));
  const wob=Math.sin(t*9)*7*Math.sin(t*Math.PI);
  best=Math.min(best,Math.hypot(x-a.x-dx*t-wob,z-a.z-dz*t-wob*.5)); } return best; }

W.height=function(x,z){
  let h=noise(x*.012,z*.012)*18+noise(x*.045,z*.045)*4-5;
  h=h*(1-smooth(26,0,roadDist(x,z))*.6)+4*smooth(26,0,roadDist(x,z))*.6;
  for(const k in PLACES){ const p=PLACES[k]; let t=smooth(p.r*1.5,p.r*.7,dist(x,z,p.x,p.z));
    const target=k==='marsh'? p.h+(noise(x*.09,z*.09)-.55)*2.6 : p.h;
    h=h*(1-t)+target*t; }
  const edge=smooth(250,298,Math.max(Math.abs(x),Math.abs(z)));
  return h+edge*45;
};

function mat(c,extra){ return new THREE.MeshLambertMaterial(Object.assign({color:c},extra||{})); }
function mesh(geo,m,x,y,z,parent){ const o=new THREE.Mesh(geo,m); o.position.set(x||0,y||0,z||0); if(parent) parent.add(o); return o; }
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
const cyl=(a,b,h,s)=>new THREE.CylinderGeometry(a,b,h,s||7);
const cone=(r,h,s)=>new THREE.ConeGeometry(r,h,s||7);

W.addCollider=function(x,z,r){ const key=(Math.floor(x/10))+','+(Math.floor(z/10)); if(!W.colliders.has(key)) W.colliders.set(key,[]); W.colliders.get(key).push({x,z,r}); };
W.resolve=function(pos,rad){
  const cx=Math.floor(pos.x/10),cz=Math.floor(pos.z/10);
  for(let i=cx-1;i<=cx+1;i++) for(let j=cz-1;j<=cz+1;j++){ const list=W.colliders.get(i+','+j); if(!list) continue;
    for(const c of list){ const dx=pos.x-c.x,dz=pos.z-c.z,d=Math.hypot(dx,dz),m=c.r+rad; if(d<m&&d>0.001){ pos.x=c.x+dx/d*m; pos.z=c.z+dz/d*m; } } }
  pos.x=Math.max(-272,Math.min(272,pos.x)); pos.z=Math.max(-272,Math.min(272,pos.z));
};

function groundColor(x,z,h){
  const c=new THREE.Color();
  if(h<0.3) c.setHex(0x3b3a2a);
  else if(dist(x,z,PLACES.marsh.x,PLACES.marsh.z)<PLACES.marsh.r*1.1) c.setHex(0x3f4a2e);
  else if(dist(x,z,PLACES.forest.x,PLACES.forest.z)<PLACES.forest.r*1.15) c.setHex(0x2c4426);
  else if(dist(x,z,PLACES.quarry.x,PLACES.quarry.z)<PLACES.quarry.r) c.setHex(0x77716a);
  else c.setHex(0x56713a);
  if(h>22) c.lerp(new THREE.Color(0x8b8880),smooth(22,38,h));
  const road=smooth(5,2,roadDist(x,z)); if(road>0&&h>0.2) c.lerp(new THREE.Color(0x8a7248),road);
  c.multiplyScalar(.85+noise(x*.15,z*.15)*.3);
  return c;
}

function instanced(scene,geo,material,items){
  const m=new THREE.InstancedMesh(geo,material,items.length), o=new THREE.Object3D();
  items.forEach((it,i)=>{ o.position.set(it.x,it.y,it.z); o.rotation.set(0,it.ry||0,0); o.scale.setScalar(it.s); o.updateMatrix(); m.setMatrixAt(i,o.matrix); });
  m.frustumCulled=false; scene.add(m); return m;
}

W.build=function(scene){
  const seg=220, geo=new THREE.PlaneGeometry(W.SIZE,W.SIZE,seg,seg); geo.rotateX(-Math.PI/2);
  const p=geo.attributes.position, colors=[];
  for(let i=0;i<p.count;i++){ const x=p.getX(i),z=p.getZ(i),h=W.height(x,z); p.setY(i,h); const c=groundColor(x,z,h); colors.push(c.r,c.g,c.b); }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3)); geo.computeVertexNormals();
  scene.add(new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true})));
  const water=mesh(new THREE.PlaneGeometry(W.SIZE,W.SIZE),mat(0x23464f,{transparent:true,opacity:.78}),0,0,0,scene); water.rotation.x=-Math.PI/2; W.water=water;

  /* درخت‌ها، سنگ‌ها، علف */
  const trunks=[],pines=[],dead=[],rocks=[],grass=[];
  for(let i=0;i<9000&&pines.length+dead.length<1500;i++){
    const x=rand()*520-260,z=rand()*520-260,h=W.height(x,z); if(h<0.5||h>30) continue;
    if(roadDist(x,z)<7) continue;
    if(['village','ruins','quarry'].some(k=>dist(x,z,PLACES[k].x,PLACES[k].z)<PLACES[k].r)) continue;
    const inForest=dist(x,z,PLACES.forest.x,PLACES.forest.z)<PLACES.forest.r*1.2;
    const inMarsh=dist(x,z,PLACES.marsh.x,PLACES.marsh.z)<PLACES.marsh.r;
    if(!inForest&&rand()>(noise(x*.03,z*.03)>.55?.5:.06)) continue;
    const s=.8+rand()*.8, it={x,z,y:h,s,ry:rand()*6};
    if(inMarsh){ if(rand()<.7){ dead.push(Object.assign({},it,{y:h+2.4*s})); W.addCollider(x,z,.5*s); } continue; }
    trunks.push(Object.assign({},it,{y:h+1.2*s})); pines.push(Object.assign({},it,{y:h+4.4*s})); W.addCollider(x,z,.55*s);
  }
  for(let i=0;i<700;i++){ const x=rand()*540-270,z=rand()*540-270,h=W.height(x,z); if(roadDist(x,z)<6||dist(x,z,0,0)<40) continue;
    const s=.4+rand()*rand()*2.2; rocks.push({x,z,y:h+s*.2,s,ry:rand()*6}); if(s>1) W.addCollider(x,z,s*.85); }
  for(let i=0;i<9000;i++){ const x=rand()*500-250,z=rand()*500-250,h=W.height(x,z); if(h<0.4||h>24||roadDist(x,z)<4) continue; grass.push({x,z,y:h+.3,s:.6+rand(),ry:rand()*6}); }
  instanced(scene,cyl(.25,.4,2.4,5),mat(0x4a3524),trunks);
  instanced(scene,cone(1.9,5,7),mat(0x1f3d29),pines);
  instanced(scene,cyl(.06,.4,4.8,5),mat(0x2b241e),dead);
  instanced(scene,new THREE.DodecahedronGeometry(1,0),mat(0x6e6a63),rocks);
  instanced(scene,cone(.18,.7,3),mat(0x6d8a3f),grass);

  /* دهکده */
  const houses=[[-18,-14,.4],[16,-18,-.3],[22,10,1.6],[-20,14,-1.4],[2,26,3.1],[-4,-28,0]];
  for(const [x,z,ry] of houses){ const g=new THREE.Group(); g.position.set(x,W.height(x,z),z); g.rotation.y=ry; scene.add(g);
    mesh(box(8,4,6),mat(0x8d7a5c),0,2,0,g); const roof=mesh(cone(6,3.4,4),mat(0x5a2f22),0,5.7,0,g); roof.rotation.y=Math.PI/4; roof.scale.z=.8;
    mesh(box(1.4,2.4,.2),mat(0x3a2a1a),0,1.2,3.05,g); mesh(box(1,1,.2),mat(0x000000,{emissive:0xd99a3c}),2.5,2.3,3.05,g);
    for(const dx of [-2.6,0,2.6]) W.addCollider(x+Math.cos(ry)*dx,z-Math.sin(ry)*dx,3); }
  const well=new THREE.Group(); well.position.set(4,W.height(4,-4),-4); scene.add(well);
  mesh(cyl(1.3,1.4,1.2,10),mat(0x77716a),0,.6,0,well); for(const s of [-1,1]) mesh(box(.2,2.6,.2),mat(0x4a3524),s*1.1,1.9,0,well); mesh(cone(1.8,1,4),mat(0x5a2f22),0,3.6,0,well); W.addCollider(4,-4,1.5);

  /* فانوس‌های راه (سفر سریع) */
  const lampSpots=[['village',6,8],['forest',0,62],['marsh',-66,6],['ruins',34,-6],['quarry',-6,-40]];
  lampSpots.forEach(([k,dx,dz])=>{ const x=PLACES[k].x+dx,z=PLACES[k].z+dz,y=W.height(x,z); const g=new THREE.Group(); g.position.set(x,y,z); scene.add(g);
    mesh(cyl(.15,.22,3.4,6),mat(0x2b2b2b),0,1.7,0,g); const bulb=mesh(new THREE.OctahedronGeometry(.45),new THREE.MeshBasicMaterial({color:0x555555}),0,3.7,0,g);
    W.addCollider(x,z,.4); W.lamps.push({id:k,x,z,bulb,name:PLACES[k].name}); });

  /* ویرانه‌ها */
  const R=PLACES.ruins;
  for(let i=0;i<14;i++){ const a=i/14*Math.PI*2; if(i%5===0) continue; const x=R.x+Math.cos(a)*22,z=R.z+Math.sin(a)*22,h=3+rand()*5;
    const m=mesh(box(3,h,1.6),mat(0x807a6c),x,W.height(x,z)+h/2,z,scene); m.rotation.y=-a+Math.PI/2; W.addCollider(x,z,1.6); }
  [[-10,-8],[11,-4],[0,13]].forEach(([dx,dz],i)=>{ const x=R.x+dx,z=R.z+dz; const m=mesh(box(1.4,2.6,.6),mat(0x54606a,{emissive:0x0a2030}),x,W.height(x,z)+1.3,z,scene); W.addCollider(x,z,.8); W.stones.push({i,x,z,mesh:m}); });

  /* معدن */
  const Q=PLACES.quarry;
  for(let i=0;i<22;i++){ const a=i/22*Math.PI*2; if(Math.sin(a)<-.75) continue; const x=Q.x+Math.cos(a)*34,z=Q.z+Math.sin(a)*34,s=3+rand()*3;
    mesh(new THREE.DodecahedronGeometry(s,0),mat(0x6a645c),x,W.height(x,z)+s*.4,z,scene); W.addCollider(x,z,s*.85); }

  /* مه‌گل‌ها (گیاه معجون) */
  const spots=[];
  for(let i=0;i<400&&spots.length<34;i++){ const zone=[PLACES.forest,PLACES.marsh,PLACES.forest,PLACES.village][spots.length%4];
    const a=rand()*7,r=(zone===PLACES.village?48+rand()*40:12+rand()*zone.r*.8); const x=zone.x+Math.cos(a)*r,z=zone.z+Math.sin(a)*r,h=W.height(x,z); if(h>0.3) spots.push([x,h,z]); }
  for(const [x,h,z] of spots){ const g=new THREE.Group(); g.position.set(x,h,z); scene.add(g);
    mesh(cyl(.04,.04,.7,4),mat(0x3f7a4a),0,.35,0,g); mesh(new THREE.OctahedronGeometry(.25),new THREE.MeshBasicMaterial({color:0x9fd8ff}),0,.85,0,g);
    W.herbs.push({x,z,g,t:0}); }
};

/* تصویر نقشه */
W.mapImage=function(){
  const n=300,c=document.createElement('canvas'); c.width=c.height=n; const g=c.getContext('2d'), img=g.createImageData(n,n);
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){ const x=i/n*W.SIZE-W.HALF,z=j/n*W.SIZE-W.HALF,h=W.height(x,z); const col=h<0?new THREE.Color(0x23464f):groundColor(x,z,h); const k=(j*n+i)*4;
    img.data[k]=col.r*255; img.data[k+1]=col.g*255; img.data[k+2]=col.b*255; img.data[k+3]=255; }
  g.putImageData(img,0,0); return c;
};
