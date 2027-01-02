'use strict';
/* سربازان و گرگ همراه */
const A={soldiers:[],wolf:null,follow:false,howlCd:0};
function arrow(x,y,z,e){ const ey=e.m.position.y+1.6,t=.18; particle(x,y,z,(e.x-x)/t,(ey-y)/t,(e.z-z)/t,0xffe0a0,t); }
/* ---- سرباز: زره و سلاح بر اساس درجه ----
   درجه ۰ تازه‌کار: لباس ساده · ۱ جلیقه‌ی چرمی · ۲ زره‌ی زنجیری و خود · ۳ زره‌ی صفحه‌ای با شانه‌بند و کلاهخود کاکلدار
   سلاح: نیزه (درجه ۰–۱) → تبر (درجه ۲) → شمشیر (درجه ۳). کماندار در درجه ۳ شمشیر کمری می‌گیرد. */
const SOLDIER_NAMES=['آرش','تهمتن','گرشاسب','زریر','گودرز','گیو','فریبرز','بیژن','پیران','توس','سام','نریمان','کاوه','سهراب','گشتاسب','هومان','شیدوش','فرهاد','بابک','پرهام','پیروز','جمشید','خسرو','داریوش','رامین','مانی','مهرداد','اردشیر','ارسلان','آذرباد','بهزاد','فرزاد','کامیار','ایرج','منوچهر','نوذر','طوس','اشکان','بهرود','دادمهر','سیامک','شاپور','مازیار','ورهرام','یزدگرد','هرمز'];
function soldierName(type){
  const used=S.army.map(x=>x.name).filter(Boolean).map(n=>n.split(' (')[0]), free=SOLDIER_NAMES.find(n=>!used.includes(n));
  return (free||SOLDIER_NAMES[used.length%SOLDIER_NAMES.length]+' دوم')+(type==='bow'?' (کماندار)':' (نیزه‌دار)');
}
/* سرباز با مدل GLB: بدن از worker-base، زره‌ی درجه، سلاح به دست (Grip.R) یا کمر */
function soldierModel(type,rank){
  /* سرباز بدنِ خودش را دارد (soldier-base)؛ تا آماده شدنش، مدل رویه‌ای زره‌پوش به جای بدن کارگر */
  if(!MODELS.src['soldier-base']) return soldierModelProc(type,rank);
  const g=MODELS.make('soldier-base'), u=g.userData; u.glb=true;
  if(rank>=1) MODELS.attachNode('armor-tier'+Math.min(3,rank),MODELS.bone(g,'Chest')||g);
  const hand=MODELS.bone(g,'Grip.R')||u.arms[0], hips=MODELS.bone(g,'Hips')||g;
  const handL=MODELS.bone(g,'Hand.L')||u.arms[1];
  if(type==='spear'){ MODELS.attachNode(rank<=1?'weapon-spear':rank===2?'weapon-axe':'weapon-sword',hand); if(MODELS.src['weapon-shield']) MODELS.clonePlace('weapon-shield',handL,0,0,0,Math.PI/2,1); }
  else if(MODELS.src['weapon-bow']){ MODELS.clonePlace('weapon-bow',handL,0,0,0,0,1); if(rank>=3) MODELS.attachNode('weapon-shortsword',hips); }
  else { const b=mesh(new THREE.TorusGeometry(.6,.04,5,14,Math.PI),mat(0x6a4a30,{tex:'wood'}),0,-.7,.25,u.arms[1]); b.rotation.set(0,Math.PI/2,-Math.PI/2);
    if(rank>=3) MODELS.attachNode('weapon-shortsword',hips); }
  if(type==='spear'&&rank===0&&!MODELS.src['weapon-shield']) mesh(box(.1,.9,.7),mat(0x6a2a22,{tex:'wood'}),-.12,-.6,.2,u.arms[1]);
  return g;
}
function soldierModelProc(type,rank){
  const g=humanoid({cloth:type==='spear'?0x2e5a86:0x3f6a3a,hair:0x2a1c10}),u=g.userData;
  const steel=mat(0xb8bec6,{tex:'metal',metal:.85,rough:.55}), wood=mat(0x6a4a30,{tex:'wood'}), leather=mat(0x6b4a2a,{tex:'fur'});
  const chain=mat(0x9aa3ad,{tex:'metal',metal:.8,rough:.45}), plate=mat(0x3a4a6a,{tex:'metal',metal:.6,rough:.5}), gold=mat(0xd7a23b,{tex:'metal',metal:.9}), red=mat(0xb8302a);
  if(rank>=1){ mesh(box(.98,1.02,.6),leather,0,1.5,0,u.body); mesh(box(.3,.08,.62),mat(0x4a3020),0,2.0,0,u.body); }
  if(rank>=2){ mesh(box(1.0,1.04,.62),chain,0,1.5,0,u.body); mesh(box(.6,.3,.58),chain,0,.62,0,u.body);
    mesh(new THREE.SphereGeometry(.3,10,8),steel,0,2.5,0,u.body).scale.set(1,.7,1); mesh(box(.46,.28,.08),chain,0,2.3,-.28,u.body); }
  if(rank>=3){ mesh(box(1.08,1.1,.68),plate,0,1.5,0,u.body); for(const y of [1.1,1.5,1.9]) mesh(box(1.1,.05,.72),gold,0,y,0,u.body);
    for(const sx of [-.62,.62]) mesh(new THREE.SphereGeometry(.24,10,8),plate,sx,2.08,0,u.body);
    mesh(new THREE.SphereGeometry(.32,10,8),steel,0,2.52,0,u.body).scale.set(1,.75,1); mesh(box(.1,.32,.55),red,0,2.9,0,u.body); }
  const hand=new THREE.Group(); hand.position.set(0,-.8,.1); u.arms[0].add(hand);
  if(type==='spear'&&rank<=1){ mesh(cyl(.05,.05,2.8,5),wood,0,0,.7,hand).rotation.x=Math.PI/2; mesh(cone(.1,.4,5),steel,0,0,2.2,hand).rotation.x=Math.PI/2;
    mesh(box(.1,.9,.7),mat(0x6a2a22,{tex:'wood'}),-.12,-.6,.2,u.arms[1]); if(rank===1) mesh(box(.1,.9,.7),steel,-.12,-.6,.2,u.arms[1]); }
  else if(type==='spear'&&rank===2){ mesh(cyl(.05,.05,2.2,5),wood,0,0,.6,hand).rotation.x=Math.PI/2; const ax=mesh(box(.08,.7,.5),steel,0,0,1.8,hand); ax.rotation.x=0; mesh(box(.1,.3,.2),steel,0,.45,1.6,hand); }
  else if(type==='spear'){ mesh(box(.05,.09,1.4),steel,0,0,1.0,hand); mesh(box(.3,.08,.1),gold,0,0,.25,hand); mesh(cyl(.05,.05,.5,5),leather,0,0,-.1,hand).rotation.x=Math.PI/2; }
  else { const b=mesh(new THREE.TorusGeometry(.6,.04,5,14,Math.PI),wood,0,-.7,.25,u.arms[1]); b.rotation.set(0,Math.PI/2,-Math.PI/2);
    if(rank>=3) mesh(box(.06,.08,.8),steel,.48,1,-.2,u.body); }
  return g;
}
const POSTS=[[0,-40],[40,4],[-40,8],[6,40],[5,-40],[40,9],[-40,3],[0,40],[16,22],[-6,18],[12,-24],[-22,2]];
A.sync=function(){
  for(const s of A.soldiers) scene.remove(s.m); A.soldiers=[];
  S.army.forEach((d,i)=>{ d.name=d.name||soldierName(d.type); const m=soldierModel(d.type,d.rank),[px,pz]=POSTS[i%POSTS.length]; if(!m.userData.glb) part(m.userData,.9,.18,.54,COLORS[i%6],0,1.15,0); if(i%3===1&&!m.userData.glb) part(m.userData,.3,.28,.1,0x3a2414,0,2.08,.22); m.scale.setScalar(.94+(i%4)*.04); m.position.set(px,W.height(px,pz),pz); scene.add(m);
    const max=70+d.rank*40+S.village.keep*25+(d.type==='spear'?30:0);
    const s={d,m,x:px,z:pz,px,pz,hp:max,max,cd:0,walk:0,isAlly:true,hurt(n){ this.hp-=n; if(this.hp<=0) A.fall(this); }}; A.soldiers.push(s); });
};
A.fall=function(s){ const i=S.army.indexOf(s.d); if(i>=0) S.army.splice(i,1); scene.remove(s.m); A.soldiers.splice(A.soldiers.indexOf(s),1); toast('یک سرباز از پا افتاد'); save(); };
A.cap=()=>S.village.barracks*3+S.village.houses;
A.barracksMenu=function(){
  if(!S.village.barracks) return dialog('فرمانده سیاوش','بدون سربازخانه نمی‌توانم کسی را آموزش بدهم. از دیوان روستا (B) بسازش.',[{t:'باشد.',f:closeModal}]);
  const counts=S.army.reduce((a,d)=>(a[d.type]++,a),{spear:0,bow:0}), full=S.army.length>=A.cap();
  const hire=(type,cost)=>({t:'استخدام '+(type==='spear'?'نیزه‌دار (سخت‌جان)':'کماندار (از دور)')+'\n'+cost+' سکه · ۲ هیزم',dis:full||S.coins<cost||S.wood<2,f:()=>{ S.coins-=cost; S.wood-=2; S.army.push({type,rank:0}); A.sync(); beep(500,.2,'square'); save(); A.barracksMenu(); }});
  const low=S.army.filter(d=>d.rank<S.village.barracks).sort((a,b)=>a.rank-b.rank)[0], c=low?40+low.rank*40:0;
  dialog('فرمانده سیاوش','سربازان: '+S.army.length+'/'+A.cap()+' · نیزه‌دار '+counts.spear+' · کماندار '+counts.bow+'\nبرای همراهی یا نگهبانی کلید G',[
    {sec:'استخدام'},
    hire('spear',50),hire('bow',60),
    {sec:'آموزش'},
    {t:low?'آموزش یک '+(low.type==='spear'?'نیزه‌دار':'کماندار')+' به درجه '+(low.rank+1)+'\n'+c+' سکه':'همه تا سقف سربازخانه آموزش دیده‌اند',dis:!low||S.coins<c,f:()=>{ S.coins-=c; low.rank++; A.sync(); beep(700,.3,'square'); save(); A.barracksMenu(); }},
    {t:'بستن',cls:'ghost',f:closeModal}]);
};
function walkTo(o,tx,tz,sp,dt,rad){ if(Math.hypot(tx-o.x,tz-o.z)<.3) return false;
  const i=Math.round(o.x/NAV.c),j=Math.round(o.z/NAV.c),stuck=NAV.blocked(i,j); let wx,wz;
  if(stuck){ const f=NAV.free(i,j); wx=f[0]*NAV.c; wz=f[1]*NAV.c; } else [wx,wz]=NAV.next(o,tx,tz);
  const dx=wx-o.x,dz=wz-o.z,l=Math.hypot(dx,dz); if(l<.1) return false; const p={x:o.x+dx/l*Math.min(l,sp*dt),z:o.z+dz/l*Math.min(l,sp*dt)}; if(!stuck) W.resolve(p,rad||.4); o.x=p.x; o.z=p.z; o.m.rotation.y=Math.atan2(dx,dz); return true; }
