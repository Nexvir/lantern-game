'use strict';
/* روستا: ساخت و ارتقا، دیوار و دروازه، حمله‌ها */
const WALL_R=52;
const BUILDS={
  houses:{name:'خانه‌ها',desc:'اهالی بیشتر؛ ظرفیت سرباز +۱ و مالیات روزانه',max:3,cost:l=>({coins:60*l,wood:6*l,stone:2*l})},
  walls:{name:'دیوار و دروازه',desc:'۱: پرچین چوبی · ۲: دیوار سنگی با برج کماندار',max:2,cost:l=>l===1?{coins:80,wood:14,stone:0}:{coins:220,wood:10,stone:24}},
  barracks:{name:'سربازخانه',desc:'استخدام و آموزش سرباز؛ هر سطح ۳ جای تازه و یک درجه آموزش',max:3,cost:l=>({coins:90*l,wood:8*l,stone:4*l})},
  keep:{name:'دژ',desc:'۱: تالار سنگی · ۲: دژ بلند؛ استقامت روستا و جان سربازان بیشتر',max:2,cost:l=>({coins:250*l,wood:12*l,stone:18*l})},
  market:{name:'بازار',desc:'درآمد روزانه بیشتر و خرید هیزم و سنگ',max:2,cost:l=>({coins:100*l,wood:8*l,stone:3*l})},
  garden:{name:'باغ گیاهان',desc:'هر روز مه‌گل می‌دهد',max:2,cost:l=>({coins:50*l,wood:5*l,stone:3*l})},
  forge:{name:'کوره آهنگری',desc:'سقف تیزکردن سلاح بالاتر (+۲ در هر سطح)',max:2,cost:l=>({coins:120*l,wood:6*l,stone:10*l})}
};
const HOUSE_SPOTS=[[-18,-14,.4],[16,-18,-.3],[22,10,1.6],[-20,14,-1.4],[10,28,3.1],[10,-34,0]];
const EXTRA_HOUSES=[[34,-10,-1.2],[-38,-8,1.3],[-14,38,2.8],[34,14,-1.8],[-36,-24,.9],[2,-42,0]];
const V={groups:{},gates:[],integrity:100,raid:null,scene:null,maxIntegrity(){ return 200+S.village.keep*120; }};
function house(g,x,z,ry,tag){ const h=new THREE.Group(); h.position.set(x,W.height(x,z),z); h.rotation.y=ry; g.add(h);
  mesh(box(8,4,6),mat(0xc2ab86,{tex:'ground'}),0,2,0,h); mesh(box(8.3,.5,6.3),mat(0x8d877d,{tex:'brick'}),0,.25,0,h);
  for(const sx of [-4,0,4]) mesh(box(.25,4,.15),mat(0x5a3d28,{tex:'wood'}),sx*.98,2,3.02,h);
  const roof=mesh(cone(6,3.6,4),mat(0x8a3f2c,{tex:'roof'}),0,5.8,0,h); roof.rotation.y=Math.PI/4; roof.scale.z=.8;
  mesh(box(.8,2,.8),mat(0x8d877d,{tex:'brick'}),2.4,6,-1,h); mesh(box(1.4,2.4,.2),mat(0x6a4a2a,{tex:'wood'}),0,1.2,3.08,h);
  mesh(box(1,1,.2),mat(0x332200,{tex:null,emissive:0xd99a3c}),2.3,2.3,3.08,h);
  for(const d of [-2.6,0,2.6]) W.addCollider(x+Math.cos(ry)*d,z-Math.sin(ry)*d,3,tag); }
