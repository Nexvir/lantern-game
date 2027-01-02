'use strict';
const $=id=>document.getElementById(id);
const KEY='lantern-save-v2';
const fresh=()=>({stage:'start',diff:2,hounds:0,herbs:0,potions:2,coins:20,xp:0,lvl:1,blade:0,read:[],contract:0,golemDead:false,confront:false,ending:null,lamps:['village'],x:2,z:12,time:.3,wood:4,stone:0,meat:0,raids:0,army:[],wolf:{tamed:false,trust:0,step:0,freed:false,fedAt:0},bow:false,arrows:0,bowQuest:0,bowHounds:0,ashKills:0,village:{houses:0,walls:0,barracks:0,keep:0,market:0,garden:0,forge:0},child:0,grain:null,plan:null,captainDead:false,sword:false,workers:{wood:0,stone:0},q:0,qOn:false,day:1,sens:1,low:false});
let S=fresh();
const P={hp:100,st:100,fo:100,yaw:Math.PI,atk:null,dodge:0,dx:0,dz:0,ward:0,inv:0,flameCd:0,flameGlow:0,bowCd:0,bowDraw:0,walk:0,dead:false};
let renderer,scene,camera,hero,sun,hemi,mapImg,started=false,paused=true,boss=null,clock=0,hitstop=0,shake=0;
const enemies=[],npcs=[],fx=[],arrows=[],keys={};
const cam={yaw:0,pitch:.38,d:11};
const maxHp=()=>100+(S.lvl-1)*15;
const power=()=>18+S.blade*6+(S.lvl-1)*2+(S.sword?30:0);
const need=()=>S.lvl*110;

function save(){ if(!started) return; if(hero&&!ASH.in){ S.x=hero.position.x; S.z=hero.position.z; } try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){} }
function load(){ try{ const d=JSON.parse(localStorage.getItem(KEY)); if(!d){ const o=JSON.parse(localStorage.getItem('lantern-save-v1')); if(!o||!o.stage) return null; const m=Object.assign(fresh(),o); if(m.stage==='end') m.stage='rebuild'; return m; }
    const f=fresh(); const m=Object.assign(f,d); m.wolf=Object.assign(fresh().wolf,d.wolf); m.village=Object.assign(fresh().village,d.village); return m; }catch(e){ return null; } }

/* صدا: SFX در js/audio.js؛ beep فقط نام قدیمی برای سازگاری است */
function beep(f,d,type,v){ SFX.beep(f,d,type,v); }
addEventListener('pointerdown',()=>SFX.unlock(),{passive:true});
addEventListener('keydown',()=>SFX.unlock(),{passive:true});

/* رابط */
function toast(t,kind){ report(t,kind); const d=document.createElement('div'); d.className='toast'; d.textContent=t; $('toasts').appendChild(d); setTimeout(()=>d.remove(),3000); }
function dialog(title,text,choices){
  paused=true; for(const k in keys) keys[k]=false; if(document.pointerLockElement) document.exitPointerLock();
  const b=$('box'); b.innerHTML='<h2></h2><p></p><div class="choices"></div>'; b.querySelector('h2').textContent=title; b.querySelector('p').textContent=text;
  const wrap=b.querySelector('.choices');
  for(const c of choices){
    if(c.sec){ const d=document.createElement('div'); d.className='sec'; d.textContent=c.sec; wrap.appendChild(d); continue; }
    const btn=document.createElement('button'); btn.textContent=c.t; btn.disabled=!!c.dis; btn.onclick=c.f; if(c.cls) btn.className=c.cls; wrap.appendChild(btn);
  }
  $('modal').classList.remove('hidden');
}
function closeModal(){ $('modal').classList.add('hidden'); $('box').innerHTML=''; paused=false; lockMouse(); }
function lockMouse(){ if(!started||matchMedia('(pointer:coarse)').matches) return; const c=$('game'); if(document.pointerLockElement!==c&&c.requestPointerLock){ try{ const r=c.requestPointerLock(); if(r&&r.catch) r.catch(()=>{}); }catch(e){} } }

