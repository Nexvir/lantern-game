'use strict';
/* مدل‌های GLB: بارگذاری، ساخت نمونه، اتصال به مفاصل بازی (نام گره‌ها از pipeline) */
const MODELS={ready:false,src:{},actors:[],
  load(onProgress){
    const L=new THREE.GLTFLoader(), names=Object.keys(MODEL_DATA); let done=0;
    return Promise.all(names.map(name=>new Promise(res=>{
      const s=atob(MODEL_DATA[name]), b=new Uint8Array(s.length); for(let i=0;i<s.length;i++) b[i]=s.charCodeAt(i);
      L.parse(b.buffer,'',g=>{ if(g.animations&&g.animations.length) g.scene.userData.anims=g.animations; this.src[name]=g.scene;
        if(onProgress) onProgress(++done,names.length); res(); },e=>{ console.warn('مدل '+name+' بارگذاری نشد',e); if(onProgress) onProgress(++done,names.length); res(); });
    }))).then(()=>{ this.ready=true; });
  },
  /* نمونه‌ای از مدل؛ اگر نبود null می‌دهد تا بازی به روش رویه‌ای برگردد */
  make(name,sc){
    const s=this.src[name]; if(!s) return null;
    const model=s.clone(true); model.animations=(s.userData.anims||[]).slice();
    model.traverse(o=>{ if(o.isMesh) o.castShadow=true; });
    const g=new THREE.Group(); g.add(model); g.scale.setScalar(sc||SCALE[name]||1);
    const find=n=>MODELS.bone(model,n)||new THREE.Object3D(), u={model};
    if(MODELS.bone(model,'LegF.L')){ /* جانور چهارپا */
      u.body=find('Body'); u.head=find('Head'); u.tail=find('Tail'); u.legs=['LegF.L','LegF.R','LegR.L','LegR.R'].map(find); u.arms=[];
    } else { /* انسان و هیولای دوپا */
      u.body=MODELS.bone(model,'Root')||MODELS.bone(model,'Fanoosdar')||model;
      u.head=find('Head'); u.legs=['Thigh.L','Thigh.R'].map(find); u.arms=['UpperArm.R','UpperArm.L'].map(find);
    }
    g.userData=u; return g;
  }
};
/* نام استخوان‌ها: Three.js نقطه‌ی داخل نام (مثل UpperArm.R) را حذف می‌کند و گره «UpperArmR» می‌شود */
MODELS.bone=function(root,name){ return root.getObjectByName(name)||root.getObjectByName(name.replace(/\./g,''))||null; };
/* انیمیشن Idle/Walk داخل GLB: مکسر روی مدل می‌چرخد و استخوان‌هایی که بازی برای حمله/حرکت مستقیم می‌چرخاند،
   همچنان توسط کد بازی کنترل می‌شوند (مثل بازو و ران)؛ بقیه (سینه، سر، دنبه، فانوس، گوش، دم…) زنده می‌شوند. */
MODELS.anim=function(g){
  if(!g||!g.userData||g.userData.anim) return;
  const m=g.userData.model; if(!m||!m.animations||!m.animations.length) return;
  const mixer=new THREE.AnimationMixer(m), act={};
  for(const clip of m.animations) act[clip.name]=mixer.clipAction(clip);
  const rec={g,mixer,act,cur:null};
  g.userData.anim=rec; this.actors.push(rec);
  if(act.Idle){ act.Idle.play(); rec.cur='Idle'; }
};
MODELS.update=function(dt){
  for(const a of this.actors){
    if(!a.g.parent) continue;
    if(this.activeScene){ let r=a.g; while(r.parent) r=r.parent; if(r!==this.activeScene) continue; } /* بازیگر صحنه دیگر انیمیشن نمی‌گیرد */
    const want=a.g.userData.moving&&a.act.Walk?'Walk':(a.act.Idle?'Idle':null);
    if(want&&want!==a.cur){
      const from=a.cur?a.act[a.cur]:null, to=a.act[want];
      to.reset().play(); if(from) from.crossFadeTo(to,.22,false); a.cur=want;
    }
    a.mixer.update(dt);
  }
};
/* قراردادن مدل ساختمان یا سلاح؛ مستقل از نمونه‌ی ساخته‌شده‌ی سربازان */
MODELS.clonePlace=function(name,parent,x,y,z,ry,sc){ const s=this.src[name]; if(!s) return null; const m=s.clone(true); m.scale.setScalar(sc||1); m.position.set(x,y,z); m.rotation.y=ry||0;
  m.traverse(o=>{ if(o.isMesh){ o.castShadow=true; o.receiveShadow=true; } }); parent.add(m); return m; };
