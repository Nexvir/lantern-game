'use strict';
/* دنیا: زمین با فرسایش آبی، آب، پوشش گیاهی و برخورد */
const W={SIZE:600,HALF:300,N:301,CELL:2,colliders:new Map(),lamps:[],herbs:[],stones:[],nodes:[],uTime:{value:0}};
function rng(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const rand=rng(1347);
function hash(x,z){ const s=Math.sin(x*127.1+z*311.7)*43758.5453; return s-Math.floor(s); }
function noise(x,z){ const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz,u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz);
  const a=hash(ix,iz),b=hash(ix+1,iz),c=hash(ix,iz+1),d=hash(ix+1,iz+1); return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v; }
const smooth=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
const dist=(ax,az,bx,bz)=>Math.hypot(ax-bx,az-bz);

/* z منفی = شمال */
const PLACES={
  village:{x:0,z:0,r:80,h:4,name:'دهکده نیزارده'},
  forest:{x:-20,z:-175,r:85,h:7,name:'جنگل خاموش'},
  marsh:{x:185,z:20,r:75,h:.6,name:'مرداب سیاه'},
  ruins:{x:-185,z:40,r:45,h:9,name:'ویرانه‌های آسیاب'},
  quarry:{x:30,z:190,r:48,h:14,name:'معدن کهنه'},
  camp:{x:-165,z:-160,r:34,h:9,name:'اردوگاه خاکستر'},
  den:{x:135,z:-155,r:28,h:10,name:'کنام گرگ'},
  snow:{x:-215,z:-225,r:45,h:18,name:'قله‌ی برفی'}
};
const ROAD_KEYS=['forest','marsh','ruins','quarry'];
function roadPoint(k,t){ const b=PLACES[k],wob=Math.sin(t*9)*7*Math.sin(t*Math.PI); return {x:b.x*t+wob,z:b.z*t+wob*.5}; }
function roadDist(x,z){ let best=1e9; for(const k of ROAD_KEYS){ const b=PLACES[k]; let t=(x*b.x+z*b.z)/(b.x*b.x+b.z*b.z); t=Math.max(0,Math.min(1,t)); const p=roadPoint(k,t); best=Math.min(best,Math.hypot(x-p.x,z-p.z)); } return best; }