/* پیکان کوچک: موقعیت و جهت آرمان روی نقشه */
function drawHeroArrow(g,a,b,size){ g.save(); g.translate(a,b); g.rotate(Math.PI-P.yaw); g.fillStyle='#fff'; g.strokeStyle='#111'; g.lineWidth=1; g.beginPath(); g.moveTo(0,-size); g.lineTo(size*.7,size*.7); g.lineTo(0,size*.3); g.lineTo(-size*.7,size*.7); g.closePath(); g.fill(); g.stroke(); g.restore(); }
function drawMarkers(g,sc,tx){
  const dot=(x,z,c,r)=>{ const [a,b]=tx(x,z); g.fillStyle=c; g.beginPath(); g.arc(a,b,r*sc,0,7); g.fill(); };
  /* نشانه‌ی هدف: ستاره برای مرحله‌ی داستان، مربع برای مأموریت؛ کنار لبه هم کلمپ می‌شود (مینی‌مپ) */
  const mark=(x,z,c,r,shape)=>{ const [a,b]=tx(x,z), R=r*sc; g.fillStyle=c; g.strokeStyle='#111'; g.lineWidth=1.2; g.beginPath();
    if(shape==='square') g.rect(a-R*.8,b-R*.8,R*1.6,R*1.6);
    else for(let i=0;i<10;i++){ const ang=-Math.PI/2+i*Math.PI/5, rr=i%2?R*.45:R; g[i?'lineTo':'moveTo'](a+Math.cos(ang)*rr,b+Math.sin(ang)*rr); }
    g.closePath(); g.fill(); g.stroke(); };
  /* مه غلیظ روی بخش‌های قفل‌شده */
  for(const k in ZONE_UNLOCK){ if(zoneOpen(k)) continue; const z=PLACES[k], [cx,cy]=tx(z.x,z.z), [ex]=tx(z.x+z.r,z.z), rr=Math.abs(ex-cx);
    g.fillStyle='rgb(92,100,110)'; g.beginPath(); g.arc(cx,cy,rr,0,7); g.fill();
    g.fillStyle='#e6eaef'; g.font='bold '+Math.max(12,rr*.35)+'px sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('؟',cx,cy); g.textBaseline='alphabetic'; }
  for(const l of W.lamps) if(S.lamps.includes(l.id)) dot(l.x,l.z,'#ffcf6a',3);
  for(const n of npcs) dot(n.x,n.z,'#7fd1ff',2.5);
  const t=stageTarget(); if(t) mark(t.x,t.z,'#ff5a3c',6.5,'star');
  if(S.wolf.tamed&&A.wolf) dot(A.wolf.x,A.wolf.z,'#ffa030',2.5);
  for(const s of A.soldiers) dot(s.x,s.z,'#6fa8ff',1.6);
  if(V.raid) for(const e of V.raid.list) if(e.hp>0) dot(e.x,e.z,'#ff2222',3);
  if(S.qOn){ const q=PLACES[MISSIONS[S.q][1]]; mark(q.x,q.z,'#3cff8a',5.5,'square'); }
  if(STAGE_ORDER.indexOf(S.stage)>=STAGE_ORDER.indexOf('portal')&&PORTAL) mark(PORTAL.x,PORTAL.z,'#9fe8ff',5.5,'star');
  if(S.contract===1) dot(PLACES.quarry.x,PLACES.quarry.z,'#c77dff',4);
}
function openMap(){
  dialog('نقشه','برای سفر سریع، فانوس‌های روشن‌شده را از فهرست زیر انتخاب کن.',[
    ...W.lamps.filter(l=>S.lamps.includes(l.id)).map(l=>({t:'سفر به '+l.name,f:()=>{ if(enemies.some(e=>e.aggro&&e.hp>0&&dist(e.x,e.z,hero.position.x,hero.position.z)<45)){ toast('وسط مبارزه نمی‌شود'); return; } hero.position.set(l.x+2,W.height(l.x+2,l.z+2),l.z+2); closeModal(); save(); }})),
    {t:'بستن',f:closeModal}]);
  const c=document.createElement('canvas'); c.id='map'; c.width=c.height=600; $('box').insertBefore(c,$('box').querySelector('.choices'));
  const g=c.getContext('2d'), tx=(x,z)=>[(x+W.HALF)/W.SIZE*600,(z+W.HALF)/W.SIZE*600];
  g.drawImage(mapImg,0,0,600,600);
  /* نام مکان‌ها زیر نشانه‌ها کشیده شود تا ستارهٔ هدف پوشیده نشود */
  g.font='16px Tahoma'; g.textAlign='center'; g.fillStyle='#fff'; for(const k in PLACES){ if(!zoneOpen(k)) continue; const [a,b]=tx(PLACES[k].x,PLACES[k].z); g.fillText(PLACES[k].name,a,b-24); }
  drawMarkers(g,2,tx);
  const [a,b]=tx(hero.position.x,hero.position.z); drawHeroArrow(g,a,b,11);
}
function openJournal(){
  dialog('دفترچه فانوس‌دار',[
    'سطح '+S.lvl+' · تجربه '+S.xp+'/'+need()+' · آسیب '+power()+' · روز '+S.day,
    'سکه '+S.coins+' · هیزم '+S.wood+' · سنگ '+S.stone+' · گوشت '+S.meat+' · مه‌گل '+S.herbs+' · معجون '+S.potions,
    'سرباز '+S.army.length+'/'+A.cap()+(S.wolf.tamed?' · گرگ: زغال':'')+(S.bow?' · تیر: '+S.arrows:''),
    'مأموریت: '+STAGES[S.stage],
    S.read.length?'آنچه خوانده‌ام: '+S.read.map(i=>STONE_TEXT[i]).join(' '):'',
    'کلیدها: B دیوان روستا · G سربازان · H گرگ بمان/بیا · Z زوزه · C کمان'].filter(Boolean).join('\n'),
    [{t:'بستن',f:closeModal},
     {t:'صدا: '+(SFX.muted?'خاموش':'روشن')+' (تغییر)',f:()=>{ SFX.toggle(); if(!SFX.muted) SFX.play('ui'); openJournal(); }},
     {t:'بلندی صدا: '+Math.round(SFX.vol*100)+'% (تغییر)',f:()=>{ SFX.unlock(); SFX.setVolume(SFX.vol>=1?0:SFX.vol+.25); SFX.play('ui'); openJournal(); }},
     {t:'حساسیت موس: '+S.sens.toFixed(1)+' (تغییر)',f:()=>{ S.sens=S.sens>=2?.5:S.sens+.25; save(); openJournal(); }},
     {t:'گرافیک: '+(S.low?'سبک':'کامل')+' (تغییر)',f:()=>{ S.low=!S.low; applyQuality(); save(); openJournal(); }},
     {t:'بازی را از نو شروع کن',f:()=>dialog('مطمئنی؟','ذخیره پاک می‌شود.',[{t:'بله، پاک کن',f:()=>{ try{localStorage.removeItem(KEY);localStorage.removeItem('lantern-save-v1');}catch(e){} started=false; location.reload(); }},{t:'نه',f:closeModal}])}]);
  $('box').querySelector('p').style.whiteSpace='pre-line';
  /* لغو مأموریت‌های فرعی از دفترچه؛ مأموریت‌های منوی N از قبل همین کار را در v3 داشتند */
  const cancelBtn=(label,fn)=>{ const b=document.createElement('button'); b.textContent='لغو مأموریت: '+label; b.className='ghost';
    b.onclick=()=>dialog('لغو مأموریت','«'+label+'» لغو شود؟\nپاداشی نمی‌گیری و می‌توانی بعداً دوباره شروعش کنی.',[{t:'بله، لغو کن',cls:'ghost',f:()=>{ fn(); save(); SFX.play('ui'); toast('مأموریت لغو شد: '+label); openJournal(); }},{t:'نه',f:openJournal}]);
    $('box').querySelector('.choices').appendChild(b); };
  if(S.contract===1) cancelBtn('قرارداد سنگ‌بان رستم',()=>{ S.contract=0; });
  if(S.bowQuest===1) cancelBtn('مأموریت کمان گلنار',()=>{ S.bowQuest=0; S.bowHounds=0; });
  if(S.child===1) cancelBtn('نجات نیکی',()=>{ S.child=0; });
  if(S.qOn&&MISSIONS[S.q]) cancelBtn('مأموریت «'+MISSIONS[S.q][0]+'»',()=>{ for(const e of V3.list.slice()){ const i=enemies.indexOf(e); if(i>=0) enemies.splice(i,1); if(e.m.parent) e.m.parent.remove(e.m); } V3.list=[]; S.qOn=false; });
}
function applyQuality(){ renderer.setPixelRatio(S.low?1:Math.min(devicePixelRatio,1.5)); sun.castShadow=!S.low; resize(); }

/* دشمن‌ها */
/* سختی: ضریب d. منابع بر d تقسیم می‌شود (کمتر)، جان و ضربه‌ی دشمن در d ضرب می‌شود */
const WOLF_EVERY={1:5,2:4,3:3,4:2,5:1};
const gainAmt=n=>Math.max(1,Math.round(n/(S.diff||1)));
/* انبار: ظرفیت هر جنس (هیزم، سنگ، گوشت، مه‌گل) */
const CAP_BASE=120, CAP_PER=220, STORABLE={wood:1,stone:1,meat:1,herbs:1};
const capOf=()=>CAP_BASE+(S.village.storage||0)*CAP_PER;
function addRes(k,n){ if(!STORABLE[k]){ S[k]+=n; return n; } const got=Math.max(0,Math.min(n,capOf()-S[k])); S[k]+=got; if(got<n) report('انبار برای '+({wood:'هیزم',stone:'سنگ',meat:'گوشت',herbs:'مه‌گل'}[k])+' پر است','bad'); return got; }
/* گزارش‌ها: آخرین پیام‌ها زیر پنل منابع */
const LOG=[];
function report(t,kind){ LOG.unshift({t,kind:kind||''}); LOG.length=Math.min(LOG.length,6); }
function spawn(kind,x,z){
  const base=KINDS[kind], d=S.diff||1, k=Object.assign({},base,{hp:Math.round(base.hp*d),dmg:Math.round(base.dmg*d)}), m=k.make(); m.position.set(x,W.height(x,z),z); scene.add(m);
  const mats=[]; m.traverse(o=>{ if(o.material&&o.material.emissive){ o.material=o.material.clone(); mats.push(o.material); } });
  MODELS.anim(m);
  const e={kind,k,m,mats,hp:k.hp,x,z,home:{x,z},aggro:false,wind:0,cool:1,flash:0,stun:0,respawn:0,wx:x,wz:z,walk:0};
  enemies.push(e); return e;
}
function populate(){
  const F=PLACES.forest,M=PLACES.marsh;
  for(let i=0;i<9;i++) spawn('hound',F.x+Math.cos(i*2.4)*(12+i*6),F.z+Math.sin(i*2.4)*(12+i*6)*.6+8);
  for(let i=0;i<7;i++) spawn('drowned',M.x+Math.cos(i*2.1)*(32+i*5),M.z+Math.sin(i*2.1)*(32+i*5));
  spawn('hound',-120,25); spawn('hound',-135,48); spawn('drowned',-192,58);
  const D=PLACES.den,C=PLACES.camp;
  if(!S.wolf.tamed) for(let i=0;i<3;i++) spawn('hound',D.x+Math.cos(i*2)*11,D.z+9+Math.sin(i*2)*5);
  for(let i=0;i<4;i++) spawn('ashen',C.x+Math.cos(i*1.6)*9,C.z+Math.sin(i*1.6)*9);
  if(!S.captainDead) spawn('captain',C.x,C.z+6);
  if(!S.golemDead) spawn('golem',PLACES.quarry.x,PLACES.quarry.z+8);
}
function spawnBoss(){ if(boss) return; boss=spawn('mother',PLACES.marsh.x+6,PLACES.marsh.z); boss.aggro=true; boss.cool=2; toast('سوگوارِ مرداب برخاست'); SFX.play('boss'); shake=.5; }

function levelCheck(){ while(S.xp>=need()){ S.xp-=need(); S.lvl++; P.hp=maxHp(); toast('سطح '+S.lvl+'!'); SFX.play('level'); } }
/* ---- کمان و تیر: با مأموریت گلنار (سه سگ مه) یا ساخت رستم به دست می‌آید؛ در هر دو مپ کار می‌کند ---- */
const bowDmg=()=>14+S.lvl*3;
function syncBow(){ if(hero&&hero.userData&&hero.userData.bow) hero.userData.bow.visible=!!S.bow; }
function giveBow(ta){ S.bow=true; S.arrows+=(ta||25); syncBow(); SFX.play('lamp'); toast('کمان گرفتی! تیرها: '+S.arrows+' · کلید C برای شلیک','gold'); save(); }
function makeArrowMesh(){
  const g=new THREE.Group();
  const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.85,5),new THREE.MeshStandardMaterial({color:0x8a6a44,roughness:.8}));
  shaft.rotation.x=Math.PI/2; g.add(shaft);
  const tip=new THREE.Mesh(new THREE.ConeGeometry(.05,.18,6),new THREE.MeshStandardMaterial({color:0xd8dde2,roughness:.4,metalness:.7}));
  tip.rotation.x=Math.PI/2; tip.position.z=.5; g.add(tip);
  const fl=new THREE.MeshBasicMaterial({color:0xc84a3a});
  const f1=new THREE.Mesh(new THREE.BoxGeometry(.02,.13,.2),fl); f1.position.z=-.36; g.add(f1);
  const f2=new THREE.Mesh(new THREE.BoxGeometry(.13,.02,.2),fl); f2.position.z=-.36; g.add(f2);
  return g;
}
function clearArrows(){ for(const a of arrows){ if(a.m.parent) a.m.parent.remove(a.m); } arrows.length=0; }
function shootBow(){
  if(!started||paused||P.dead) return;
  if(!S.bow){ toast('کمان نداری؛ گلنار یا رستم می‌توانند کمکت کنند'); return; }
  if(P.bowCd>0) return;
  if(S.arrows<=0){ toast('تیر نداری؛ از گلنار یا رستم تیر بخر'); SFX.play('ui'); return; }
  if(P.st<8) return;
  S.arrows--; P.st-=8; P.bowCd=.45; P.bowDraw=.3; SFX.play('bow');
  const o=hero.position.clone(); o.y+=1.55;
  const fwdAng=ASH.in?cam.yaw+Math.PI:P.yaw;
  let tpos=null,best=34;
  const consider=(x,y,z)=>{ const d=dist(x,z,o.x,o.z); if(d<best&&Math.abs(diff(Math.atan2(x-o.x,z-o.z),fwdAng))<.95){ best=d; tpos=new THREE.Vector3(x,y,z); } };
  if(ASH.in){ for(const w of ASH.monsters){ if(w.dead) continue; const pos=w.m.root.position; consider(pos.x,pos.y+1.3,pos.z); } }
  else { for(const e of enemies){ if(e.hp<=0) continue; consider(e.x,e.m.position.y+1.2,e.z); } }
  let dir;
  if(tpos){ dir=tpos.sub(o).normalize(); P.yaw=Math.atan2(dir.x,dir.z); }
  else dir=new THREE.Vector3(Math.sin(P.yaw),.05,Math.cos(P.yaw)).normalize();
  const m=makeArrowMesh();
  m.position.copy(o).addScaledVector(dir,.9);
  (ASH.in&&ASH.scene?ASH.scene:scene).add(m);
  arrows.push({m,v:dir.clone().multiplyScalar(46),life:1.7});
}
function updateArrows(dt){
  const Z=new THREE.Vector3(0,0,1);
  for(let i=arrows.length-1;i>=0;i--){
    const a=arrows[i]; a.life-=dt; a.v.y-=1.6*dt;
    a.m.position.addScaledVector(a.v,dt);
    a.m.quaternion.setFromUnitVectors(Z,a.v.clone().normalize());
    const p=a.m.position; let done=a.life<=0;
    if(!done&&ASH.in){
      for(const w of ASH.monsters){ if(w.dead) continue; const pos=w.m.root.position;
        if(dist(p.x,p.z,pos.x,pos.z)<w.r+.5&&Math.abs(p.y-(pos.y+1.3))<1.7){ ASH.hurt(w,bowDmg(),false); done=true; break; } }
    } else if(!done){
      for(const e of enemies){ if(e.hp<=0) continue;
        if(dist(p.x,p.z,e.x,e.z)<e.k.r+.5&&Math.abs(p.y-(e.m.position.y+1.2))<1.7){ hurtEnemy(e,bowDmg(),0); done=true; break; } }
    }
    if(!done){ const gy=(ASH.in?ASH.rt.heightAt(p.x,p.z):W.height(p.x,p.z)); if(p.y<gy+.05) done=true; }
    if(done){ if(a.m.parent) a.m.parent.remove(a.m); arrows.splice(i,1); }
  }
}
function hurtEnemy(e,d,stun,src){
  if(e.hp<=0) return; const heavy=!!(P.atk&&P.atk.heavy);
  e.hp-=d; e.flash=.15; e.aggro=true; e.last=clock; if(stun&&!e.k.elite){ e.stun=stun; e.wind=0; }
  if(src!=='ally'){
    P.target=e; SFX.play('hit',heavy); hitstop=Math.max(hitstop,heavy?.055:.03); shake=Math.max(shake,heavy?.35:.18);
    const y=e.m.position.y+1.2; for(let i=0;i<(heavy?12:7);i++){ const a=Math.random()*6.28, s=3+Math.random()*6;
      particle(e.x,y,e.z,Math.cos(a)*s,2+Math.random()*3,Math.sin(a)*s,i%3?0xffcf6a:0xff7a3a,.28); }
  }
  if(e.hp<=0){
    SFX.play('die'); scene.remove(e.m); e.respawn=80; S.xp+=src==='ally'?Math.ceil(e.k.xp*.6):e.k.xp; if(e.kind==='hound'){ S.meat++; if(S.bowQuest===1){ S.bowHounds=(S.bowHounds||0)+1; if(S.bowHounds>=3) toast('سه سگ مه کامل شد؛ برگرد پیش گلنار','gold'); } } if(e.kind==='captain'){ S.captainDead=true; const show=()=>paused?setTimeout(show,500):readCamp(); setTimeout(show,600); } S.coins+=e.k.coin; toast(e.k.name+' از پا افتاد (+'+e.k.coin+' سکه)'); levelCheck();
    if(e.kind==='hound'&&S.stage==='hounds'){ S.hounds++; if(S.hounds>=4) setStage('houndsDone'); }
    if(e.kind==='golem'){ S.golemDead=true; if(S.contract===1) S.contract=2; }
    if(e.kind==='mother'){ boss=null; enemies.splice(enemies.indexOf(e),1); S.ending='slain'; finishAct1(); }
    save();
  }
}
function hurtPlayer(d){
  if(P.inv>0||P.dead) return;
  if(P.ward>0){ P.ward=0; SFX.play('ward'); shake=.3; toast('سپر نور ضربه را گرفت'); return; }
  P.hp-=d; P.inv=.5; SFX.play('hurt'); shake=Math.max(shake,.45); hitstop=Math.max(hitstop,.04);
  $('vignette').classList.add('hurt'); setTimeout(()=>$('vignette').classList.remove('hurt'),200);
  if(P.hp<=0){ P.hp=0; P.dead=true;
    if(ASH.in){ dialog('فانوس خاموش شد','کنار دروازه‌ی خاکستر بیدار می‌شوی.',[{t:'برخیز',f:()=>{ ASH.respawn(); closeModal(); save(); }}]); return; }
    for(const e of enemies.slice()){ if(e.kind==='mother'){ scene.remove(e.m); enemies.splice(enemies.indexOf(e),1); boss=null; } else if(e.hp>0&&!e.raid){ e.aggro=false; e.hp=e.k.hp; e.x=e.home.x; e.z=e.home.z; e.wind=0; } }
    dialog('فانوس خاموش شد','کنار آخرین فانوس بیدار می‌شوی.',[{t:'برخیز',f:()=>{ const l=W.lamps.filter(l=>S.lamps.includes(l.id)).sort((a,b)=>dist(a.x,a.z,hero.position.x,hero.position.z)-dist(b.x,b.z,hero.position.x,hero.position.z))[0]; hero.position.set(l.x+2,W.height(l.x+2,l.z+2),l.z+2); P.hp=maxHp(); P.dead=false; P.atk=null; closeModal(); save(); }}]);
  }
}
const angleTo=(x,z)=>Math.atan2(x-hero.position.x,z-hero.position.z);
const diff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
function nearest(r){ let best=null,bd=r; for(const e of enemies){ if(e.hp<=0) continue; const d=dist(e.x,e.z,hero.position.x,hero.position.z); if(d<bd){ bd=d; best=e; } } return best; }