function gateAngles(){ return ROAD_KEYS.map(k=>{ const b=PLACES[k]; const p=roadPoint(k,WALL_R/Math.hypot(b.x,b.z)); return Math.atan2(p.z,p.x); }); }
const MAKE={
  houses(g,l,tag){ EXTRA_HOUSES.slice(0,l*2).forEach(h=>house(g,h[0],h[1],h[2],tag)); },
  walls(g,l,tag){
    V.gates=[]; if(!l) return; const angs=gateAngles(), gap=6.2/WALL_R, n=110, stone=mat(0x9d968a,{tex:'brick'}), wood=mat(0x7a5434,{tex:'wood'});
    for(let i=0;i<n;i++){ const a=i/n*Math.PI*2; if(angs.some(q=>Math.abs(Math.atan2(Math.sin(a-q),Math.cos(a-q)))<gap)) continue;
      const x=Math.cos(a)*WALL_R,z=Math.sin(a)*WALL_R,y=W.height(x,z);
      if(l===1){ for(let k=-1;k<=1;k++){ const q=a+k*.019,px=Math.cos(q)*WALL_R,pz=Math.sin(q)*WALL_R; mesh(cyl(.45,.5,3.8,7),wood,px,y+1.9,pz,g); mesh(cone(.45,.7,7),wood,px,y+4.1,pz,g); } }
      else { const w=mesh(box(1.8,5.6,3.3),stone,x,y+2.8,z,g); w.rotation.y=-a; if(i%2) mesh(box(1.8,.9,1.4),stone,x,y+6,z,g).rotation.y=-a; }
      W.addCollider(x,z,1.7,tag); }
    for(const q of angs){
      for(const s of [-1,1]){ const a=q+s*gap,x=Math.cos(a)*WALL_R,z=Math.sin(a)*WALL_R,y=W.height(x,z),h=l===1?5:9;
        if(l===1) mesh(cyl(.8,.9,h,8),wood,x,y+h/2,z,g); else { mesh(cyl(2,2.3,h,12),stone,x,y+h/2,z,g); mesh(cone(2.6,3,12),mat(0x7a3326,{tex:'roof'}),x,y+h+1.5,z,g); }
        W.addCollider(x,z,l===1?.9:2.1,tag); }
      const x=Math.cos(q)*WALL_R,z=Math.sin(q)*WALL_R,y=W.height(x,z);
      const door=new THREE.Group(); door.position.set(x,y,z); door.rotation.y=-q; g.add(door);
      const dm=mat(0x5d3f24,{tex:'wood'}),iron=mat(0x333333,{tex:'metal',metal:.8}),dh=l===1?3.6:5;
      for(const s of [-1,1]){ const hinge=new THREE.Group(); hinge.position.z=s*5.4; door.add(hinge); mesh(box(.45,dh,5.35),dm,0,dh/2,-s*2.7,hinge); for(const hy of [1,dh-1]) mesh(box(.55,.25,5.1),iron,0,hy,-s*2.7,hinge); }
      if(l===2){ const top=mesh(box(1.8,1.4,11),stone,x,y+6.3,z,g); top.rotation.y=-q; }
      const hp=l===1?220:600; V.gates.push({x,z,ang:q,hp,max:hp,door}); }
  },
  barracks(g,l,tag){ if(!l) return; const x=27,z=31,y=W.height(x,z); mesh(box(10+l,3+l*.6,7),mat(0x8a6a48,{tex:'wood'}),x,y+1.5+l*.3,z,g);
    const r=mesh(cone(7.6,3,4),mat(0x3f4a5a,{tex:'roof'}),x,y+4.5+l*.6,z,g); r.rotation.y=Math.PI/4; r.scale.z=.7; for(const d of [-3,0,3]) W.addCollider(x+d,z,3.6,tag);
    for(let i=0;i<l+1;i++){ const px=x-10,pz=z-6+i*4; mesh(cyl(.12,.12,1.8,6),mat(0x6a4a30,{tex:'wood'}),px,W.height(px,pz)+.9,pz,g); mesh(cyl(.45,.45,.9,10),mat(0xc0a060,{tex:'fur'}),px,W.height(px,pz)+1.7,pz,g); W.addCollider(px,pz,.5,tag); }
    mesh(cyl(.08,.08,7,6),mat(0x444444,{tex:'metal'}),x-6,y+3.5,z+3,g); mesh(box(2,1.3,.08),mat(0x9a2e22),x-5,y+6.2,z+3,g); },
  keep(g,l,tag){ if(!l) return; const x=-28,z=28,y=W.height(x,z),stone=mat(0xa39c90,{tex:'brick'}),roof=mat(0x34465a,{tex:'roof'}),h=l===1?7:13;
    mesh(box(11,h,11),stone,x,y+h/2,z,g); for(const [dx,dz] of [[-6,-6],[6,-6],[-6,6],[6,6]]){ mesh(cyl(1.7,1.9,h+3,12),stone,x+dx,y+(h+3)/2,z+dz,g); mesh(cone(2.3,3.4,12),roof,x+dx,y+h+4.6,z+dz,g); }
    if(l===2){ mesh(box(6,6,6),stone,x,y+h+3,z,g); const t=mesh(cone(5.4,5,4),roof,x,y+h+8.5,z,g); t.rotation.y=Math.PI/4; mesh(cyl(.1,.1,5,6),mat(0x444444,{tex:'metal'}),x,y+h+13,z,g); mesh(box(3,1.8,.1),mat(0xd7902b),x+1.5,y+h+14.5,z,g); }
    mesh(box(3,4,.3),mat(0x4a3020,{tex:'wood'}),x,y+2,z-5.6,g); for(const dx of [-4,0,4]) for(const dz of [-4,0,4]) W.addCollider(x+dx,z+dz,3,tag); },
  market(g,l,tag){ const x=24,z=-32; for(let i=0;i<l*2;i++){ const px=x+(i%2)*6,pz=z+Math.floor(i/2)*-5,y=W.height(px,pz);
      mesh(box(3.6,1,1.8),mat(0x8a6036,{tex:'wood'}),px,y+.6,pz,g); for(const s of [-1.7,1.7]) mesh(cyl(.08,.08,3,6),mat(0x5a3d28,{tex:'wood'}),px+s,y+1.5,pz,g);
      mesh(box(4.2,.15,2.6),mat([0xb8402e,0x2e6f8a,0xc99a2e,0x4a7a3a][i%4]),px,y+3.1,pz,g).rotation.x=.18; for(let j=0;j<4;j++) mesh(new THREE.IcosahedronGeometry(.25,1),mat(0xd8782a,{tex:null}),px-1.2+j*.8,y+1.35,pz,g); W.addCollider(px,pz,1.8,tag); } },
  garden(g,l,tag){ for(let i=0;i<l*30;i++){ const x=-35+(i%10)*1.3,z=-31+Math.floor(i/10)*1.6,y=W.height(x,z); mesh(box(1,.25,1),mat(0x5a4028,{tex:'ground'}),x,y+.1,z,g); mesh(cone(.3,.7,5),mat(0x5f9a45,{tex:'fur'}),x,y+.55,z,g); } },
  forge(g,l,tag){ if(!l) return; const x=-15,z=4,y=W.height(x,z); mesh(box(2.4,1.6,2),mat(0x8d877d,{tex:'brick'}),x,y+.8,z,g); mesh(cyl(.4,.55,2+l,8),mat(0x55504a,{tex:'brick'}),x-.5,y+2.2+l/2,z,g); mesh(box(.9,.5,.1),new THREE.MeshBasicMaterial({color:0xff7a22}),x,y+.9,z+1.05,g);
    mesh(box(1.2,.35,.5),mat(0x555a60,{tex:'metal',metal:.9}),x+2,y+.9,z+1,g); mesh(box(.5,.8,.4),mat(0x5a3d28,{tex:'wood'}),x+2,y+.4,z+1,g); W.addCollider(x,z,1.5,tag); }
};
V.rebuild=function(id){
  const tag='b_'+id; if(V.groups[id]){ V.scene.remove(V.groups[id]); V.groups[id].traverse(o=>{ if(o.geometry) o.geometry.dispose(); if(o.material&&o.material.isMeshStandardMaterial){ const i=GFX.materials.indexOf(o.material); if(i>=0) GFX.materials.splice(i,1); o.material.dispose(); } }); W.removeTag(tag); }
  const g=new THREE.Group(); V.groups[id]=g; V.scene.add(g); MAKE[id](g,S.village[id],tag); envLevel=-1; NAV.cache.clear();
};
V.init=function(scene){ V.scene=scene; const g=new THREE.Group(); scene.add(g); HOUSE_SPOTS.forEach(h=>house(g,h[0],h[1],h[2],'core'));
  const well=new THREE.Group(); well.position.set(5,W.height(5,-5),-5); g.add(well); mesh(cyl(1.3,1.4,1.2,14),mat(0x99938a,{tex:'brick'}),0,.6,0,well); for(const s of [-1,1]) mesh(box(.2,2.6,.2),mat(0x5a3d28,{tex:'wood'}),s*1.1,1.9,0,well); mesh(cone(1.8,1,4),mat(0x7a3326,{tex:'roof'}),0,3.6,0,well); W.addCollider(5,-5,1.5);
  const bx=0,bz=-11,y=W.height(bx,bz); for(const s of [-1,1]) mesh(box(.2,2.6,.2),mat(0x5a3d28,{tex:'wood'}),bx+s*1.3,y+1.3,bz,g); mesh(box(3,1.5,.2),mat(0xa88455,{tex:'wood'}),bx,y+2,bz,g); W.addCollider(bx,bz,1.2); V.board={x:bx,z:bz};
  for(let i=0;i<8;i++){ const a=i/8*6.283+.4,x=Math.cos(a)*15,z=Math.sin(a)*15,yy=W.height(x,z); if(roadDist(x,z)<3.5) continue; mesh(cyl(.1,.14,2.4,6),mat(0x333333,{tex:'metal',metal:.7}),x,yy+1.2,z,g); mesh(new THREE.OctahedronGeometry(.25),new THREE.MeshBasicMaterial({color:0xffc060}),x,yy+2.6,z,g); }
};
V.rebuildAll=function(){ for(const k in BUILDS) V.rebuild(k); V.integrity=V.maxIntegrity(); };
const costText=c=>[c.coins&&c.coins+' سکه',c.wood&&c.wood+' هیزم',c.stone&&c.stone+' سنگ'].filter(Boolean).join('، ');
const canPay=c=>S.coins>=(c.coins||0)&&S.wood>=(c.wood||0)&&S.stone>=(c.stone||0);
const pay=c=>{ S.coins-=c.coins||0; S.wood-=c.wood||0; S.stone-=c.stone||0; };
V.menu=function(){
  const opts=Object.keys(BUILDS).map(id=>{ const b=BUILDS[id],l=S.village[id]; if(l>=b.max) return {t:b.name+' — کامل (سطح '+l+')',dis:true,f(){}};
    const c=b.cost(l+1); return {t:b.name+' → سطح '+(l+1)+' | '+costText(c)+' | '+b.desc,dis:!canPay(c)||!!V.raid,f:()=>{ pay(c); S.village[id]++; V.rebuild(id); if(id==='keep') V.integrity=V.maxIntegrity(); beep(440,.4,'square'); toast(b.name+' ساخته شد'); save(); V.menu(); }}; });
  if(S.village.market) opts.push({t:'خرید ۵ هیزم (۳۰ سکه)',dis:S.coins<30,f:()=>{ S.coins-=30; S.wood+=5; save(); V.menu(); }},{t:'خرید ۵ سنگ (۴۵ سکه)',dis:S.coins<45,f:()=>{ S.coins-=45; S.stone+=5; save(); V.menu(); }});
  opts.push({t:'بستن',f:closeModal});
  dialog('دیوان روستا','سکه '+S.coins+' · هیزم '+S.wood+' · سنگ '+S.stone+'\nهیزم از کنده‌ها و سنگ از تخته‌سنگ‌های روشن (اطراف روستا، جنگل و معدن) جمع می‌شود.',opts);
};
V.newDay=function(){ const v=S.village,coins=10+v.houses*12+v.market*30,herbs=v.garden*2; S.coins+=coins; S.herbs+=herbs; V.integrity=V.maxIntegrity(); for(const g of V.gates) g.hp=g.max; toast('روز تازه: مالیات '+coins+' سکه'+(herbs?' و '+herbs+' مه‌گل':'')); };
/* حمله */
V.startRaid=function(kind){
  if(V.raid) return; const angs=gateAngles(), a=angs[[0,2,1,3][S.raids%4]], list=[];
  const big={wolves:Array(16).fill('wolfpack'),monsters:[...Array(9).fill('drowned'),'ogre','ogre'],army:[...Array(9).fill('ashen'),...Array(5).fill('archer'),'warlord']};
  const comp=big[kind]||(kind==='siege'?['ashen','ashen','ashen','ashen','ashen','ashen','ashen','hound','hound','warlord']:kind==='story'?['ashen','ashen','hound','hound','ashen']:['ashen','archer','hound','hound',...Array(Math.min(4,S.raids)).fill('ashen')]);
  comp.forEach((k,i)=>{ const r=WALL_R+22+(i%5)*4,q=a+((i%5)-2)*.06,e=spawn(k,Math.cos(q)*r,Math.sin(q)*r); e.raid=true; e.aggro=true; e.angle=a; list.push(e); });
  V.raid={kind,list,a}; V.integrity=V.maxIntegrity(); beep(110,1.5,'sawtooth',.14);
  const dir={forest:'شمال',marsh:'شرق',ruins:'غرب',quarry:'جنوب'}[ROAD_KEYS[angs.indexOf(a)]];
  toast((({wolves:'🐺 گلهٔ گرگ‌ها! ',monsters:'👹 لشکر هیولاها! ',army:'🔥 لشکر خاکستر! '})[kind]||'')+'⚔ حمله از دروازه '+dir+'! به روستا برگرد');
};
V.endRaid=function(win){
  const r=V.raid; if(!r) return; V.raid=null;
  for(const e of r.list){ const i=enemies.indexOf(e); if(i>=0){ scene.remove(e.m); enemies.splice(i,1); } }
  for(const g of V.gates) g.hp=g.max;
  if(win){ S.raids++; const c=60+S.raids*10; S.coins+=c; toast('روستا ایستاد! +'+c+' سکه'); beep(660,.8,'triangle'); storyRaidWon(r.kind); }
  else { const lost=Math.floor(S.coins*.3); S.coins-=lost; S.wood=Math.floor(S.wood*.7); dialog('روستا غارت شد','مهاجمان '+lost+' سکه و مقداری هیزم بردند. دیوار و سرباز بیشتر بساز و دوباره آماده شو.',[{t:'باشد.',f:closeModal}]); }
  V.integrity=V.maxIntegrity(); save();
};
let towerCd=0;
V.update=function(dt){
  if(!V.raid) return;
  towerCd-=dt; if(S.village.walls===2&&towerCd<=0){ towerCd=1.1; const e=V.raid.list.find(e=>e.hp>0&&V.gates.some(g=>dist(e.x,e.z,g.x,g.z)<30)); if(e){ const g=V.gates.slice().sort((a,b)=>dist(e.x,e.z,a.x,a.z)-dist(e.x,e.z,b.x,b.z))[0]; arrow(g.x,W.height(g.x,g.z)+8,g.z,e); hurtEnemy(e,14,0,'ally'); } }
  if(V.raid&&V.raid.list.every(e=>e.hp<=0)) V.endRaid(true);
  else if(V.raid&&V.integrity<=0) V.endRaid(false);
};