function fbm(x,z){ let a=0,amp=1,f=1; for(let o=0;o<5;o++){ a+=noise(x*f,z*f)*amp; amp*=.5; f*=2.03; } return a/1.94; }
function baseHeight(x,z){
  const wx=x+fbm(x*.008+5,z*.008)*60-30, wz=z+fbm(x*.008,z*.008+9)*60-30;
  const ridge=1-Math.abs(noise(wx*.011,wz*.011)*2-1);
  let h=fbm(wx*.009,wz*.009)*24+ridge*ridge*9-11;
  const edge=smooth(235,296,Math.max(Math.abs(x),Math.abs(z)));
  return h+edge*(34+fbm(x*.03,z*.03)*30);
}
/* فرسایش آبی با قطره‌ها */
function erode(H,N,drops){
  const r=rng(99), brush=[]; let sum=0;
  for(let j=-2;j<=2;j++) for(let i=-2;i<=2;i++){ const w=2.4-Math.hypot(i,j); if(w>0){ brush.push([i,j,w]); sum+=w; } }
  const flow=new Float32Array(N*N);
  for(let d=0;d<drops;d++){
    let x=r()*(N-6)+3,y=r()*(N-6)+3,dx=0,dy=0,vel=1,water=1,sed=0;
    for(let life=0;life<30;life++){
      const ix=x|0,iy=y|0,u=x-ix,v=y-iy,i=iy*N+ix, a=H[i],b=H[i+1],c=H[i+N],e=H[i+N+1];
      const h=a*(1-u)*(1-v)+b*u*(1-v)+c*(1-u)*v+e*u*v;
      dx=dx*.08-((b-a)*(1-v)+(e-c)*v)*.92; dy=dy*.08-((c-a)*(1-u)+(e-b)*u)*.92;
      const l=Math.hypot(dx,dy); if(l<1e-5) break; dx/=l; dy/=l; x+=dx; y+=dy;
      if(x<3||y<3||x>=N-4||y>=N-4) break;
      const jx=x|0,jy=y|0,p=x-jx,q=y-jy,j=jy*N+jx;
      const nh=H[j]*(1-p)*(1-q)+H[j+1]*p*(1-q)+H[j+N]*(1-p)*q+H[j+N+1]*p*q, dh=nh-h;
      const cap=Math.max(-dh,.02)*vel*water*3.2;
      if(sed>cap||dh>0){ const dep=dh>0?Math.min(dh,sed):(sed-cap)*.3; sed-=dep; H[i]+=dep*(1-u)*(1-v); H[i+1]+=dep*u*(1-v); H[i+N]+=dep*(1-u)*v; H[i+N+1]+=dep*u*v; }
      else { const amt=Math.min((cap-sed)*.3,-dh); for(const [bx,by,w] of brush) H[i+by*N+bx]-=amt*w/sum; sed+=amt; }
      vel=Math.sqrt(Math.max(0,vel*vel-dh*3)); water*=.97; flow[i]+=water;
    }
  }
  return flow;
}
W.makeTerrain=function(){
  const N=W.N,H=new Float32Array(N*N);
  for(let j=0;j<N;j++) for(let i=0;i<N;i++) H[j*N+i]=baseHeight(i*W.CELL-W.HALF,j*W.CELL-W.HALF);
  const flow=erode(H,N,55000);
  for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const x=i*W.CELL-W.HALF,z=j*W.CELL-W.HALF,k=j*N+i; let h=H[k];
    const rd=smooth(20,3,roadDist(x,z))*.75; h=h*(1-rd)+4*rd;
    for(const key in PLACES){ const p=PLACES[key], t=smooth(p.r*1.5,p.r*.7,dist(x,z,p.x,p.z)); const target=key==='marsh'?p.h+(noise(x*.09,z*.09)-.55)*2.6:p.h; h=h*(1-t)+target*t; }
    H[k]=h; }
  W.H=H; W.flow=flow;
};
W.height=function(x,z){
  const N=W.N; let fx=(x+W.HALF)/W.CELL,fz=(z+W.HALF)/W.CELL; fx=Math.max(0,Math.min(N-1.001,fx)); fz=Math.max(0,Math.min(N-1.001,fz));
  const i=fx|0,j=fz|0,u=fx-i,v=fz-j,k=j*N+i,H=W.H; return H[k]*(1-u)*(1-v)+H[k+1]*u*(1-v)+H[k+N]*(1-u)*v+H[k+N+1]*u*v;
};
W.addCollider=function(x,z,r,tag){ const key=Math.floor(x/10)+','+Math.floor(z/10); if(!W.colliders.has(key)) W.colliders.set(key,[]); W.colliders.get(key).push({x,z,r,tag}); };
W.removeTag=function(tag){ for(const [k,l] of W.colliders) W.colliders.set(k,l.filter(c=>c.tag!==tag)); };
W.resolve=function(pos,rad){
  const cx=Math.floor(pos.x/10),cz=Math.floor(pos.z/10);
  for(let i=cx-1;i<=cx+1;i++) for(let j=cz-1;j<=cz+1;j++){ const list=W.colliders.get(i+','+j); if(!list) continue;
    for(const c of list){ const dx=pos.x-c.x,dz=pos.z-c.z,d=Math.hypot(dx,dz),m=c.r+rad; if(d<m&&d>.001){ pos.x=c.x+dx/d*m; pos.z=c.z+dz/d*m; } } }
  pos.x=Math.max(-272,Math.min(272,pos.x)); pos.z=Math.max(-272,Math.min(272,pos.z));
};
function slopeAt(x,z){ return Math.hypot(W.height(x+2,z)-W.height(x-2,z),W.height(x,z+2)-W.height(x,z-2))/4; }
function groundColor(x,z,h){
  const c=new THREE.Color(), near=(k,m)=>smooth(PLACES[k].r*(m+.25),PLACES[k].r*(m-.25),dist(x,z,PLACES[k].x,PLACES[k].z));
  c.setHex(0x6f8c45).lerp(new THREE.Color(0x8a8a48),smooth(.4,.75,noise(x*.025,z*.025)));
  c.lerp(new THREE.Color(0x3c5a30),near('forest',1.05)); c.lerp(new THREE.Color(0x55603a),near('marsh',1)); c.lerp(new THREE.Color(0x8c857a),near('quarry',.9)); c.lerp(new THREE.Color(0x6c6660),near('camp',1));
  const fl=W.flow[Math.round((z+W.HALF)/2)*W.N+Math.round((x+W.HALF)/2)]||0;
  c.lerp(new THREE.Color(0x9a825c),smooth(9,40,fl)*.55);
  c.lerp(new THREE.Color(0x7d766c),smooth(.42,.85,slopeAt(x,z)));
  if(h>26) c.lerp(new THREE.Color(0xd8dde0),smooth(30,48,h));
  c.lerp(new THREE.Color(0x5a5038),smooth(1.1,0,h));
  c.lerp(new THREE.Color(0xa58a5e),smooth(5,2,roadDist(x,z))*(h>.2?1:0));
  c.lerp(new THREE.Color(0x9b8560),smooth(17,9,dist(x,z,0,0)));
  c.multiplyScalar(.9+noise(x*.3,z*.3)*.2);
  return c;
}
function instanced(scene,geo,material,items,shadow,tint){
  const m=new THREE.InstancedMesh(geo,material,items.length),o=new THREE.Object3D();
  items.forEach((it,i)=>{ o.position.set(it.x,it.y,it.z); o.rotation.set(0,it.ry||0,0); o.scale.setScalar(it.s); o.updateMatrix(); m.setMatrixAt(i,o.matrix);
    if(tint){ const v=.75+hash(it.x,it.z)*.5; m.setColorAt(i,new THREE.Color(v,v*(.92+hash(it.z,it.x)*.16),v*.9)); } });
  m.castShadow=!!shadow; m.receiveShadow=true; m.frustumCulled=false; scene.add(m); return m;
}
function windy(m,amp){ m.onBeforeCompile=s=>{ s.uniforms.uTime=W.uTime; s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',
  '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3][0]*.3+instanceMatrix[3][2]*.2; transformed.x+=sin(uTime*1.8+ph)*max(position.y+.35,0.)*'+amp.toFixed(2)+';\n#endif'); }; return m; }