function act(a){
  if(!started) return;
  if(a==='map'){ if(ASH.in){ if(!paused) ASH.openPanel(); else if($('map')) closeModal(); return; } if(!paused) openMap(); else if($('map')) closeModal(); return; }
  if(a==='journal'){ if(!paused) openJournal(); return; }
  if(a==='build'){ if(!paused){ if(dist(hero.position.x,hero.position.z,0,0)<WALL_R) V.menu(); else toast('دیوان روستا فقط داخل دهکده'); } return; }
  if(paused||P.dead) return;
  if(ASH.in&&(a==='build'||a==='jobs'||a==='army'||a==='wolf'||a==='howl')){ toast('در سرزمین خاکستر تنها فانوست همراه توست'); return; }
  if(a==='bow'){ shootBow(); return; }
  if(a==='jobs'){ V3.menu(); return; }
  if((a==='light'||a==='heavy')&&!P.atk&&P.dodge<=0){
    const cost=a==='light'?12:30; if(P.st<cost) return; P.st-=cost;
    const t=ASH.in?null:nearest(6); if(t) P.yaw=angleTo(t.x,t.z);
    P.atk={heavy:a==='heavy',t:0,dur:a==='light'?.38:.8,hit:false}; SFX.play('swing',a==='heavy');
  }
  if(a==='dodge'&&P.dodge<=0&&P.st>=22){ P.st-=22; P.dodge=.36; P.inv=.36; P.atk=null; SFX.play('swing'); const m=moveVec(); if(m.len>0){ P.dx=m.x/m.len; P.dz=m.z/m.len; } else { P.dx=-Math.sin(P.yaw); P.dz=-Math.cos(P.yaw); } }
  if(a==='flame'&&P.fo>=45&&P.flameCd<=0){
    P.fo-=45; P.flameCd=1; P.flameGlow=1; const t=ASH.in?null:nearest(11); if(t) P.yaw=angleTo(t.x,t.z); SFX.play('flame'); shake=Math.max(shake,.25);
    if(ASH.in) ASH.flame(28+S.lvl*5);
    else for(const e of enemies.slice()){ const d=dist(e.x,e.z,hero.position.x,hero.position.z); if(d<11&&Math.abs(diff(angleTo(e.x,e.z),P.yaw))<.75) hurtEnemy(e,28+S.lvl*5,1.1); }
    for(let i=0;i<40;i++){ const an=P.yaw+(Math.random()-.5)*1.3, sp=12+Math.random()*14; particle(hero.position.x,hero.position.y+1.5,hero.position.z,Math.sin(an)*sp,(Math.random()-.3)*4,Math.cos(an)*sp,i%2?0xffb03a:0xff5a1f,.45); }
  }
  if(a==='ward'&&P.fo>=35&&P.ward<=0){ P.fo-=35; P.ward=5; SFX.play('ward'); }
  if(a==='potion'){ if(S.potions<=0) toast('معجون نداری'); else if(P.hp<maxHp()){ S.potions--; P.hp=Math.min(maxHp(),P.hp+60); toast('معجون نوشیدی'); SFX.play('potion'); save(); } }
  if(a==='army'){ if(!S.army.length) toast('هنوز سربازی نداری'); else { A.follow=!A.follow; toast(A.follow?'سربازان: دنبالم بیایید (۴ نفر)':'سربازان: سر پست'); } }
  if(a==='wolf'&&S.wolf.tamed){ A.wolf.stay=!A.wolf.stay; toast(A.wolf.stay?'زغال: بمان':'زغال: بیا'); }
  if(a==='howl') A.howl();
  if(a==='use'){ const i=interaction(); if(i) i.f(); }
}
function particle(x,y,z,vx,vy,vz,color,life){ const cache=particle.m||(particle.m={}); if(!cache[color]) cache[color]=new THREE.MeshBasicMaterial({color}); const m=new THREE.Mesh(particle.g||(particle.g=new THREE.OctahedronGeometry(.22)),cache[color]); m.position.set(x,y,z); (ASH.in&&ASH.scene?ASH.scene:scene).add(m); fx.push({m,vx,vy,vz,life}); }

