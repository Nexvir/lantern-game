'use strict';
/* مدل‌ها و تعریف موجودات */
function humanoid(o){
  const g=new THREE.Group(), body=new THREE.Group(); g.add(body);
  const cloth=mat(o.cloth), skin=mat(0xc99a78,{tex:null,rough:.65}), dark=mat(0x3a322a);
  const legs=[-.22,.22].map(x=>{ const l=new THREE.Group(); l.position.set(x,1,0); mesh(box(.3,1,.34),dark,0,-.5,0,l); body.add(l); return l; });
  mesh(box(.85,1,.5),cloth,0,1.5,0,body);
  mesh(box(.42,.42,.42),skin,0,2.23,0,body);
  if(o.hood){ mesh(box(.54,.2,.54),cloth,0,2.52,-.02,body); mesh(box(.54,.5,.14),cloth,0,2.25,-.27,body); const cape=mesh(box(.9,1.35,.1),mat(o.cape),0,1.3,-.32,body); cape.rotation.x=.14; }
  else mesh(box(.46,.16,.46),mat(o.hair||0x555555),0,2.48,0,body);
  const arms=[-.57,.57].map(x=>{ const a=new THREE.Group(); a.position.set(x,1.9,0); mesh(box(.24,.9,.28),cloth,0,-.4,0,a); body.add(a); return a; });
  g.userData={body,legs,arms};
  return g;
}
/* آرمان: داس‌نیزه و فانوس کمری */
function makeHero(){
  const g=humanoid({cloth:0x1f4a4d,cape:0x7a2e1d,hood:true}), u=g.userData;
  const weapon=new THREE.Group(); weapon.position.set(0,-.8,.1); u.arms[0].add(weapon);
  const shaft=mesh(cyl(.05,.05,2.4,5),mat(0x6a4a30,{tex:'wood'}),0,0,.7,weapon); shaft.rotation.x=Math.PI/2;
  const blade=mesh(box(.06,.55,.22),mat(0xd8dde2,{tex:'metal',metal:.9,rough:.5}),0,-.22,1.9,weapon); blade.rotation.x=-.5;
  const lamp=mesh(box(.24,.32,.24),new THREE.MeshBasicMaterial({color:0xffcf6a}),.55,.95,.1,u.body);
  const light=new THREE.PointLight(0xffb451,1,24,1.6); light.position.set(.7,1.6,.4); g.add(light);
  u.weapon=weapon; u.light=light; u.lamp=lamp; return g;
}
function beast(color,eye){
  const g=new THREE.Group(), body=new THREE.Group(); g.add(body); const m=mat(color,{tex:'fur'});
  mesh(box(.8,.75,1.7),m,0,1,0,body); mesh(box(.65,.6,.7),m,0,1.35,1.05,body); mesh(box(.3,.25,.4),m,0,1.22,1.55,body);
  for(const s of [-.18,.18]){ mesh(cone(.12,.35,4),m,s,1.8,.95,body); mesh(box(.1,.08,.04),new THREE.MeshBasicMaterial({color:eye}),s,1.45,1.42,body); }
  const tail=mesh(box(.2,.2,.9),m,0,1.25,-1.2,body); tail.rotation.x=.5;
  const legs=[[-.3,.6],[.3,.6],[-.3,-.6],[.3,-.6]].map(([x,z])=>{ const l=new THREE.Group(); l.position.set(x,.75,z); mesh(box(.22,.8,.25),m,0,-.38,0,l); body.add(l); return l; });
  g.userData={body,legs,arms:[]}; return g;
}
function wraith(color,glow){
  const g=new THREE.Group(), body=new THREE.Group(); g.add(body); const m=mat(color,{transparent:true,opacity:.9});
  mesh(cone(.8,2.2,8),m,0,1.4,0,body); mesh(new THREE.IcosahedronGeometry(.4,0),m,0,2.7,0,body);
  for(const s of [-.14,.14]) mesh(box(.1,.1,.05),new THREE.MeshBasicMaterial({color:glow}),s,2.75,.37,body);
  const arms=[-.65,.65].map(x=>{ const a=new THREE.Group(); a.position.set(x,2.2,0); mesh(box(.16,1.4,.16),m,0,-.6,0,a); body.add(a); return a; });
  g.userData={body,legs:[],arms,float:true}; return g;
}
function golem(){
  const g=new THREE.Group(), body=new THREE.Group(); g.add(body); const m=mat(0x8d857a,{tex:'rock'});
  mesh(new THREE.DodecahedronGeometry(1.2,0),m,0,2.2,0,body); mesh(new THREE.DodecahedronGeometry(.55,0),m,0,3.6,.2,body);
  mesh(box(.5,.12,.1),new THREE.MeshBasicMaterial({color:0xff8a3c}),0,3.65,.72,body);
  const arms=[-1.45,1.45].map(x=>{ const a=new THREE.Group(); a.position.set(x,2.8,0); mesh(box(.6,2,.6),m,0,-.9,0,a); mesh(new THREE.DodecahedronGeometry(.55,0),m,0,-2,0,a); body.add(a); return a; });
  const legs=[-.6,.6].map(x=>{ const l=new THREE.Group(); l.position.set(x,1.3,0); mesh(box(.65,1.3,.7),m,0,-.65,0,l); body.add(l); return l; });
  g.userData={body,legs,arms}; return g;
}
const KINDS={
  archer:{name:'کماندارِ خاکستر',hp:60,dmg:10,speed:4.2,range:19,wind:.9,cool:2.4,xp:45,coin:16,r:.7,ranged:true,make:()=>{ const g=ashSoldier(.95),u=g.userData; u.arms[0].children.at(-1).visible=false; const b=mesh(new THREE.TorusGeometry(.65,.05,5,14,Math.PI),mat(0x8a5a30,{tex:'wood'}),0,-.7,.3,u.arms[1]); b.rotation.set(0,Math.PI/2,-Math.PI/2); return g; }},
  wolfpack:{name:'گرگِ وحشی',hp:45,dmg:9,speed:7.6,range:2.2,wind:.45,cool:1.3,xp:22,coin:6,r:.7,make:()=>beast(0x6a6258,0xff4030)},
  ogre:{name:'غولِ سنگی',hp:380,dmg:26,speed:3,range:4.2,wind:1.15,cool:2.4,xp:220,coin:90,r:1.6,make:golem,elite:true},
  hound:{name:'سگِ مه',hp:55,dmg:11,speed:6.4,range:2.3,wind:.55,cool:1.5,xp:30,coin:8,r:.8,make:()=>beast(0x4d5560,0xaee8ff)},
  drowned:{name:'غرق‌شده',hp:85,dmg:15,speed:4,range:2.6,wind:.75,cool:1.9,xp:45,coin:14,r:.8,make:()=>wraith(0x3d6a5c,0xbaffc9)},
  ashen:{name:'سربازِ خاکستر',hp:95,dmg:14,speed:4.6,range:2.6,wind:.65,cool:1.6,xp:40,coin:15,r:.7,make:()=>ashSoldier(1)},
  captain:{name:'دیده‌بانِ خاکستر',hp:480,dmg:26,speed:4.6,range:3.2,wind:.8,cool:1.8,xp:320,coin:140,r:1.1,make:()=>ashSoldier(1.45),elite:true},
  warlord:{name:'سردارِ خاکستر',hp:1100,dmg:34,speed:4.2,range:4.6,wind:1,cool:1.9,xp:900,coin:400,r:1.8,make:()=>ashSoldier(2.1),elite:true},
  golem:{name:'سنگ‌بانِ معدن',hp:420,dmg:30,speed:2.8,range:4.2,wind:1.15,cool:2.4,xp:260,coin:150,r:1.6,make:golem,elite:true},
  mother:{name:'سوگوارِ مرداب',hp:560,dmg:24,speed:4.4,range:3.8,wind:.85,cool:1.7,xp:400,coin:120,r:1.4,make:()=>{ const w=wraith(0x6b3f66,0xff7ad9); w.scale.setScalar(1.7); return w; },elite:true}
};
function ashSoldier(scale){
  const g=humanoid({cloth:0x4a4a52,hair:0x222222}),u=g.userData,steel=mat(0x777f88,{tex:'metal',metal:.8,rough:.6});
  mesh(box(.54,.34,.54),steel,0,2.45,0,u.body); mesh(box(.95,.6,.6),steel,0,1.65,0,u.body);
  mesh(box(.3,.08,.04),new THREE.MeshBasicMaterial({color:0xff5530}),0,2.27,.23,u.body);
  mesh(box(.1,1.6,.22),steel,0,-.7,.55,u.arms[0]).rotation.x=1.1;
  g.scale.setScalar(scale); return g;
}