W.build=function(scene){
  W.makeTerrain();
  const geo=new THREE.PlaneGeometry(W.SIZE,W.SIZE,W.N-1,W.N-1); geo.rotateX(-Math.PI/2);
  const p=geo.attributes.position,colors=[];
  for(let i=0;i<p.count;i++){ const x=p.getX(i),z=p.getZ(i),h=W.height(x,z); p.setY(i,h); const c=groundColor(x,z,h).convertSRGBToLinear(); colors.push(c.r,c.g,c.b); }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3)); geo.computeVertexNormals();
  const uv=geo.attributes.uv; for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*110,uv.getY(i)*110);
  const gm=mat(0xffffff,{tex:'ground',vertexColors:true}); gm.normalScale.set(.8,.8);
  const ground=new THREE.Mesh(geo,gm); ground.receiveShadow=true; scene.add(ground);
  /* آب */
  const wn=texSet('ground').normalMap.clone(); wn.needsUpdate=true; wn.repeat.set(60,60); W.waterNormal=wn;
  const wm=mat(0x1f4b55,{tex:null,rough:.08,metal:.35,transparent:true,opacity:.82,normalMap:wn}); wm.normalScale.set(.35,.35);
  const water=new THREE.Mesh(new THREE.PlaneGeometry(W.SIZE,W.SIZE),wm); water.rotation.x=-Math.PI/2; scene.add(water); W.water=water;

  const trunks=[],p1=[],p2=[],p3=[],dead=[],rocks=[],grass=[],reeds=[],flowers=[];
  const clear=(x,z)=>['village','ruins','quarry','camp','den'].some(k=>dist(x,z,PLACES[k].x,PLACES[k].z)<PLACES[k].r*(k==='village'?.88:1));
  for(let i=0;i<12000&&p1.length+dead.length<1600;i++){
    const x=rand()*520-260,z=rand()*520-260,h=W.height(x,z); if(h<.5||h>30||roadDist(x,z)<7||clear(x,z)||slopeAt(x,z)>.8) continue;
    const inForest=dist(x,z,PLACES.forest.x,PLACES.forest.z)<PLACES.forest.r*1.2, inMarsh=dist(x,z,PLACES.marsh.x,PLACES.marsh.z)<PLACES.marsh.r;
    if(!inForest&&rand()>(noise(x*.03,z*.03)>.55?.5:.07)) continue;
    const s=.8+rand()*.9,ry=rand()*6;
    if(inMarsh){ if(rand()<.7){ dead.push({x,z,y:h+2.4*s,s,ry}); W.addCollider(x,z,.5*s); } continue; }
    trunks.push({x,z,y:h+1.2*s,s,ry}); p1.push({x,z,y:h+3.2*s,s,ry}); p2.push({x,z,y:h+4.6*s,s,ry:ry+1}); p3.push({x,z,y:h+5.9*s,s,ry:ry+2}); W.addCollider(x,z,.55*s);
  }
  for(let i=0;i<900;i++){ const x=rand()*540-270,z=rand()*540-270,h=W.height(x,z); if(roadDist(x,z)<6||dist(x,z,0,0)<60) continue;
    const s=.4+rand()*rand()*2.2; rocks.push({x,z,y:h+s*.2,s,ry:rand()*6}); if(s>1) W.addCollider(x,z,s*.85); }
  for(let i=0;i<60000&&grass.length<22000;i++){ const x=rand()*480-240,z=rand()*480-240,h=W.height(x,z); if(h<.4||h>22||roadDist(x,z)<4||dist(x,z,0,0)<18||slopeAt(x,z)>.6) continue; grass.push({x,z,y:h+.3,s:.55+rand()*.8,ry:rand()*6});
    if(rand()<.05) flowers.push({x:x+.4,z,y:h+.5,s:.7+rand(),ry:0}); }
  for(let i=0;i<5000&&reeds.length<900;i++){ const x=rand()*480-240,z=rand()*480-240,h=W.height(x,z); if(h>-.4&&h<.5) reeds.push({x,z,y:h+.8,s:.6+rand()*.7,ry:rand()*6}); }
  instanced(scene,cyl(.25,.45,2.6,8),mat(0x6a4a33,{tex:'wood'}),trunks,true);
  const leaf=windy(mat(0x2f5a38,{tex:'fur'}),.018);
  instanced(scene,cone(2.2,3,9),leaf,p1,true,true); instanced(scene,cone(1.7,2.7,9),leaf,p2,true,true); instanced(scene,cone(1.1,2.4,9),leaf,p3,true,true);
  instanced(scene,cyl(.06,.4,4.8,6),mat(0x4a3f34,{tex:'wood'}),dead,true);
  instanced(scene,new THREE.DodecahedronGeometry(1,1),mat(0x8d877d,{tex:'rock'}),rocks,true,true);
  const blade=new THREE.ConeGeometry(.2,.75,3); 
  instanced(scene,blade,windy(mat(0x84a84a,{tex:null}),.35),grass,false,true);
  instanced(scene,cyl(.03,.05,1.6,4),windy(mat(0x9a9355,{tex:null}),.12),reeds,false,true);
  instanced(scene,new THREE.OctahedronGeometry(.11),mat(0xf0d060,{tex:null,emissive:0x302400}),flowers,false);

  /* فانوس‌های راه */
  [['village',0,14],['forest',0,62],['marsh',-66,6],['ruins',34,-6],['quarry',-6,-40],['camp',30,26],['den',-22,24]].forEach(([k,dx,dz])=>{
    const x=PLACES[k].x+dx,z=PLACES[k].z+dz,y=W.height(x,z),g=new THREE.Group(); g.position.set(x,y,z); scene.add(g);
    mesh(cyl(.15,.22,3.4,8),mat(0x333333,{tex:'metal',metal:.7}),0,1.7,0,g); const bulb=mesh(new THREE.OctahedronGeometry(.45),new THREE.MeshBasicMaterial({color:0x555555}),0,3.7,0,g);
    W.addCollider(x,z,.4); W.lamps.push({id:k,x,z,bulb,name:PLACES[k].name}); });
  /* ویرانه‌ها */
  const R=PLACES.ruins, stoneM=mat(0x99927f,{tex:'brick'});
  for(let i=0;i<14;i++){ if(i%5===0) continue; const a=i/14*Math.PI*2,x=R.x+Math.cos(a)*22,z=R.z+Math.sin(a)*22,h=3+rand()*5;
    const m=mesh(box(3,h,1.6),stoneM,x,W.height(x,z)+h/2,z,scene); m.rotation.y=-a+Math.PI/2; W.addCollider(x,z,1.6); }
  [[-10,-8],[11,-4],[0,13]].forEach(([dx,dz],i)=>{ const x=R.x+dx,z=R.z+dz,m=mesh(box(1.4,2.6,.6),mat(0x6a7884,{tex:'rock',emissive:0x0a2030}),x,W.height(x,z)+1.3,z,scene); W.addCollider(x,z,.8); W.stones.push({i,x,z,mesh:m}); });
  /* معدن */
  const Q=PLACES.quarry;
  for(let i=0;i<22;i++){ const a=i/22*Math.PI*2; if(Math.sin(a)<-.75) continue; const x=Q.x+Math.cos(a)*34,z=Q.z+Math.sin(a)*34,s=3+rand()*3;
    mesh(new THREE.DodecahedronGeometry(s,1),mat(0x857d72,{tex:'rock'}),x,W.height(x,z)+s*.4,z,scene); W.addCollider(x,z,s*.85); }
  /* اردوگاه خاکستر */
  const C=PLACES.camp;
  for(let i=0;i<5;i++){ const a=i*1.3,x=C.x+Math.cos(a)*16,z=C.z+Math.sin(a)*16,y=W.height(x,z); mesh(cone(3.4,4,6),mat(0x4a4448),x,y+2,z,scene); W.addCollider(x,z,2.6); }
  mesh(cone(.8,1.6,7),new THREE.MeshBasicMaterial({color:0xff6a2a}),C.x,W.height(C.x,C.z)+.8,C.z,scene);
  /* کنام */
  const D=PLACES.den;
  for(let i=0;i<7;i++){ const a=Math.PI*(1+i/6),x=D.x+Math.cos(a)*9,z=D.z+Math.sin(a)*9,s=2.5+rand()*2; mesh(new THREE.DodecahedronGeometry(s,1),mat(0x6f6a62,{tex:'rock'}),x,W.height(x,z)+s*.3,z,scene); W.addCollider(x,z,s*.85); }
  /* مه‌گل‌ها */
  const spots=[];
  for(let i=0;i<500&&spots.length<34;i++){ const zone=[PLACES.forest,PLACES.marsh,PLACES.forest,PLACES.village][spots.length%4];
    const a=rand()*7,r=zone===PLACES.village?66+rand()*30:12+rand()*zone.r*.8,x=zone.x+Math.cos(a)*r,z=zone.z+Math.sin(a)*r,h=W.height(x,z); if(h>.3) spots.push([x,h,z]); }
  for(const [x,h,z] of spots){ const g=new THREE.Group(); g.position.set(x,h,z); scene.add(g);
    mesh(cyl(.04,.04,.7,4),mat(0x3f7a4a,{tex:null}),0,.35,0,g); mesh(new THREE.OctahedronGeometry(.25),new THREE.MeshBasicMaterial({color:0x9fd8ff}),0,.85,0,g); W.herbs.push({x,z,g,t:0}); }
  /* منابع: هیزم و سنگ */
  const add=(type,cx,cz,count,r0,r1)=>{ for(let i=0,n=0;i<300&&n<count;i++){ const a=rand()*7,r=r0+rand()*(r1-r0),x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r,h=W.height(x,z); if(h<.4||roadDist(x,z)<3) continue; n++;
    const g=new THREE.Group(); g.position.set(x,h,z); scene.add(g);
    if(type==='wood') for(const [ox,oy] of [[-.4,.3],[.4,.3],[0,.85]]){ const l=mesh(cyl(.32,.32,2.2,10),mat(0x8a5f3a,{tex:'wood'}),ox,oy,0,g); l.rotation.x=Math.PI/2; }
    else for(const [ox,oz,s] of [[0,0,.8],[.8,.3,.5],[-.6,.5,.45]]) mesh(new THREE.DodecahedronGeometry(s,0),mat(0xb0aca2,{tex:'rock'}),ox,s*.6,oz,g);
    W.nodes.push({type,x,z,g,t:0}); } };
  add('wood',0,0,10,68,105); add('wood',PLACES.forest.x,PLACES.forest.z+45,10,5,50); add('stone',0,0,8,68,110); add('stone',PLACES.quarry.x,PLACES.quarry.z,12,6,28);
};
W.mapImage=function(){
  const n=300,c=document.createElement('canvas'); c.width=c.height=n; const g=c.getContext('2d'),img=g.createImageData(n,n);
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){ const x=i/n*W.SIZE-W.HALF,z=j/n*W.SIZE-W.HALF,h=W.height(x,z), col=h<0?new THREE.Color(0x23464f):groundColor(x,z,h), shade=1+Math.max(-.3,Math.min(.3,(W.height(x-3,z-3)-h)*-.09)), k=(j*n+i)*4;
    img.data[k]=col.r*255*shade; img.data[k+1]=col.g*255*shade; img.data[k+2]=col.b*255*shade; img.data[k+3]=255; }
  g.putImageData(img,0,0); return c;
};