function interaction(){
  const x=hero.position.x,z=hero.position.z;
  if(ASH.in){ const ai=ASH.interaction(); if(ai) return ai; }
  if(STAGE_ORDER.indexOf(S.stage)>=STAGE_ORDER.indexOf('portal')&&PORTAL&&dist(x,z,PORTAL.x,PORTAL.z)<4.5) return {label:'ورود به پرتال',f:enterPortal};
  for(const n of npcs) if(!n.gone&&dist(x,z,n.x,n.z)<3.6) return {label:'گفت‌وگو با '+n.name,f:()=>talk(n.id)};
  for(const h of W.herbs) if(h.g.visible&&dist(x,z,h.x,h.z)<2.6) return {label:'چیدن مه‌گل',f:()=>{ h.g.visible=false; h.t=120; S.herbs++; SFX.play('pickup'); toast('مه‌گل: '+S.herbs); save(); }};
  for(const s of W.stones) if(dist(x,z,s.x,s.z)<3.4) return {label:'خواندن سنگ‌نوشته',f:()=>readStone(s.i)};
  if(dist(x,z,V.board.x,V.board.z)<3.6) return {label:'دیوان روستا (ساخت و ارتقا)',f:V.menu};
  for(const n of W.nodes) if(n.g.visible&&dist(x,z,n.x,n.z)<3.2) return {label:n.type==='wood'?'برداشتن هیزم':'کندن سنگ',f:()=>{ n.g.visible=false; n.t=90; const q=3+Math.floor(Math.random()*3), got=addRes(n.type,gainAmt(q)); SFX.play('pickup'); toast((n.type==='wood'?'هیزم':'سنگ')+' +'+got); save(); }};
  const w=A.wolf;
  if(S.stage==='wolf'&&S.wolf.step&&!S.wolf.tamed&&w&&dist(x,z,w.x,w.z)<4.5){
    if(enemies.some(e=>e.hp>0&&dist(e.x,e.z,w.x,w.z)<18)) return {label:'اول سگ‌ها را دور کن',f:()=>toast('سگ‌ها هنوز اطراف کنام‌اند')};
    if(!S.wolf.freed) return {label:'باز کردن تله',f:()=>{ S.wolf.freed=true; SFX.play('gate'); toast('تله باز شد. زغال غرید ولی نرفت.'); save(); }};
    return {label:'دادن گوشت (آرام)',f:()=>{ if(S.meat<1){ toast('گوشت نداری؛ سگ مه شکار کن'); return; } if(clock-S.wolf.fedAt<8&&clock>=S.wolf.fedAt){ toast('صبر کن؛ هنوز مشکوک است'); return; } S.meat--; S.wolf.trust++; S.wolf.fedAt=clock; SFX.play('pickup');
      if(S.wolf.trust>=3){ S.wolf.tamed=true; dialog('زغال','گرگ پوزه‌اش را روی فانوس گذاشت و چشم‌هایش را بست. حالا همراه توست.\nH: بمان/بیا · Z: زوزه',[{t:'خوش آمدی.',f:closeModal}]); } else toast('اعتماد '+S.wolf.trust+'/3 — کمی صبر کن'); save(); }};
  }
  if(S.child===1&&A.child&&dist(x,z,A.child.position.x,A.child.position.z)<3.5) return {label:'نیکی',f:()=>dialog('نیکی','سنگ‌ها گفتند تو می‌آیی. مامان نگران شده؟',[{t:'برویم خانه.',f:()=>{ S.child=2; A.child.visible=false; closeModal(); save(); }}])};
  if(S.stage==='boss'&&!boss&&dist(x,z,PLACES.marsh.x,PLACES.marsh.z)<15) return {label:'فانوس را بالا بگیر',f:meetMother};
  return null;
}