function foeNear(x,z,r){ let b=null,bd=r; for(const e of enemies){ if(e.hp<=0) continue; const d=dist(e.x,e.z,x,z); if(d<bd){ bd=d; b=e; } } return b; }
A.update=function(dt){
  const hp=hero.position,inCombat=enemies.some(e=>e.aggro&&e.hp>0&&dist(e.x,e.z,hp.x,hp.z)<45);
  let slot=0;
  for(const s of A.soldiers.slice()){
    s.cd-=dt; const bow=s.d.type==='bow', following=A.follow&&slot<4;
    let tx=s.px,tz=s.pz;
    if(following){ const a=P.yaw+Math.PI+(slot-1.5)*.55; tx=hp.x+Math.sin(a)*4.5; tz=hp.z+Math.cos(a)*4.5; slot++;
      if(dist(s.x,s.z,hp.x,hp.z)>40){ s.x=tx; s.z=tz; } }
    /* هنگام حمله همه پشت دروازه زیر حمله صف می‌کشند */
    if(V.raid&&!following){ const a=V.raid.a,n=A.soldiers.indexOf(s),side=((n%6)-2.5)*1.8,r=WALL_R-(bow?9:4)-Math.floor(n/6)*3; tx=Math.cos(a)*r-Math.sin(a)*side; tz=Math.sin(a)*r+Math.cos(a)*side; }
    let foe=foeNear(s.x,s.z,V.raid?(bow?28:16):(bow?22:15));
    if(foe&&following&&dist(foe.x,foe.z,hp.x,hp.z)>30) foe=null;
    if(foe&&!following&&!V.raid&&dist(foe.x,foe.z,s.px,s.pz)>30) foe=null;
    let moving=false, reach=bow?18:2.8+(foe?foe.k.r:0);
    if(foe){ const d=dist(s.x,s.z,foe.x,foe.z); if(d>reach) moving=walkTo(s,foe.x,foe.z,6.5,dt,V.raid?0:.4);
      else { s.m.rotation.y=Math.atan2(foe.x-s.x,foe.z-s.z); if(s.cd<=0){ s.cd=bow?1.7:1.2; s.swing=.3; if(bow) arrow(s.x,s.m.position.y+1.8,s.z,foe); hurtEnemy(foe,(bow?9:12)+s.d.rank*(bow?5:7),0,'ally'); } } }
    else { moving=walkTo(s,tx,tz,dist(s.x,s.z,tx,tz)>10?11:6,dt,V.raid?0:.4); if(!inCombat) s.hp=Math.min(s.max,s.hp+6*dt); }
    s.swing=Math.max(0,(s.swing||0)-dt); const u=s.m.userData; if(moving) s.walk+=dt*9;
    u.legs[0].rotation.x=moving?Math.sin(s.walk)*.6:0; u.legs[1].rotation.x=-u.legs[0].rotation.x; u.arms[bow?1:0].rotation.x=s.swing>0?-1.5:0;
    s.m.position.set(s.x,W.height(s.x,s.z),s.z);
  }
  A.howlCd-=dt; const w=A.wolf; if(!w) return;
  const tamed=S.wolf.tamed, u=w.m.userData;
  if(w.down>0){ w.down-=dt; w.m.rotation.z=1.3; if(w.down<=0){ w.hp=w.max(); w.m.rotation.z=0; toast('زغال دوباره برخاست'); } w.m.position.set(w.x,W.height(w.x,w.z)+.3,w.z); return; }
  let moving=false; w.cd-=dt;
  if(tamed){
    if(dist(w.x,w.z,hp.x,hp.z)>55&&!w.stay){ w.x=hp.x+2; w.z=hp.z+2; }
    const foe=P.target&&P.target.hp>0&&dist(P.target.x,P.target.z,hp.x,hp.z)<28?P.target:foeNear(hp.x,hp.z,14);
    if(foe&&foe.aggro&&!w.stay){ if(dist(w.x,w.z,foe.x,foe.z)>2+foe.k.r) moving=walkTo(w,foe.x,foe.z,13,dt,.6); else if(w.cd<=0){ w.cd=1; w.lunge=.25; hurtEnemy(foe,22+S.lvl*5,foe.k.elite?0:.35,'ally'); } }
    else if(!w.stay&&dist(w.x,w.z,hp.x,hp.z)>4) moving=walkTo(w,hp.x,hp.z,dist(w.x,w.z,hp.x,hp.z)>12?13:7,dt,.6);
    if(!inCombat) w.hp=Math.min(w.max(),w.hp+10*dt);
  }
  w.lunge=Math.max(0,(w.lunge||0)-dt); if(moving) w.walk+=dt*12;
  u.legs.forEach((l,i)=>l.rotation.x=moving?Math.sin(w.walk+(i%3?3.14:0))*.7:0); u.body.position.z=w.lunge*3;
  w.m.position.set(w.x,W.height(w.x,w.z),w.z);
};
A.makeWolf=function(){
  const m=MODELS.make('zaghal')||A.procWolf(), u=m.userData;
  const d=PLACES.den, x=S.wolf.tamed?hero.position.x+3:d.x, z=S.wolf.tamed?hero.position.z+2:d.z;
  m.position.set(x,W.height(x,z),z); scene.add(m);
  A.wolf={m,x,z,cd:0,walk:0,down:0,stay:false,isAlly:true,max:()=>220+S.lvl*30,hp:220+S.lvl*30,hurt(n){ this.hp-=n; if(this.hp<=0&&this.down<=0){ this.down=18; toast('زغال زخمی شد؛ کمی بعد برمی‌خیزد'); } }};
};
A.procWolf=function(){ const m=beast(0x2c2a2e,0xffa030); m.scale.setScalar(1.45); mesh(box(.95,.8,.55),mat(0x9a5a28,{tex:'fur'}),0,1.15,.6,m.userData.body); return m; };
A.howl=function(){ const w=A.wolf; if(!S.wolf.tamed||!w||w.down>0) return; if(A.howlCd>0){ toast('زوزه هنوز آماده نیست'); return; } A.howlCd=18; beep(300,1.2,'sawtooth',.12); toast('زوزه زغال!');
  for(const e of enemies.slice()) if(e.hp>0&&dist(e.x,e.z,w.x,w.z)<13) hurtEnemy(e,25,e.k.elite?0:2.5,'ally'); };
