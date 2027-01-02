'use strict';
/* نسخه ۳: مسیریابی، نام و جان، کارگرها، مأموریت‌ها، شمشیر ویژه، هویت شخصیت‌ها */

/* ---- مسیریابی A* روی برخوردها ---- */
const NAV={c:1.5,cache:new Map(),
  blocked(i,j){ const k=i+','+j; let b=this.cache.get(k); if(b!==undefined) return b; const x=i*this.c,z=j*this.c,cx=Math.floor(x/10),cz=Math.floor(z/10); b=false;
    for(let a=cx-1;a<=cx+1;a++) for(let d=cz-1;d<=cz+1;d++) for(const o of W.colliders.get(a+','+d)||[]) if(Math.hypot(x-o.x,z-o.z)<o.r+.5) b=true;
    this.cache.set(k,b); return b; },
  free(i,j){ for(let r=0;r<9;r++) for(let a=-r;a<=r;a++) for(let b=-r;b<=r;b++) if(Math.max(Math.abs(a),Math.abs(b))===r&&!this.blocked(i+a,j+b)) return [i+a,j+b]; return [i,j]; },
  clear(x,z,tx,tz){ const n=Math.ceil(Math.hypot(tx-x,tz-z)); for(let k=1;k<=n;k++) if(this.blocked(Math.round((x+(tx-x)*k/n)/this.c),Math.round((z+(tz-z)*k/n)/this.c))) return false; return true; },
  path(x,z,tx,tz){ const c=this.c,s=this.free(Math.round(x/c),Math.round(z/c)),g=this.free(Math.round(tx/c),Math.round(tz/c)),h=(i,j)=>Math.hypot(i-g[0],j-g[1]);
    const open=[{i:s[0],j:s[1],g:0,f:h(...s),p:null}],seen=new Map([[s+'',0]]); let best=open[0];
    for(let it=0;it<3000&&open.length;it++){ let m=0; for(let k=1;k<open.length;k++) if(open[k].f<open[m].f) m=k; const n=open[m]; open[m]=open[open.length-1]; open.pop();
      if(h(n.i,n.j)<h(best.i,best.j)) best=n; if(n.i===g[0]&&n.j===g[1]) break;
      for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++){ if(!a&&!b) continue; const i=n.i+a,j=n.j+b; if(this.blocked(i,j)||(a&&b&&(this.blocked(n.i+a,n.j)||this.blocked(n.i,n.j+b)))) continue;
        const cost=n.g+(a&&b?1.41:1),key=i+','+j; if(seen.has(key)&&seen.get(key)<=cost) continue; seen.set(key,cost); open.push({i,j,g:cost,f:cost+h(i,j),p:n}); } }
    const out=[]; for(let n=best;n;n=n.p) out.unshift([n.i*c,n.j*c]); return out; },
  /* نقطهٔ بعدی که باید به سمتش رفت */
  next(o,tx,tz){
    if(this.clear(o.x,o.z,tx,tz)){ o.path=null; return [tx,tz]; }
    if(!o.path||clock>o.repath||Math.hypot(tx-o.pg[0],tz-o.pg[1])>4){ o.path=this.path(o.x,o.z,tx,tz); o.pg=[tx,tz]; o.repath=clock+1.5+Math.random(); }
    while(o.path.length>1&&Math.hypot(o.path[0][0]-o.x,o.path[0][1]-o.z)<1) o.path.shift();
    return o.path[0]||[tx,tz]; }
};

/* ---- نام و نوار جان بالای سر ---- */
function tag(m,name,hp,max,color){
  let s=m.userData.tag; if(!s){ const c=document.createElement('canvas'); c.width=256; c.height=64; s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false})); s.c=c; m.add(s); m.userData.tag=s; }
  const k=1/m.scale.x; s.scale.set(2.6*k,.65*k,1); s.position.y=m.userData.float?3.7:3.25+(m.scale.x>1.3?.7:0)*k;
  s.visible=dist(m.position.x,m.position.z,hero.position.x,hero.position.z)<34;
  const key=name+Math.ceil(hp)+'/'+Math.ceil(max); if(s.key===key) return; s.key=key;
  const g=s.c.getContext('2d'); g.clearRect(0,0,256,64); g.font='bold 26px Tahoma'; g.textAlign='center'; g.lineWidth=5; g.strokeStyle='#000'; g.strokeText(name,128,28); g.fillStyle='#fff'; g.fillText(name,128,28);
  g.fillStyle='#200'; g.fillRect(38,38,180,18); g.fillStyle=color; g.fillRect(38,38,180*Math.max(0,hp/max),18); g.fillStyle='#fff'; g.font='bold 15px Tahoma'; g.fillText(Math.ceil(Math.max(0,hp))+' HP',128,52);
  s.material.map.needsUpdate=true;
}