function moveVec(){
  let f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0), r=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
  f+=-stick.y; r+=stick.x;
  const x=-Math.sin(cam.yaw)*f+Math.cos(cam.yaw)*r, z=-Math.cos(cam.yaw)*f-Math.sin(cam.yaw)*r;
  const len=Math.hypot(x,z); return {x:len>1?x/len:x,z:len>1?z/len:z,len:Math.min(1,len)};
}

function updatePlayer(dt){
  const p=hero.position,u=hero.userData;
  P.inv=Math.max(0,P.inv-dt); if(!document.pointerLockElement&&mouse.edge) cam.yaw-=mouse.edge*dt*2.2; P.ward=Math.max(0,P.ward-dt); P.flameCd-=dt; P.bowCd=Math.max(0,P.bowCd-dt); P.bowDraw=Math.max(0,P.bowDraw-dt);
  const m=moveVec(), sprint=(keys.ShiftLeft||keys.ShiftRight||Math.hypot(stick.x,stick.y)>.95)&&P.st>1&&m.len>0;
  u.moving=m.len>0; if(u.moving&&p.y>-.4) SFX.play('step');
  const ox=p.x,oz=p.z;
  if(P.dodge>0){ P.dodge-=dt; p.x+=P.dx*22*dt; p.z+=P.dz*22*dt; u.body.rotation.x=(1-P.dodge/.36)*Math.PI*2; u.body.position.y=.4; }
  else {
    u.body.rotation.x=0;
    let sp=sprint?11:6.6; if(P.atk) sp*=.3; if(p.y<.1) sp*=.65;
    if(m.len>0){ p.x+=m.x*sp*dt; p.z+=m.z*sp*dt; if(!P.atk) P.yaw+=diff(Math.atan2(m.x,m.z),P.yaw)*Math.min(1,dt*14); P.walk+=dt*sp*1.5; }
    u.body.position.y=m.len>0?Math.abs(Math.sin(P.walk))*.1:0;
  }
  const inCombat=ASH.in?ASH.aggroNear(45):enemies.some(e=>e.aggro&&e.hp>0);
  if(sprint&&inCombat) P.st-=14*dt; else if(!P.atk) P.st=Math.min(100,P.st+28*dt);
  P.fo=Math.min(100,P.fo+9*dt); if(!(ASH.in?ASH.aggroNear(40):enemies.some(e=>e.aggro&&e.hp>0&&dist(e.x,e.z,p.x,p.z)<40))) P.hp=Math.min(maxHp(),P.hp+2*dt);
  { const mdx=p.x-ox,mdz=p.z-oz;
    if(ASH.in){ p.x=ox; p.z=oz; const n=Math.max(1,Math.ceil(Math.hypot(mdx,mdz)/.3)); for(let i=0;i<n;i++) ASH.rt.move(p,mdx/n,mdz/n,.55); }
    else W.resolve(p,.55); }
  if(!ASH.in) zoneClamp(p);
  p.y=ASH.in?ASH.rt.heightAt(p.x,p.z):Math.max(-.6,W.height(p.x,p.z)); hero.rotation.y=P.yaw;
  const swing=m.len>0?Math.sin(P.walk)*.7:0; u.legs[0].rotation.x=swing; u.legs[1].rotation.x=-swing; u.arms[1].rotation.x=swing*.7;
  u.arms[0].rotation.set(-.3-swing*.4,0,-.18); u.weapon.rotation.x=-.75; /* حالت آماده: اسلحه کمی بالا در دست، دست دیگر کنار بدن */
  u.arms[1].rotation.z=.06;
  if(P.atk){ const a=P.atk; a.t+=dt; const k=a.t/a.dur; u.weapon.rotation.x=0;
    if(a.heavy) u.arms[0].rotation.x=k<.55?-2.6*(k/.55):-2.6+3.4*Math.min(1,(k-.55)/.2);
    else u.arms[0].rotation.set(-1.4,k<.3?-1.3:-1.3+2.6*Math.min(1,(k-.3)/.4),0);
    if(!a.hit&&k>(a.heavy?.65:.45)){ a.hit=true; const reach=a.heavy?4.4:3.6;
      if(ASH.in) ASH.melee(reach,a.heavy);
      else for(const e of enemies.slice()) if(e.hp>0&&dist(e.x,e.z,p.x,p.z)<reach+e.k.r&&Math.abs(diff(angleTo(e.x,e.z),P.yaw))<(a.heavy?1.5:1.1)) hurtEnemy(e,power()*(a.heavy?2.3:1),a.heavy?.8:0); }
    if(k>=1) P.atk=null;
  }
  if(P.bowDraw>0){ u.arms[1].rotation.x=-1.5; u.arms[0].rotation.x=-1.05; } /* حالت کشیدن کمان */
  /* نور زندهٔ فانوس: لرزهٔ شعله، درخشش سپر و شعله، خاموشی هنگام مرگ */
  P.flameGlow=Math.max(0,P.flameGlow-dt*1.6);
  const flick=1+Math.sin(clock*11)*.05+Math.sin(clock*23.7)*.03+(Math.random()-.5)*.035;
  const glow=(P.ward>0?2.5:1)+(P.flameGlow>0?P.flameGlow*1.8:0);
  u.light.intensity=(P.dead?.25:(1.15*glow*flick)); u.light.distance=(P.ward>0?34:24)+(P.flameGlow>0?12*P.flameGlow:0);
  u.light.color.setHex(P.ward>0?0x7fd0ff:(P.flameGlow>0?0xff8f3a:0xffb451));
  u.lamp.material.color.setHex(P.ward>0?0x9fe8ff:0xffcf6a);
  for(const l of (ASH.in?[]:W.lamps)){ const lit=S.lamps.includes(l.id); l.bulb.material.color.setHex(lit?0xffcf6a:0x555555); l.bulb.rotation.y+=dt;
    if(!lit&&dist(p.x,p.z,l.x,l.z)<5){ S.lamps.push(l.id); toast('فانوس راه روشن شد: '+l.name); SFX.play('lamp'); save(); } }
}