/* جدا کردن مش‌های سلاح یا زره و وصل کردن به گره (مثل Grip.R یا Chest) با حفظ حالت جهانی */
MODELS.attachNode=function(name,node){ const s=this.src[name]; if(!s||!node) return false; const c=s.clone(true), ms=[];
  c.traverse(o=>{ if(o.isMesh) ms.push(o); }); node.updateMatrixWorld(true); for(const m of ms) node.attach(m); return ms.length>0; };
/* ضریب بزرگ‌نمایی هر مدل نسبت به اندازه‌ی خام (مدل‌ها حدود ۲ واحد بلندی دارند) */
const SCALE={'worker-base':1.3,'worker-wood':1.3,'worker-stone':1.3,armand:1.3,bahram:1.3,nari:1.3,rostam:1.3,siavash:1.3,golnar:1.3,mahtab:1.3,yavar:1.3,
  'ash-archer':1.3,'ash-soldier':1.3,'ash-captain':1.7,'ash-warlord':1.9,'ash-king':1.6,drowned:1.4,mourner:1.3,mahbanu:1.45,
  ogre:1.9,golem:1.6,hound:1.7,'wild-wolf':1.5,'wild-wolf-alpha':1.65,'wild-wolf-young':1.3,zaghal:1.35,'marsh-spirit':1.2,'house-bahram':1,'house-narin':1,'house-rostam':1,'house-siavash':1,'house-golnar':1,'house-mahtab':1,'house-yavar':1,'keep-level1':1,'keep-level2':1,warehouse:1,'weapon-spear':1,'weapon-axe':1,'weapon-sword':1,'weapon-shortsword':1,'armor-tier1':1,'armor-tier2':1,'armor-tier3':1};
/* موجودات بازی به مدل GLB */
const KIND_MODEL={archer:'ash-archer',ashen:'ash-soldier',captain:'ash-captain',warlord:'ash-warlord',drowned:'drowned',
  ogre:'ogre',golem:'golem',hound:'hound',mother:'mahbanu',wolfpack:['wild-wolf','wild-wolf-alpha','wild-wolf-young']};
for(const k in KIND_MODEL){
  const old=KINDS[k].make, names=[].concat(KIND_MODEL[k]);
  KINDS[k].make=()=>MODELS.make(names[(Math.random()*names.length)|0])||old();
}
/* روح مرداب: از نیروهای خاکستر که در حمله‌های سخت همراه لشکر می‌آید */
KINDS.marsh={lore:'روح مرداب: از نیروهای خاکستر. از آب بیرون می‌خزد، صدای مرده‌ها را تقلید می‌کند و سپر آهنی را در هم می‌شکند.',name:'روحِ مرداب',hp:260,dmg:20,speed:4.8,range:3,wind:.9,cool:1.8,xp:160,coin:70,r:1.2,make:()=>MODELS.make('marsh-spirit')||wraith(0x4a3a6a,0xc89bff)};
/* همراهان داستان */
const NPC_MODEL={elder:'bahram',healer:'nari',smith:'rostam',captain:'siavash',hunter:'golnar',widow:'mahtab',miller:'yavar'};