function hideTag(m){ if(m&&m.userData.tag) m.userData.tag.visible=false; }

/* ---- هویت ---- */
const NAMES=['بردیا','کاوه','آرش','سام','نیما','مانی','تورج','بهمن','رامین','سهراب','ماهور','یزدان'];
const WORKER_NAMES=['حسن','گلی','قاسم','سارا','مراد','زری','اکبر','ننه‌جان'];
const COLORS=[0x8a3a2a,0xc99a2e,0x2e6f8a,0x6a3f7a,0x3f7a3a,0xb8b0a0];
function part(u,w,h,d,c,x,y,z){ return mesh(box(w,h,d),mat(c),x,y,z,u.body); }
const LOOK={
  elder(m,u){ part(u,.34,.5,.12,0xe8e4da,0,1.96,.26); mesh(cyl(.06,.06,2.6,6),mat(0x6a4a30),.75,1.3,.2,u.body); m.scale.set(1,.92,1); },
  healer(m,u){ part(u,.56,.24,.56,0x7fbf5a,0,2.52,0); part(u,.5,.35,.4,0xa88455,-.6,.95,.1); part(u,.9,.9,.56,0x9fd080,0,.75,0); },
  smith(m,u){ part(u,.7,1.1,.1,0x3a2414,0,1.2,.3); part(u,.45,.3,.3,0x888c92,.65,.85,.25); m.scale.set(1.25,1.02,1.2); },
  captain(m,u){ part(u,.54,.28,.54,0xc8ccd2,0,2.5,0); part(u,.12,.4,.5,0xc0302a,0,2.85,0); part(u,.95,1.4,.1,0x8a1f1f,0,1.3,-.32); m.scale.setScalar(1.12); },
  hunter(m,u){ part(u,.16,.8,.16,0xb04a20,0,1.95,-.3); part(u,.5,.12,.5,0x3f5a2a,0,2.56,0); part(u,.08,1.5,.08,0x6a4a30,-.3,1.7,-.36).rotation.z=.6; },
  widow(m,u){ part(u,.56,.7,.2,0x2a2038,0,2.25,-.25); part(u,.95,1,.62,0x54486a,0,.7,0); m.scale.set(.92,.97,.92); },
  miller(m,u){ part(u,.6,.22,.6,0xf2eee2,0,2.56,0); part(u,.9,.6,.3,0xd8d0bc,0,1.3,.3); m.scale.set(1.2,.95,1.15); }
};

/* ---- شمشیر ویژه ---- */
function equipSword(){ const w=hero.userData.weapon; if(w.userData.sun) return; w.userData.sun=true; while(w.children.length) w.remove(w.children[0]);
  const glow=new THREE.MeshBasicMaterial({color:0xffe27a});
  mesh(box(.1,.16,2.1),glow,0,0,1.35,w); mesh(cone(.12,.4,4),glow,0,0,2.6,w).rotation.x=Math.PI/2;
  mesh(box(.7,.14,.14),mat(0xd7902b),0,0,.25,w); mesh(cyl(.06,.06,.5,6),mat(0x4a2a18),0,0,0,w).rotation.x=Math.PI/2; }