function pickTarget(e){
  const p=hero.position; let best=null,bd=1e9;
  const consider=(x,z,t,bias)=>{ const d=dist(e.x,e.z,x,z)+bias; if(d<bd){ bd=d; best=t; best.x=x; best.z=z; best.d=dist(e.x,e.z,x,z); } };
  consider(p.x,p.z,{hurt:hurtPlayer},0);
  for(const s of A.soldiers) consider(s.x,s.z,{hurt:n=>s.hurt(n)},1);
  if(S.wolf.tamed&&A.wolf&&A.wolf.down<=0) consider(A.wolf.x,A.wolf.z,{hurt:n=>A.wolf.hurt(n)},2);
  return best;
}
function updateEnemies(dt,night){
  const p=hero.position;
  for(const e of enemies.slice()){
    if(e.hp<=0){ if(e.raid||e.quest) continue; e.respawn-=dt; if(e.respawn<=0&&!e.k.elite&&dist(p.x,p.z,e.home.x,e.home.z)>60){ e.hp=e.k.hp; e.x=e.home.x; e.z=e.home.z; e.aggro=false; scene.add(e.m); } continue; }
    const dp=dist(e.x,e.z,p.x,p.z); e.m.visible=dp<190; if(dp>190&&!e.raid) continue;
    const u=e.m.userData; e.flash-=dt; e.stun-=dt; e.cool-=dt;
    let T=pickTarget(e), gate=null;
    const safe=!e.raid&&dist(p.x,p.z,0,0)<WALL_R;
    if(e.raid){
      e.aggro=true; const inside=Math.hypot(e.x,e.z)<WALL_R-2;
      if(T.d>13||(!inside&&V.gates.length&&Math.hypot(T.x,T.z)<WALL_R+1)){ gate=!inside&&V.gates.find(g=>Math.abs(diff(g.ang,e.angle))<.1);
        if(gate&&gate.hp>0){ const g=gate; T={x:g.x,z:g.z,d:dist(e.x,e.z,g.x,g.z),hurt:n=>{ g.hp-=n; SFX.play('gate'); if(g.hp<=0) toast('دروازه شکست!'); }}; }
        else { const q=!inside&&V.gates.length?V.gates.find(g=>Math.abs(diff(g.ang,e.angle))<.1):null; const tx=q&&Math.hypot(e.x,e.z)>WALL_R+1?q.x:0,tz=q&&Math.hypot(e.x,e.z)>WALL_R+1?q.z:0;
          T={x:tx,z:tz,d:dist(e.x,e.z,tx,tz),hurt:n=>{ V.integrity-=n*.3; SFX.play('thud'); }}; } }
    } else {
      if(!e.aggro&&T.d<(night?22:16)&&!safe) e.aggro=true;
      const home=dist(e.x,e.z,e.home.x,e.home.z);
      if(e.aggro&&(safe||(!e.k.elite&&T.d>48)||(e.k.elite&&e.kind!=='mother'&&home>55))){ e.aggro=false; e.wind=0; e.hp=e.k.hp; }
    }
    let tx=e.wx,tz=e.wz,sp=e.k.speed*.3; const d=T.d;
    if(e.aggro){ tx=T.x; tz=T.z; sp=e.k.speed; }
    else { if(dist(e.x,e.z,e.wx,e.wz)<1||Math.random()<dt*.15){ e.wx=e.home.x+(Math.random()-.5)*18; e.wz=e.home.z+(Math.random()-.5)*18; } if(e.k.elite) sp=0; }
    let moving=false;
    if(e.stun<=0){
      if(e.wind>0){ e.wind-=dt; u.arms.forEach(a=>a.rotation.x=-2.3); u.body.position.z=-.25;
        if(e.wind<=0){ e.cool=e.k.cool; u.body.position.z=.6; const slam=e.kind==='golem'||e.kind==='warlord', dmg=e.k.dmg*(night?1.3:1);
          if(slam){ SFX.play('thud'); shake=Math.max(shake,.4); const hit=e.k.range+1.2; if(dp<hit) hurtPlayer(dmg); for(const s of A.soldiers.slice()) if(dist(e.x,e.z,s.x,s.z)<hit) s.hurt(dmg);
            for(let i=0;i<24;i++){ const a=i/24*6.28; particle(e.x,e.m.position.y+.4,e.z,Math.cos(a)*11,2,Math.sin(a)*11,0xb8a88c,.4); } }
          if(e.k.ranged){ const y=e.m.position.y+1.8; particle(e.x,y,e.z,(T.x-e.x)/.2,(W.height(T.x,T.z)+1.5-y)/.2,(T.z-e.z)/.2,0xff8060,.2); }
          if(d<e.k.range+1.4&&!(slam&&T.hurt===hurtPlayer)&&(slam||Math.abs(diff(Math.atan2(T.x-e.x,T.z-e.z),e.m.rotation.y))<1.3)) T.hurt(dmg); }
      } else {
        u.body.position.z*=.85; u.arms.forEach(a=>a.rotation.x*=.85);
        if(d>.01&&e.aggro) e.m.rotation.y=Math.atan2(T.x-e.x,T.z-e.z);
        const dx=tx-e.x,dz=tz-e.z,l=Math.hypot(dx,dz);
        if(e.aggro&&d<e.k.range+(gate?1:0)){ if(e.cool<=0){ e.wind=e.k.wind; SFX.play('windup'); } }
        else if(l>1&&sp>0){ const pos={x:e.x+dx/l*sp*dt,z:e.z+dz/l*sp*dt}; if(!e.raid||Math.hypot(pos.x,pos.z)>WALL_R+6) W.resolve(pos,e.k.r*.6); e.x=pos.x; e.z=pos.z; moving=true; if(!e.aggro) e.m.rotation.y=Math.atan2(dx,dz); }
        for(const o of enemies){ if(o===e||o.hp<=0) continue; const q=dist(e.x,e.z,o.x,o.z); if(q<1.6&&q>.01){ e.x+=(e.x-o.x)/q*dt*3; e.z+=(e.z-o.z)/q*dt*3; } }
      }
    }
    if(moving) e.walk+=dt*sp*1.8;
    e.m.userData.moving=moving;
    u.legs.forEach((l,i)=>l.rotation.x=moving?Math.sin(e.walk+(i%3?3.14:0))*.6:0);
    e.m.position.set(e.x,Math.max(u.float?0:-.5,W.height(e.x,e.z))+(u.float?.3+Math.sin(clock*2+e.home.x)*.2:0),e.z);
    const c=e.flash>0?0x777777:e.wind>0?0x660800:e.stun>0?0x0a1430:0x000000; e.mats.forEach(m=>m.emissive.setHex(c));
  }
}

const C3=(h)=>lin(h);
function updateSky(dt){
  const before=S.time; S.time=(S.time+dt/480)%1;
  if(dt&&S.time<before){ S.day++; V.newDay();
    if(['wolf','scout','warn','end'].includes(S.stage)&&S.day%3===0) S.raidDue=true;
    if(S.nightly&&!S.ashDone) S.raidDue=true;
    /* گله‌ی گرگ: بسته به سختی هر چند روز یک بار (سختی ۵ = هر روز) */
    if(STAGE_ORDER.indexOf(S.stage)>=STAGE_ORDER.indexOf('rebuild')&&S.day-(S.wolfDay||0)>=WOLF_EVERY[S.diff||2]){ S.wolfDay=S.day; S.wolfDue=true; } }
  if(dt&&S.time>.55&&!V.raid){ if(S.wolfDue){ S.wolfDue=false; V.startRaid('wolves'); } else if(S.raidDue){ S.raidDue=false; V.startRaid(S.nightly&&!S.ashDone?'nightly':['monsters','army'][Math.floor(S.day/3)%2]); } }
  const s=Math.sin(S.time*Math.PI*2),day=smooth(-.2,.35,s),dusk=Math.max(0,1-Math.abs(s)*3.2);
  const T=updateSky.T||(updateSky.T={top:new THREE.Color(),hor:new THREE.Color(),fog:new THREE.Color(),tmp:new THREE.Color(),dir:new THREE.Vector3()});
  const top=T.top.setHex(0x070d1c).lerp(T.tmp.setHex(0x4478b8),day), hor=T.hor.setHex(0x18233a).lerp(T.tmp.setHex(0xbfd0d8),day).lerp(T.tmp.setHex(0xe08850),dusk*.75);
  const inMarsh=smooth(110,50,dist(hero.position.x,hero.position.z,PLACES.marsh.x,PLACES.marsh.z))*(S.ending?0:1);
  const fog=T.fog.setHex(0x5d7260); hor.lerp(fog,inMarsh*.7*(.3+day*.7)); top.lerp(fog,inMarsh*.5);
  GFX.u.top.value.copy(top); GFX.u.hor.value.copy(hor);
  scene.fog.color.copy(hor); scene.fog.near=60-inMarsh*40; scene.fog.far=300-inMarsh*200;
  const az=S.time*6.283, dir=T.dir.set(Math.cos(az)*.7,Math.max(.22,s),.45).normalize();
  GFX.u.sunDir.value.copy(dir); GFX.u.sunCol.value.copy(T.tmp.setHex(s>-.05?0xfff0c0:0x8899cc)); 
  sun.color.copy(T.tmp.setHex(0x7f9ad0).lerp(T.fog.setHex(0xfff1d8),day).lerp(T.fog.setHex(0xffa860),dusk*.6)); sun.intensity=.5+day*1.9; hemi.intensity=.35+day*.3;
  GFX.setEnv(.18+day*.5);
  const p=hero.position; sun.position.set(p.x+dir.x*90,p.y+dir.y*90,p.z+dir.z*90); sun.target.position.copy(p);
  GFX.sky.position.copy(p); GFX.stars.position.copy(p); GFX.stars.material.opacity=1-day;
  hero.userData.light.intensity=.4+(1-day)*1.8;
  return day<.35;
}