/* ---- مأموریت‌های تازه (کم و زیاد) ---- */
const MISSIONS=[
  ['گشت جنگل','forest',{hound:3}],['کمین کمانداران','ruins',{archer:4}],['گلهٔ گرگ‌ها','den',{wolfpack:9}],['مرداب بیدار','marsh',{drowned:6}],
  ['پیشقراول خاکستر','camp',{ashen:5,archer:3}],['دزدان معدن','quarry',{ashen:2}],['شب زوزه','forest',{wolfpack:10,hound:6}],['دژ ویرانه','ruins',{ashen:9,archer:6}],
  ['غول مرداب','marsh',{ogre:2,drowned:7}],['آخرین لشکر','camp',{ashen:12,archer:8,warlord:1}],
  /* فصل سوم: راه غروب */
  ['دروازه‌ی غروب','quarry',{ashen:8,archer:4,ogre:1}],['پل خاکستر','ruins',{ashen:10,archer:6,captain:1}],['اردوگاه سردار دوم','camp',{ashen:14,archer:8,captain:2}]];
const V3={workers:[],list:[],
  start(){
    for(const n of npcs) if(!n.styled){ n.styled=true; const m=scene.children.find(o=>o.userData.body&&Math.abs(o.position.x-n.x)<.1&&Math.abs(o.position.z-n.z)<.1); if(m){ n.m=m; LOOK[n.id](m,m.userData); } }
    this.syncWorkers(); if(S.qOn) this.spawnMission();
  },
  spawnMission(){ const [,place,comp]=MISSIONS[S.q],p=PLACES[place]; this.list=[]; let i=0;
    for(const k in comp) for(let n=0;n<comp[k];n++,i++){ const a=i*2.4,r=6+Math.sqrt(i)*3.5,e=spawn(k,p.x+Math.cos(a)*r,p.z+Math.sin(a)*r); e.quest=true; this.list.push(e); } },
  menu(){
    const free=S.village.houses*2+2-S.workers.wood-S.workers.stone;
    const job=(t,key,d)=>({t,dis:d>0?free<=0:S.workers[key]<=0,f:()=>{ S.workers[key]+=d; V3.syncWorkers(); save(); V3.menu(); }});
    const m=MISSIONS[S.q];
    const opts=[{sec:'کارگرها · بیکار: '+free+' (هر خانه ۲ نفر)'},
      job('➕ هیزم‌شکن','wood',1),job('➖ هیزم‌شکن','wood',-1),job('➕ سنگ‌کن','stone',1),job('➖ سنگ‌کن','stone',-1),
      {sec:'مأموریت‌ها · انجام‌شده '+S.q+'/'+MISSIONS.length},
      {t:!m?'همه مأموریت‌ها تمام شد':S.qOn?'در حال انجام: '+m[0]:'شروع مأموریت: '+m[0]+'\n'+Object.values(m[2]).reduce((a,b)=>a+b)+' دشمن · '+PLACES[m[1]].name,dis:!m||S.qOn||!zoneOpen(m[1]),f:()=>{ S.qOn=true; V3.spawnMission(); save(); closeModal(); toast('مأموریت: '+m[0]); }}];
    if(S.qOn) opts.push({t:'لغو این مأموریت',cls:'ghost',f:()=>V3.cancelMission()});
    opts.push({t:'بستن',cls:'ghost',f:closeModal});
    dialog('مردم و مأموریت‌ها','هیزم‌شکن: '+S.workers.wood+' · سنگ‌کن: '+S.workers.stone,opts);
  },
  cancelMission(){ for(const e of this.list){ const i=enemies.indexOf(e); if(i>=0) enemies.splice(i,1); scene.remove(e.m); } this.list=[]; S.qOn=false; save(); closeModal(); toast('ماموریت لغو شد (بدون پاداش)'); },
  syncWorkers(){ for(const w of this.workers) scene.remove(w.m); this.workers=[];
    ['wood','stone'].forEach(type=>{ for(let i=0;i<S.workers[type];i++){ const n=this.workers.length,gm=MODELS.make(type==='wood'?'worker-wood':'worker-stone'),m=gm||humanoid({cloth:COLORS[n%6],hair:n%2?0x222222:0x8a3a1a});
      if(!gm) part(m.userData,.6,.14,.6,type==='wood'?0x8a6036:0x777777,0,2.6,0); m.scale.setScalar(.9+(n%3)*.06); const x=(n%4)*2-3,z=-15-Math.floor(n/4)*2; m.position.set(x,W.height(x,z),z); scene.add(m);
      this.workers.push({type,m,x,z,hx:x,hz:z,work:0,load:0,walk:0,name:WORKER_NAMES[n%8]+(type==='wood'?' (چوب)':' (سنگ)')}); } }); },
  update(dt){
    if(S.stage==='end'&&!S.sword){ S.sword=true; save(); dialog('خورشیدتیغ','پاداش پایان داستان: شمشیر خورشید (+۳۰ آسیب).\nمأموریت‌های تازه و کارگرها: کلید N',[{t:'برش دار.',f:closeModal}]); }
    if(S.sword) equipSword();
    for(const w of this.workers){
      let tx=w.hx,tz=w.hz,node=null;
      /* کارگر وقتی دشمن نزدیک شد فرار می‌کند و یک بار گزارش می‌دهد */
      const foe=V.raid&&enemies.find(e=>e.hp>0&&dist(e.x,e.z,w.x,w.z)<16);
      if(foe){ if(!w.fled){ w.fled=true; report(w.name.split(' (')[0]+' خطر را دید و فرار کرد','bad'); } w.fleeing=true; }
      else if(!V.raid) { w.fled=false; w.fleeing=false; }
      if(w.fleeing){ walkTo(w,w.x,-90,11,dt,.35); w.m.position.set(w.x,W.height(w.x,w.z),w.z); w.walk+=dt*12; const l=w.m.userData.legs; l[0].rotation.x=Math.sin(w.walk)*.6; l[1].rotation.x=-l[0].rotation.x; continue; }
      if(!V.raid&&!w.load){ let bd=1e9; for(const n of W.nodes) if(n.type===w.type){ const d=dist(n.x,n.z,w.x,w.z); if(n.g.visible&&d<bd){ bd=d; node=n; } } if(node){ tx=node.x; tz=node.z; } }
      const d=dist(w.x,w.z,tx,tz); let moving=false;
      if(node&&d<2.4){ w.work+=dt; w.m.userData.arms[0].rotation.x=-1.5+Math.sin(clock*9); if(w.work>4){ w.work=0; w.load=3; node.g.visible=false; node.t=60; } }
      else { w.m.userData.arms[0].rotation.x=0; moving=walkTo(w,tx,tz,7,dt,.35); if(w.load&&d<2.5){ const got=addRes(w.type,gainAmt(w.load)); if(got) report(w.name.split(' (')[0]+' '+(w.type==='wood'?'هیزم':'سنگ')+' +'+got+' آورد','good'); w.load=0; } }
      if(moving) w.walk+=dt*10; const l=w.m.userData.legs; l[0].rotation.x=moving?Math.sin(w.walk)*.6:0; l[1].rotation.x=-l[0].rotation.x;
      w.m.position.set(w.x,W.height(w.x,w.z),w.z); tag(w.m,w.name,60,60,'#c9a23a');
    }
    if(S.qOn&&this.list.length&&this.list.every(e=>e.hp<=0)){ const c=80+S.q*40; S.coins+=c; S.xp+=100+S.q*40; S.q++; S.qOn=false; for(const e of this.list) enemies.splice(enemies.indexOf(e),1); this.list=[]; toast('جایزه مأموریت +'+c+' سکه','gold'); levelCheck(); save(); }
    hideTag(hero); /* جان قهرمان در نوار بالای صفحه است */
    for(const n of npcs) if(n.m) tag(n.m,n.name,100,100,'#39c');
    for(const s of A.soldiers) tag(s.m,s.d.name,s.hp,s.max,'#3a8');
    for(const e of enemies){ if(e.hp>0) tag(e.m,e.k.name,e.hp,e.k.hp,'#d33'); else hideTag(e.m); }
    if(A.wolf) tag(A.wolf.m,'زغال',A.wolf.hp,A.wolf.max(),'#e80');
    /* درِ دروازه‌ها: برای خودی‌ها باز می‌شود، هنگام حمله بسته است */
    const friends=[hero.position,...A.soldiers,...this.workers,...(A.wolf?[A.wolf]:[])];
    for(const g of V.gates){ const open=!V.raid&&friends.some(f=>dist(f.x,f.z,g.x,g.z)<10); g.swing=(g.swing||0)+((open?1.45:0)-(g.swing||0))*Math.min(1,dt*4);
      g.door.visible=!(V.raid&&g.hp<=0); g.door.children.forEach((h,i)=>h.rotation.y=(i?-1:1)*g.swing); }
  }
};