function updateHud(night){
  $('hpFill').style.width=P.hp/maxHp()*100+'%'; $('hpText').textContent=Math.ceil(P.hp)+' / '+maxHp();
  $('stFill').style.width=Math.max(0,P.st)+'%'; $('foFill').style.width=P.fo+'%';
  const cell=(lab,val,cap)=>`<div class="res"><span>${lab}</span><b>${val}${cap?'<small>/'+cap+'</small>':''}</b></div>`;
  const pv=`${S.lvl}|${S.coins}|${S.wood}|${S.stone}|${S.meat}|${S.herbs}|${S.potions}|${S.arrows}|${S.bow?1:0}|${S.army.length}|${S.workers.wood}|${S.workers.stone}|${S.day}|${night}|${S.village.storage}|${LOG.map(l=>l.t).join('')}`;
  if(pv!==updateHud.pv){ updateHud.pv=pv;
    $('meta').innerHTML=`<div class="panel"><div class="ptitle">سطح ${S.lvl} · روز ${S.day} · ${night?'شب':'روز'}</div><div class="grid">${cell('سکه',S.coins)}${cell('هیزم',S.wood,capOf())}${cell('سنگ',S.stone,capOf())}${cell('گوشت',S.meat,capOf())}${cell('مه‌گل',S.herbs,capOf())}${cell('معجون',S.potions)}${S.bow?cell('تیر',S.arrows):''}${cell('سرباز',S.army.length+'/'+A.cap())}${cell('کارگر',(S.workers.wood||0)+(S.workers.stone||0))}</div></div>`;
    $('log').innerHTML=LOG.map(l=>`<div class="${l.kind}">${l.t}</div>`).join(''); }
  const q=questText(); if($('quest').innerHTML!==q) $('quest').innerHTML=q;
  const t=P.target&&P.target.hp>0&&P.target.aggro?P.target:enemies.find(e=>e.aggro&&e.hp>0&&e.k.elite);
  $('enemyBar').classList.toggle('hidden',!t); if(t){ $('enemyName').textContent=t.k.name; $('enemyFill').style.width=t.hp/t.k.hp*100+'%'; }
  const i=!paused&&interaction(); $('prompt').classList.toggle('hidden',!i); if(i) $('prompt').textContent='F — '+i.label;
  /* نقشه کوچک */
  const g=$('mini').getContext('2d'), z=2.4, px=hero.position.x, pz=hero.position.z;
  const tx=(x,y)=>{ let a=(x-px)*z*.5,b=(y-pz)*z*.5; const l=Math.hypot(a,b); if(l>72){ a*=72/l; b*=72/l; } return [80+a,80+b]; };
  g.fillStyle=ASH.in?'#1c0f16':'#10202a'; g.fillRect(0,0,160,160);
  if(ASH.in){
    if(ASH.mapImg){ const k=ASH.mapImg.width/800, view=160/(z*.5);
      g.drawImage(ASH.mapImg,((px-400)-view/2)*k,(pz-400-view/2)*k,view*k,view*k,0,0,160,160); }
    for(const w of ASH.monsters){ if(w.dead) continue; const [a,b]=tx(w.m.root.position.x,w.m.root.position.z);
      g.fillStyle=w.boss?'#ffd23c':w.gateBoss?'#ff8f3a':(w.aggro?'#f22':'#a06048'); g.beginPath(); g.arc(a,b,(w.boss?5:w.gateBoss?4:3),0,7); g.fill(); }
    if(ASH.portal){ const [a,b]=tx(ASH.portal.x,ASH.portal.z); g.fillStyle='#ffb451'; g.fillRect(a-3,b-3,6,6); }
  } else {
    const k=mapImg.width/W.SIZE, view=160/(z*.5);
    g.drawImage(mapImg,(px+W.HALF-view/2)*k,(pz+W.HALF-view/2)*k,view*k,view*k,0,0,160,160);
    drawMarkers(g,1,tx);
    for(const e of enemies) if(e.hp>0&&e.aggro){ const [a,b]=tx(e.x,e.z); g.fillStyle='#f22'; g.fillRect(a-2,b-2,4,4); }
  }
  g.save(); g.translate(80,80); g.rotate(Math.PI-P.yaw); g.fillStyle='#fff'; g.beginPath(); g.moveTo(0,-7); g.lineTo(5,5); g.lineTo(-5,5); g.fill(); g.restore();
}

/* دوربین داخل درخت یا دیوار نرود */
function clearDistance(p,cp){
  for(let d=3;d<cam.d;d+=.7){ const x=p.x+Math.sin(cam.yaw)*cp*d,z=p.z+Math.cos(cam.yaw)*cp*d,y=p.y+2+Math.sin(cam.pitch)*d;
    if(y-W.height(x,z)>7) break; const list=W.colliders.get(Math.floor(x/10)+','+Math.floor(z/10));
    if(list&&list.some(c=>dist(x,z,c.x,c.z)<c.r+1.1)) return Math.max(3.5,d-.7); }
  return cam.d;
}
let last=0;
function loop(ts){
  requestAnimationFrame(loop);
  const dt=Math.min(.05,(ts-last)/1000||.016); last=ts;
  let night=false;
  if(started){
    if(!paused){
      /* توقف کوتاه هنگام برخورد، وزن ضربه را بیشتر می‌کند */
      let wdt=dt; if(hitstop>0){ hitstop-=dt; wdt=dt*.12; }
      clock+=wdt; MODELS.activeScene=(ASH.in&&ASH.scene?ASH.scene:scene); MODELS.update(wdt); updatePlayer(wdt);
      if(ASH.in){ night=true; ASH.update(wdt); }
      else { night=updateSky(wdt); updateEnemies(wdt,night);
        for(const h of W.herbs.concat(W.nodes)) if(!h.g.visible&&(h.t-=wdt)<=0) h.g.visible=true;
        A.update(wdt); V3.update(wdt); V.update(wdt); storyTick();
        W.water.position.y=Math.sin(clock*.8)*.06; W.uTime.value=clock; W.waterNormal.offset.set(clock*.02,clock*.013); }
      for(let i=fx.length-1;i>=0;i--){ const f=fx[i]; f.life-=wdt; f.m.position.x+=f.vx*wdt; f.m.position.y+=f.vy*wdt; f.m.position.z+=f.vz*wdt; if(f.life<=0){ (f.m.parent||scene).remove(f.m); fx.splice(i,1); /* متریال ذرات مشترک است و dispose نمی‌شود */ } }
      updateArrows(wdt);
      if(clock-SFX.lastAmbient>.25){ SFX.lastAmbient=clock; SFX.setAmbient(ASH.in?{night:true,raid:ASH.aggroNear(60),boss:ASH.kingAggro(),lantern:!P.dead}:{night,raid:!!(V.raid||S.qOn),boss:!!boss,lantern:!P.dead}); }
    } else { if(!ASH.in) night=updateSky(0); MODELS.activeScene=(ASH.in&&ASH.scene?ASH.scene:scene); MODELS.update(dt*.3); SFX.setAmbient(ASH.in?{night:true,raid:false,boss:false,lantern:!P.dead}:{night,raid:false,boss:false,lantern:!P.dead}); }
    shake=Math.max(0,shake-dt*1.8);
    updateHud(night);
    const p=hero.position, cp=Math.cos(cam.pitch), cd=ASH.in?cam.d:clearDistance(p,cp);
    camera.position.set(p.x+Math.sin(cam.yaw)*cp*cd,p.y+2+Math.sin(cam.pitch)*cd,p.z+Math.cos(cam.yaw)*cp*cd);
    camera.position.y=Math.max(camera.position.y,(ASH.in?ASH.rt.heightAt(camera.position.x,camera.position.z):W.height(camera.position.x,camera.position.z))+1);
    if(shake>0){ camera.position.x+=(Math.random()-.5)*shake; camera.position.y+=(Math.random()-.5)*shake*.7; camera.position.z+=(Math.random()-.5)*shake; }
    camera.lookAt(p.x,p.y+2,p.z);
  }
  renderer.render(ASH.in&&ASH.scene?ASH.scene:scene,camera);
}

/* ورودی‌ها */
const stick={x:0,y:0,id:null};
const mouse={x:null,y:null,edge:0};
function look(dx,dy){ const k=S.sens||1; cam.yaw-=dx*.0032*k; cam.pitch=Math.max(.05,Math.min(1.15,cam.pitch+dy*.0024*k)); }
function bindInput(){
  const cv=$('game'); let drag=null;
  const KEYMAP={Space:'dodge',KeyQ:'flame',KeyE:'ward',KeyR:'potion',KeyF:'use',KeyM:'map',KeyJ:'journal',KeyB:'build',KeyG:'army',KeyH:'wolf',KeyZ:'howl',KeyN:'jobs',KeyC:'bow',KeyK:'light',KeyL:'heavy'};
  addEventListener('keydown',e=>{ if(e.code==='Escape'&&!P.dead&&started&&paused){ const h=$('box').querySelector('h2'); if($('map')||(h&&['دفترچه فانوس‌دار','دیوان روستا'].includes(h.textContent))) closeModal(); return; }
    keys[e.code]=true; if(KEYMAP[e.code]&&!e.repeat){ e.preventDefault(); act(KEYMAP[e.code]); } });
  addEventListener('keyup',e=>keys[e.code]=false);
  addEventListener('blur',()=>{ for(const k in keys) keys[k]=false; mouse.edge=0; });
  cv.addEventListener('contextmenu',e=>e.preventDefault());
  /* موس: چرخش دوربین فقط با حرکت دادن. با کلیک اول قفل می‌شود؛ اگر قفل ممکن نبود، همان حرکت آزاد کار می‌کند */
  document.addEventListener('mousemove',e=>{ if(!started||paused) return;
    if(document.pointerLockElement===cv){ look(e.movementX,e.movementY); mouse.x=null; return; }
    if(e.target!==cv){ mouse.x=null; mouse.edge=0; return; }
    if(mouse.x!==null) look(e.clientX-mouse.x,e.clientY-mouse.y);
    mouse.x=e.clientX; mouse.y=e.clientY; const f=e.clientX/innerWidth; mouse.edge=f>.96?1:f<.04?-1:0; });
  document.addEventListener('mouseleave',()=>{ mouse.x=null; });
  cv.addEventListener('mousedown',e=>{ if(!started||paused||matchMedia('(pointer:coarse)').matches) return; lockMouse(); if(e.button===0) act('light'); if(e.button===2) act('heavy'); });
  cv.addEventListener('pointerdown',e=>{ if(e.pointerType!=='touch') return; drag={id:e.pointerId,x:e.clientX,y:e.clientY}; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove',e=>{ if(!drag||drag.id!==e.pointerId) return; look((e.clientX-drag.x)*2,(e.clientY-drag.y)*1.6); drag.x=e.clientX; drag.y=e.clientY; });
  cv.addEventListener('pointerup',()=>drag=null);
  cv.addEventListener('wheel',e=>{ cam.d=Math.max(6,Math.min(24,cam.d+Math.sign(e.deltaY))); },{passive:true});
  document.querySelectorAll('[data-act]').forEach(b=>b.addEventListener('pointerdown',e=>{ e.preventDefault(); act(b.dataset.act); }));
  const st=$('stick'), knob=st.querySelector('b');
  const mv=e=>{ const r=st.getBoundingClientRect(); let x=(e.clientX-r.left-60)/50,y=(e.clientY-r.top-60)/50; const l=Math.hypot(x,y); if(l>1){x/=l;y/=l;} stick.x=x; stick.y=y; knob.style.transform=`translate(${x*36}px,${y*36}px)`; };
  const end=()=>{ stick.x=stick.y=0; stick.id=null; knob.style.transform=''; };
  st.addEventListener('pointerdown',e=>{ stick.id=e.pointerId; st.setPointerCapture(e.pointerId); mv(e); });
  st.addEventListener('pointermove',e=>{ if(stick.id===e.pointerId) mv(e); });
  st.addEventListener('pointerup',end); st.addEventListener('pointercancel',end);
  addEventListener('resize',resize);
}
function resize(){ renderer.setSize(innerWidth,innerHeight,false); camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); }

function begin(data){
  S=data; SFX.unlock(); SFX.play('lamp');
  hero.position.set(S.x,W.height(S.x,S.z),S.z); V.rebuildAll(); populate(); A.sync(); A.makeWolf(); V3.start(); P.hp=maxHp(); started=true; paused=false; syncBow(); applyQuality(); lockMouse();
  A.child=humanoid({cloth:0xc87a9a,hair:0x222222}); A.child.scale.setScalar(.65); const r=PLACES.ruins; A.child.position.set(r.x+3,W.height(r.x+3,r.z-14),r.z-14); scene.add(A.child); A.child.visible=S.child<2;
  $('title').classList.add('hidden'); $('hud').classList.remove('hidden');
  if(matchMedia('(pointer:coarse)').matches) $('touch').classList.remove('hidden');
  if(S.stage==='start') toast('با کدخدا حرف بزن (نقطه سرخ روی نقشه)');
  if(STAGE_ORDER.indexOf(S.stage)>=STAGE_ORDER.indexOf('ash_land')&&S.stage!=='ash_done') toast('پرتال بالای قله‌ی برفی (شمال‌غرب) تو را به سرزمین خاکستر می‌برد');
  if(S.stage==='ash_done') toast('پرتال خاکستر هنوز باز است؛ هر وقت خواستی برای گشتن بیشتر برگرد');
}

(function init(){
  if(!window.THREE){ $('err').textContent='کتابخانه three.js بارگیری نشد (js/lib/three.min.js). همه پوشه بازی را نگه دار و صفحه را دوباره باز کن.'; return; }
  try{ renderer=new THREE.WebGLRenderer({canvas:$('game'),antialias:true,powerPreference:'high-performance'}); }catch(e){ $('err').textContent='مرورگر از WebGL پشتیبانی نمی‌کند.'; return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.outputEncoding=THREE.sRGBEncoding; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=.9;
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  scene=new THREE.Scene(); scene.fog=new THREE.Fog(0x8fa9b8,45,230); 
  camera=new THREE.PerspectiveCamera(62,1,.5,900);
  hemi=new THREE.HemisphereLight(lin(0xbcd0e0),lin(0x4a4030),.7); sun=new THREE.DirectionalLight(0xffffff,2); sun.position.set(50,90,40); scene.add(hemi,sun,sun.target);
  sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); const sc=sun.shadow.camera; sc.left=sc.bottom=-55; sc.right=sc.top=55; sc.near=10; sc.far=220; sun.shadow.bias=-.0004; sun.shadow.normalBias=.5;
  GFX.makeSky(scene,renderer);
  W.build(scene); V.init(scene); mapImg=W.mapImage(); GFX.u.sunDir.value.set(.4,.6,.5).normalize(); GFX.setEnv(.6);
  camera.position.set(30,28,45); camera.lookAt(0,4,0);
  resize(); bindInput();
  const soundBtn=$('btnSound'); const syncSound=()=>{ soundBtn.textContent='صدا: '+(SFX.muted?'خاموش':'روشن'); }; syncSound();
  soundBtn.onclick=()=>{ SFX.unlock(); SFX.toggle(); if(!SFX.muted) SFX.play('ui'); syncSound(); };
  $('btnNew').disabled=true; $('btnNew').textContent='در حال بارگذاری مدل‌ها… 0/45';
  MODELS.load((done,total)=>{ $('btnNew').textContent='در حال بارگذاری مدل‌ها… '+done+'/'+total; }).then(()=>{
    for(const n of NPCS){ const gm=MODELS.make(NPC_MODEL[n.id]); n.styled=!!gm; const m=gm||humanoid({cloth:n.cloth,hair:n.hair}); MODELS.anim(m); m.position.set(n.x,W.height(n.x,n.z),n.z); m.rotation.y=Math.atan2(-n.x,-n.z); scene.add(m); W.addCollider(n.x,n.z,.6,'npc-'+n.id); npcs.push(n); n.m=m;
      const mark=mesh(new THREE.OctahedronGeometry(.28),new THREE.MeshBasicMaterial({color:0x7fd1ff}),0,4.25,0,m); mark.scale.y=1.7; }
    hero=makeHero(); MODELS.anim(hero); scene.add(hero); hero.position.set(2,W.height(2,12),12); makeZoneMist(scene);
    requestAnimationFrame(loop);
    const data=load(); if(data){ $('btnContinue').classList.remove('hidden'); $('btnContinue').onclick=()=>begin(data); }
    $('btnNew').disabled=false; $('btnNew').textContent='بازی تازه';
    $('btnNew').onclick=()=>begin(Object.assign(fresh(),{diff:+$('diff').value}));
  });
  setInterval(()=>{ if(!paused) save(); },5000);
})();
